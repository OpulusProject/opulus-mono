import type { SpendingByCategoryResponse } from '@opulus/core/dto';
import { ChevronRight, Ellipsis } from 'lucide-react';
import * as React from 'react';

import { Skeleton } from '@/components/ui';
import { cn } from '@/lib/utils';
import { formatMoney } from '@/utils/accountDisplay';
import {
  getCategoryColor,
  getCategoryIcon,
  getCategoryLabel,
} from '@/utils/transactionCategory';

type Data = SpendingByCategoryResponse['data'];

interface WhereItWentProps {
  /** Categories largest first, each with `previous` and `change` from the server. */
  data: Data;
  /** Open the transactions of this category (null for uncategorized). */
  onSelectCategory?: (category: string | null) => void;
}

const percent = (share: number) => `${Math.round(share * 100)}%`;

/**
 * What changed since last month, in dollars: more is red, less is green, and
 * nothing is shown when the server left it out as too small to matter.
 */
const ChangeText: React.FC<{ change: number | null; currency: string }> = ({
  change,
  currency,
}) => (
  <div
    className={cn(
      'min-h-4 text-xs font-semibold tabular-nums',
      change !== null &&
        (change > 0
          ? 'text-red-700 dark:text-red-400'
          : 'text-emerald-700 dark:text-emerald-400')
    )}
  >
    {change === null
      ? null
      : `${change > 0 ? '+' : '−'}${formatMoney(Math.abs(change), currency)}`}
  </div>
);

interface RowProps {
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  label: string;
  detail: string;
  /** The bar's length, as a fraction of the track. */
  fill: number;
  spent: number;
  change: number | null;
  currency: string;
  onClick?: () => void;
}

const WhereRow: React.FC<RowProps> = ({
  icon: Icon,
  color,
  label,
  detail,
  fill,
  spent,
  change,
  currency,
  onClick,
}) => {
  const content = (
    <>
      <div
        className="flex size-9 shrink-0 items-center justify-center rounded-[10px]"
        style={{ backgroundColor: `${color}26`, color }}
      >
        <Icon className="size-[18px]" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{label}</span>
          <span className="text-muted-foreground text-xs">{detail}</span>
        </div>
        <div className="bg-muted h-2 rounded-full">
          <div
            className="h-full rounded-full"
            style={{ width: `${fill * 100}%`, backgroundColor: color }}
          />
        </div>
      </div>
      <div className="w-26 shrink-0 text-right">
        <div className="text-sm font-bold tabular-nums">
          {formatMoney(spent, currency)}
        </div>
        <ChangeText change={change} currency={currency} />
      </div>
      {onClick && (
        <ChevronRight className="text-muted-foreground size-4 shrink-0" />
      )}
    </>
  );
  const className = 'flex w-full items-center gap-3 px-4 py-3 text-left';

  return (
    <li>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={cn(className, 'hover:bg-muted/40 transition-colors')}
        >
          {content}
        </button>
      ) : (
        <div className={className}>{content}</div>
      )}
    </li>
  );
};

/**
 * Where the month's money went: a row per category with its share, a bar
 * against the largest category, and the dollar change from last month. The
 * server ranks, adds up and compares; this only displays it.
 */
export const WhereItWent: React.FC<WhereItWentProps> = ({
  data,
  onSelectCategory,
}) => {
  const { baseCurrency, categories, other } = data;
  const largest = categories[0]?.share ?? 1;

  return (
    <section
      aria-label="Where it went"
      className="bg-card overflow-hidden rounded-xl border shadow-sm"
    >
      <h3 className="px-4 pt-3.5 pb-2.5 text-[15px] font-bold">
        Where it went
      </h3>
      <ul className="divide-y border-t">
        {categories.map((row) => (
          <WhereRow
            key={row.category ?? 'uncategorized'}
            icon={getCategoryIcon(row.category)}
            color={getCategoryColor(row.category)}
            label={getCategoryLabel(row.category)}
            detail={percent(row.share)}
            fill={row.share / largest}
            spent={row.spent}
            change={row.change}
            currency={baseCurrency}
            onClick={onSelectCategory && (() => onSelectCategory(row.category))}
          />
        ))}
        {other && (
          <WhereRow
            key="other"
            icon={Ellipsis}
            color={getCategoryColor(null)}
            label={`${other.categories} other categories`}
            detail={percent(other.share)}
            fill={other.share / largest}
            spent={other.spent}
            change={other.change}
            currency={baseCurrency}
          />
        )}
      </ul>
    </section>
  );
};

/** Placeholder rows with the list's shape, while it loads. */
export const WhereItWentSkeleton: React.FC = () => (
  <section
    aria-busy
    aria-label="Loading where it went"
    className="bg-card flex flex-col gap-4 rounded-xl border p-4 shadow-sm"
  >
    {[0, 1, 2, 3].map((index) => (
      <div key={index} className="flex items-center gap-3">
        <Skeleton className="size-9 shrink-0 rounded-[10px]" />
        <div className="flex flex-1 flex-col gap-2">
          <Skeleton className="h-3 w-1/5" />
          <Skeleton className="h-2 w-full" />
        </div>
        <Skeleton className="h-4 w-16" />
      </div>
    ))}
  </section>
);
