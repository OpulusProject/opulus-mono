import { TRANSACTION_CATEGORIES } from '@opulus/core/dto';
import { useNavigate } from '@tanstack/react-router';
import { PiggyBank } from 'lucide-react';
import * as React from 'react';

import { AccountFilter } from '@/common/AccountFilter';
import { List, ListEmpty, ListError } from '@/common/List';
import { Page } from '@/common/Page';
import { useAccounts } from '@/hooks/accounts/useAccounts';
import type { TransactionFilterParams } from '@/hooks/transactions/transactionParams';
import { useSpendingByCategory } from '@/hooks/transactions/useSpendingByCategory';
import { useSpendingSummary } from '@/hooks/transactions/useSpendingSummary';
import { toDay } from '@/utils/dateRange';

import { LargestTransactions } from './LargestTransactions';
import { SpentTile, SpentTileSkeleton } from './SpentTile';
import { useOverviewSearch } from './useOverviewSearch';
import { WhereItWent, WhereItWentSkeleton } from './WhereItWent';

/** The overview: this month so far, what changed since last month, and where it went. */
export const Overview: React.FC = () => {
  const { search, update } = useOverviewSearch();
  // Accounts that have transactions, not investments.
  const accounts =
    useAccounts(['depository', 'credit', 'loan', 'other']).data?.accounts ?? [];

  return (
    <Page
      title="Spending"
      description="Where your money went this month."
      requiresConnections={{
        title: 'No spending yet',
        description: 'Connect an account to see where your money goes.',
      }}
      actions={
        <AccountFilter
          accounts={accounts}
          selected={search.account ?? []}
          onChange={(account) => update({ account })}
        />
      }
    >
      <OverviewContent accountIds={search.account} />
    </Page>
  );
};

// Its own component so that its queries wait until the page knows something is
// connected.
const OverviewContent: React.FC<{ accountIds?: string[] }> = ({
  accountIds,
}) => {
  const navigate = useNavigate();

  // Fixed for the life of the page, so the query keys do not change under it.
  const [month] = React.useState(() => {
    const today = toDay(new Date());
    return { name: today.slice(0, 7), first: `${today.slice(0, 7)}-01`, today };
  });

  // Transfers and card payments would otherwise count as spending twice.
  const filters: TransactionFilterParams = {
    accountIds,
    hideTransfers: true,
  };
  const summary = useSpendingSummary({ month: month.name, ...filters });
  const categories = useSpendingByCategory({
    ...filters,
    startDate: month.first,
    endDate: month.today,
    compare: 'lastMonth',
    top: 7,
  });

  if (summary.isError || categories.isError) {
    return (
      <List aria-label="Spending">
        <ListError
          subject="your spending"
          onRetry={() => {
            void summary.refetch();
            void categories.refetch();
          }}
        />
      </List>
    );
  }

  if (summary.isLoading || categories.isLoading) {
    return (
      <div aria-busy className="flex flex-col gap-6">
        <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
          <SpentTileSkeleton />
          <List isLoading aria-label="Loading largest transactions" />
        </div>
        <WhereItWentSkeleton />
      </div>
    );
  }

  if (!summary.data || !categories.data) return null;

  if (categories.data.categories.length === 0) {
    return (
      <List aria-label="Spending">
        <ListEmpty
          icon={PiggyBank}
          title="No spending this month yet"
          description="Nothing spent so far this month in these accounts. Transfers are not counted."
        />
      </List>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <SpentTile summary={summary.data} />
        <LargestTransactions
          filters={{ ...filters, startDate: month.first, endDate: month.today }}
        />
      </div>
      <WhereItWent
        data={categories.data}
        onSelectCategory={(category) =>
          void navigate({
            to: '/spending/transactions',
            search: {
              category: [
                TRANSACTION_CATEGORIES.find((known) => known === category) ??
                  'UNCATEGORIZED',
              ],
              range: 'custom',
              from: month.first,
              to: month.today,
              account: accountIds,
            },
          })
        }
      />
    </div>
  );
};
