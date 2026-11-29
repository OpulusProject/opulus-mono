import { Link } from '@tanstack/react-router';
import { ReceiptText } from 'lucide-react';
import * as React from 'react';

import { List, ListEmpty, ListError, ListHeader } from '@/common/List';
import { TransactionRow } from '@/common/TransactionRow';
import { Button } from '@/components/ui';
import type { TransactionFilterParams } from '@/hooks/transactions/transactionParams';
import { useTransactions } from '@/hooks/transactions/useTransactions';

/** How many to show, so the list is no taller than the Spent tile beside it. */
const COUNT = 3;

interface LargestTransactionsProps {
  /** The month and accounts to look in. */
  filters: TransactionFilterParams;
}

/** The few biggest purchases in the period, with a link to all transactions. */
export const LargestTransactions: React.FC<LargestTransactionsProps> = ({
  filters,
}) => {
  // Money out only; transfers and card payments are not purchases.
  const transactions = useTransactions({
    ...filters,
    type: 'outflow',
    hideTransfers: true,
    sort: 'amount',
    order: 'desc',
    limit: COUNT,
  });
  const rows = transactions.data?.transactions ?? [];

  return (
    <List aria-label="Largest transactions" isLoading={transactions.isLoading}>
      <ListHeader
        title="Largest transactions"
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/spending/transactions">All transactions</Link>
          </Button>
        }
      />
      {transactions.isError ? (
        <ListError
          subject="transactions"
          onRetry={() => void transactions.refetch()}
        />
      ) : rows.length === 0 ? (
        <ListEmpty
          icon={ReceiptText}
          title="No purchases yet"
          description="The largest purchases of the month will show here."
        />
      ) : (
        rows.map((transaction) => (
          <TransactionRow key={transaction.id} transaction={transaction} />
        ))
      )}
    </List>
  );
};
