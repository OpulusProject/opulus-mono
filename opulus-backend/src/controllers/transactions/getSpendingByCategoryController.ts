import { getValidatedQuery } from "@/middleware/validation.js";
import { getRequestSession } from "@/middleware/session/requireSession.js";
import { getSpendingByCategory } from "@/services/transactions/getSpendingByCategory.js";
import { SpendingByCategoryResponse } from "@opulus/core";
import { z } from "zod";
import { Request, Response } from "express";
import {
  optionalInt,
  toTransactionFilters,
  transactionFilterQuerySchema,
} from "./transactionFilterQuery.js";

/** The same filters as the list, plus how many categories to list by name. */
export const getSpendingByCategoryQuerySchema = transactionFilterQuerySchema
  .extend({
    top: optionalInt(50),
    /** Also give each category what it spent over the same dates a month earlier. */
    compare: z.enum(["lastMonth"]).optional(),
  })
  .refine((query) => !query.compare || query.startDate, {
    error: "startDate is required to compare with last month",
    path: ["startDate"],
  });

/**
 * Spending by category for the filtered transactions, converted to the base
 * currency, each with its share of the total
 * GET /api/transactions/spending-by-category?startDate=2026-09-01&hideTransfers=true&top=5
 * Add compare=lastMonth (needs startDate) for each category's change against the same dates a month earlier
 *
 * Query parameters are validated by validateQuery middleware
 */
export async function getSpendingByCategoryController(
  req: Request,
  res: Response<SpendingByCategoryResponse>
) {
  const session = getRequestSession(res);

  const query = getValidatedQuery<typeof getSpendingByCategoryQuerySchema>(req);

  const data = await getSpendingByCategory({
    userId: session.user.id,
    filters: toTransactionFilters(query),
    top: query.top,
    compareToLastMonth: query.compare === "lastMonth",
  });

  res.status(200).json({ data });
}
