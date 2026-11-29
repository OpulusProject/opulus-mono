import { createFileRoute } from '@tanstack/react-router';

import { Overview } from '@/pages/Spending';
import { overviewSearchSchema } from '@/pages/Spending/Overview/searchSchema';

export const Route = createFileRoute('/_authenticated/spending/')({
  validateSearch: (search) => overviewSearchSchema.parse(search),
  staticData: { title: 'Spending' },
  component: Overview,
});
