/**
 * Get Spending By Category endpoint DTOs
 */

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { toAmount } from "../../../utils/money.js";

export const SpendingCategoryDTOSchema = z.object({
  /** null for transactions Plaid did not categorize. */
  category: z.string().nullable(),
  /** What was spent in this category, converted to `baseCurrency`. */
  spent: z.number(),
  count: z.number().int(),
  /** `spent` as a fraction (0 to 1) of all spending, both in `baseCurrency`. */
  share: z.number(),
  /** `share` against the largest category's share (0 to 1), so the first is 1: how long to draw a bar. */
  shareOfLargest: z.number(),
  /** Spent in the comparison period (`previousRows`), or null when none was asked for. */
  previous: z.number().nullable(),
  /**
   * `spent` minus `previous` (positive is more), or null when no comparison
   * was asked for or the difference is under $10, too small to be worth showing.
   */
  change: z.number().nullable(),
});

export type SpendingCategoryDTO = z.infer<typeof SpendingCategoryDTOSchema>;

/** The categories left out of the top ones, added up. */
export const SpendingOtherDTOSchema = z.object({
  /** How many categories this adds up. */
  categories: z.number().int(),
  spent: z.number(),
  count: z.number().int(),
  share: z.number(),
  shareOfLargest: z.number(),
  previous: z.number().nullable(),
  change: z.number().nullable(),
});

export type SpendingOtherDTO = z.infer<typeof SpendingOtherDTOSchema>;

/**
 * Spending by category API response, for the same filters as the transaction
 * list. Amounts in other currencies are converted to `baseCurrency`, each at
 * the rate of the day it was spent, so categories can be ranked and compared
 * in one list. The `category` filter applies, so the shares add up to what
 * the filters select.
 */
export const SpendingByCategoryResponseSchema = z.object({
  data: z.object({
    /** The currency everything is converted to. */
    baseCurrency: z.string(),
    /** Everything spent, converted to `baseCurrency`. */
    spent: z.number(),
    /** Largest first (ties by name, uncategorized last). Only the top ones when `top` is given. */
    categories: z.array(SpendingCategoryDTOSchema),
    /** The rest, when `top` left some out; otherwise null. */
    other: SpendingOtherDTOSchema.nullable(),
  }),
});

export type SpendingByCategoryResponse = z.infer<
  typeof SpendingByCategoryResponseSchema
>;

/** One currency and category's spending as the repository computes it. */
export interface CategorySpend {
  currency: string | null;
  category: string | null;
  /** The day it was spent, "YYYY-MM-DD". */
  date: string;
  spent: Prisma.Decimal;
  count: number;
}

export interface SpendingByCategoryOptions {
  baseCurrency: string;
  /**
   * Base-currency units for one unit of `currency` on `day` (see
   * `loadExchangeRateConverter`).
   */
  rateOn: (currency: string | null, day: string) => number;
  /** List only this many categories and add the rest up in `other`. */
  top?: number;
  /**
   * The same rows for the period to compare with (e.g. last month's same
   * days). Gives each category, and `other`, a `previous` and `change`.
   */
  previousRows?: CategorySpend[];
}

/** A change smaller than this (in the base currency) is not worth showing. */
export const MIN_NOTABLE_CHANGE = 10;

/** The spending added up, or null for none. */
const sum = (values: Prisma.Decimal[]) =>
  values.reduce<Prisma.Decimal | null>(
    (total, value) => (total ? total.plus(value) : value),
    null
  );

/** Add each category's converted spending up, largest first. */
function totalsByCategory(
  rows: CategorySpend[],
  rateOn: SpendingByCategoryOptions["rateOn"]
) {
  const byCategory = new Map<string | null, CategorySpend[]>();
  for (const row of rows.filter((row) => row.spent.gt(0))) {
    byCategory.set(row.category, [
      ...(byCategory.get(row.category) ?? []),
      row,
    ]);
  }

  const categories = [...byCategory].map(([category, categoryRows]) => ({
    category,
    spent: sum(
      categoryRows.map((row) => row.spent.times(rateOn(row.currency, row.date)))
    )!,
    count: categoryRows.reduce((count, row) => count + row.count, 0),
  }));
  categories.sort(
    (a, b) =>
      b.spent.comparedTo(a.spent) ||
      // Equal spending: named categories by name, uncategorized last.
      Number(a.category === null) - Number(b.category === null) ||
      (a.category ?? "").localeCompare(b.category ?? "")
  );
  return categories;
}

/**
 * Transform the repository's rows to the public DTO. Each row (one currency,
 * category and day) is converted to the base currency at that day's rate (a
 * row with no currency, or already in the base currency, is taken as is) so
 * categories can be ranked and given a share of the total.
 */
export function toSpendingByCategoryDTO(
  rows: CategorySpend[],
  { baseCurrency, rateOn, top, previousRows }: SpendingByCategoryOptions
): SpendingByCategoryResponse["data"] {
  const categories = totalsByCategory(rows, rateOn);

  const total = sum(categories.map((entry) => entry.spent));
  const share = (spent: Prisma.Decimal) =>
    total ? spent.div(total).toNumber() : 0;

  // Against the largest category, which is first (or `other`'s own share when
  // there are no categories to show).
  const largest = categories[0]?.spent;
  const shareOfLargest = (spent: Prisma.Decimal) =>
    largest && !largest.isZero() ? spent.div(largest).toNumber() : 0;

  const shown = top === undefined ? categories : categories.slice(0, top);
  const rest = top === undefined ? [] : categories.slice(top);
  const restSpent = sum(rest.map((entry) => entry.spent));

  const previousByCategory = previousRows
    ? new Map(
        totalsByCategory(previousRows, rateOn).map((entry) => [
          entry.category,
          entry.spent,
        ])
      )
    : null;

  /** Compare spending with what the period before had: previous and change. */
  const compare = (spent: Prisma.Decimal, previous: Prisma.Decimal | null) => {
    if (!previousByCategory) return { previous: null, change: null };
    // Nothing spent before: the whole of it is the change.
    const difference = previous ? spent.minus(previous) : spent;
    return {
      previous: previous ? toAmount(previous) : 0,
      change: difference.abs().lt(MIN_NOTABLE_CHANGE)
        ? null
        : toAmount(difference),
    };
  };

  // "Other" is compared with what the same categories spent before.
  const restPrevious = previousByCategory
    ? sum(rest.flatMap((entry) => previousByCategory.get(entry.category) ?? []))
    : null;

  return {
    baseCurrency,
    spent: total ? toAmount(total) : 0,
    categories: shown.map((entry) => ({
      category: entry.category,
      spent: toAmount(entry.spent),
      count: entry.count,
      share: share(entry.spent),
      shareOfLargest: shareOfLargest(entry.spent),
      ...compare(entry.spent, previousByCategory?.get(entry.category) ?? null),
    })),
    other: restSpent
      ? {
          categories: rest.length,
          spent: toAmount(restSpent),
          count: rest.reduce((count, entry) => count + entry.count, 0),
          share: share(restSpent),
          shareOfLargest: shareOfLargest(restSpent),
          ...compare(restSpent, restPrevious),
        }
      : null,
  };
}
