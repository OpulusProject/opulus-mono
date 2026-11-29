import type { SpendingSummaryDTO } from '@opulus/core/dto';
import { ArrowDown, ArrowUp, Check, type LucideIcon } from 'lucide-react';
import * as React from 'react';

import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/utils/accountDisplay';

interface SpentTileProps {
  summary: SpendingSummaryDTO;
}

/** How each direction looks: spending less is good news, more is not. */
const DIRECTION: Record<
  SpendingSummaryDTO['direction'],
  { icon: LucideIcon; className: string }
> = {
  less: {
    icon: ArrowDown,
    className:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  },
  same: { icon: Check, className: 'bg-muted text-muted-foreground' },
  more: {
    icon: ArrowUp,
    className: 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300',
  },
};

/** A `YYYY-MM` month as a local date on its first day. */
const monthStart = (month: string, offset = 0) => {
  const [year, number] = month.split('-').map(Number);
  return new Date(year, number - 1 + offset, 1);
};

const monthName = (date: Date) =>
  date.toLocaleDateString('en-CA', { month: 'long' });

/** "8% more than September", "Same as September", or "More than September". */
function changeText(summary: SpendingSummaryDTO, lastMonth: string) {
  if (summary.direction === 'same') return `Same as ${lastMonth}`;
  const word = summary.direction === 'less' ? 'less' : 'more';
  return summary.changePercent === null
    ? `${word === 'more' ? 'More' : 'Less'} than ${lastMonth}`
    : `${Math.round(Math.abs(summary.changePercent))}% ${word} than ${lastMonth}`;
}

/**
 * This month's spending so far, how it compares with the same days last
 * month, and a pace bar against last month's whole total. The server works out
 * every figure, including which way it went; this only lays them out.
 */
export const SpentTile: React.FC<SpentTileProps> = ({ summary }) => {
  const start = monthStart(summary.month);
  const lastMonth = monthName(monthStart(summary.month, -1));
  const short = start.toLocaleDateString('en-CA', { month: 'short' });
  const { icon: Icon, className } = DIRECTION[summary.direction];

  // Bar and marker widths, as shares of the track.
  const spentOfLast = summary.lastMonthTotal
    ? (summary.spentSoFar / summary.lastMonthTotal) * 100
    : 0;
  const monthGone = (summary.daysElapsed / summary.daysInMonth) * 100;

  return (
    <section
      aria-label="Spending summary"
      className="bg-card flex flex-col justify-center gap-2.5 rounded-xl border p-6 shadow-sm"
    >
      <div className="text-muted-foreground text-sm">
        Spent · {short} 1 – {summary.daysElapsed}
      </div>
      <div className="text-4xl leading-none font-bold tracking-tight tabular-nums">
        {formatMoney(summary.spentSoFar, summary.baseCurrency)}
      </div>
      <div>
        <span
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold',
            className
          )}
        >
          <Icon className="size-3" aria-hidden />
          {changeText(summary, lastMonth)}
        </span>
      </div>
      <div
        role="img"
        aria-label={`${Math.round(spentOfLast)}% of ${lastMonth}'s total spent, ${summary.daysElapsed} of ${summary.daysInMonth} days gone`}
        className="bg-muted relative mt-1.5 h-2.5 rounded-full"
      >
        <div
          className="bg-primary absolute inset-y-0 left-0 rounded-full"
          style={{ width: `${Math.min(spentOfLast, 100)}%` }}
        />
        <div
          className="absolute -inset-y-1 w-[3px] rounded-full bg-orange-600"
          style={{ left: `${monthGone}%` }}
        />
      </div>
      <div className="text-muted-foreground flex justify-between text-xs">
        <span>
          {Math.round(spentOfLast)}% of {lastMonth}&rsquo;s total
        </span>
        <span>
          Day {summary.daysElapsed} of {summary.daysInMonth}
        </span>
      </div>
    </section>
  );
};

/** Placeholder with the tile's shape, while the summary loads. */
export const SpentTileSkeleton: React.FC = () => (
  <section
    aria-busy
    aria-label="Loading spending summary"
    className="bg-card flex flex-col gap-3.5 rounded-xl border p-6 shadow-sm"
  >
    <Skeleton className="h-3.5 w-32" />
    <Skeleton className="h-10 w-56" />
    <Skeleton className="h-6 w-64 rounded-full" />
    <Skeleton className="mt-3 h-2.5 w-full rounded-full" />
  </section>
);
