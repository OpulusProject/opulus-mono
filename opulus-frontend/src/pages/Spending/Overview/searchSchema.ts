import type { z } from 'zod';

import { transactionsSearchSchema } from '@/pages/Spending/Transactions/searchSchema';

export type OverviewSearch = z.infer<typeof overviewSearchSchema>;

/**
 * The overview keeps the Spending pages' shared period and accounts in the
 * URL, so they carry over from page to page, but only the accounts filter it.
 */
export const overviewSearchSchema = transactionsSearchSchema.pick({
  range: true,
  from: true,
  to: true,
  account: true,
});
