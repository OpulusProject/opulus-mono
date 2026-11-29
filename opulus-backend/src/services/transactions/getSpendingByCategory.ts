import {
  BASE_CURRENCY,
  loadExchangeRateConverter,
  toSpendingByCategoryDTO,
  transactionRepository,
  type SpendingByCategoryResponse,
  type TransactionFilters,
} from "@opulus/core";

export interface GetSpendingByCategoryParams {
  userId: string;
  filters: TransactionFilters;
  /** List only this many categories; the rest are added up in `other`. */
  top?: number;
  /** Also compare each category with the same dates one month earlier. */
  compareToLastMonth?: boolean;
}

/**
 * The same day one month earlier, or the last day of that month when it has
 * no such day (Mar 31 gives Feb 28 or 29).
 */
export function oneMonthEarlier(date: Date): Date {
  const first = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1);
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 0)
  ).getUTCDate();
  return new Date(
    first + (Math.min(date.getUTCDate(), lastDay) - 1) * 86_400_000
  );
}

/**
 * What a user spent in each category, converted to the base currency so the
 * categories can be ranked and given a share of the total. Each day's spending
 * is converted at that day's rate from `exchange_rate`, which opulus-scheduler
 * keeps up to date; rates are only read when some spending is in another
 * currency.
 */
export async function getSpendingByCategory(
  params: GetSpendingByCategoryParams
): Promise<SpendingByCategoryResponse["data"]> {
  const { startDate, endDate } = params.filters;
  const comparing = params.compareToLastMonth && startDate;

  const [rows, previousRows] = await Promise.all([
    transactionRepository.getCategorySpendByUserId(
      params.userId,
      params.filters
    ),
    comparing
      ? transactionRepository.getCategorySpendByUserId(params.userId, {
          ...params.filters,
          startDate: oneMonthEarlier(startDate),
          endDate: endDate && oneMonthEarlier(endDate),
        })
      : undefined,
  ]);

  const all = [...rows, ...(previousRows ?? [])];
  const converter = await loadExchangeRateConverter({
    baseCurrency: BASE_CURRENCY,
    currencies: all.map((row) => row.currency),
    days: all.map((row) => row.date),
  });

  return toSpendingByCategoryDTO(rows, {
    baseCurrency: BASE_CURRENCY,
    rateOn: converter.rateOn,
    top: params.top,
    previousRows,
  });
}
