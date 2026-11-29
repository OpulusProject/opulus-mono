import { SpendingSummaryResponse } from '@opulus/core/dto';
import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/lib/api/client';

import { transactionKeys } from './queryKeys';
import {
  QUERY_SERIALIZER,
  type TransactionFilterParams,
  toQueryParams,
} from './transactionParams';

export interface SpendingSummaryParams
  extends Omit<TransactionFilterParams, 'startDate' | 'endDate'> {
  /** The month to summarise, `YYYY-MM`; this month when absent. */
  month?: string;
}

const getSpendingSummaryApi = async ({
  month,
  ...filters
}: SpendingSummaryParams = {}): Promise<SpendingSummaryResponse['data']> => {
  const response = await apiClient.get<SpendingSummaryResponse>(
    '/api/transactions/spending-summary',
    {
      params: { ...toQueryParams(filters), month },
      paramsSerializer: QUERY_SERIALIZER,
    }
  );
  return response.data.data;
};

/**
 * Hook to fetch a month's spending against the month before it: spent so far,
 * the same days last month, the change and its direction. The server works all
 * of it out, so the client only displays it.
 *
 * @param params - Optional `month` and filters (the dates are the month)
 * @returns TanStack Query result with the summary
 */
export function useSpendingSummary(params?: SpendingSummaryParams) {
  return useQuery<SpendingSummaryResponse['data'], Error>({
    queryKey: transactionKeys.spendingSummary(params),
    queryFn: () => getSpendingSummaryApi(params),
    retry: 1,
    staleTime: 2 * 60 * 1000,
  });
}
