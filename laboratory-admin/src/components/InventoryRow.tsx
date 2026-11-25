import React from 'react';
import { ChevronRight } from 'lucide-react';
import type { EquipmentItem } from '../types';

/** Column template shared with the header row in Apparatus so every column lines up. */
export const INVENTORY_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto_24px] md:grid-cols-[minmax(0,1fr)_112px_96px_176px_24px]';

type FlagTone = 'warn' | 'danger' | 'muted';

interface StockFlag {
  label: string;
  tone: FlagTone;
}

const toneClass: Record<FlagTone, string> = {
  warn: 'text-amber-700 dark:text-amber-400',
  danger: 'text-rose-700 dark:text-rose-400',
  muted: 'text-slate-600 dark:text-slate-400',
};

// Healthy items get no flag at all, so the exceptions are what stands out.
const getStockFlag = (item: EquipmentItem): StockFlag | null => {
  if (item.condition === 'Out of Order') return { label: 'Out of order', tone: 'danger' };
  if (item.condition === 'Needs Maintenance') return { label: 'Maintenance', tone: 'warn' };
  if (item.total > 0 && item.available === 0) return { label: 'Out of stock', tone: 'danger' };
  if (item.total > 0 && item.available / item.total <= 0.25) return { label: 'Low', tone: 'warn' };
  if (item.condition === 'Fair') return { label: 'Fair', tone: 'muted' };
  return null;
};

// Dot + word, so status never relies on colour alone.
const FlagLabel: React.FC<{ flag: StockFlag }> = ({ flag }) => (
  <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${toneClass[flag.tone]}`}>
    <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
    {flag.label}
  </span>
);

interface InventoryRowProps {
  item: EquipmentItem;
  onClick: () => void;
}

export const InventoryRow: React.FC<InventoryRowProps> = ({ item, onClick }) => {
  const flag = getStockFlag(item);
  const label = `${item.name}, ${item.available} of ${item.total} in stock${
    flag ? `, ${flag.label}` : ''
  }. Open details`;

  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        className={`${INVENTORY_GRID} group min-h-12 w-full items-center gap-x-4 px-4 py-3 text-left outline-none transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 md:px-5 dark:hover:bg-slate-800/50 dark:focus-visible:bg-slate-800/50`}
      >
        {/* Item: the name is the scan target; tag and category join it on narrow screens */}
        <span className="min-w-0">
          <span className="line-clamp-2 break-words text-sm font-medium text-slate-900 dark:text-slate-100">
            {item.name}
          </span>
          <span className="mt-0.5 block font-mono text-xs text-slate-500 md:hidden dark:text-slate-400">
            {item.id} · {item.category}
          </span>
          {flag && (
            <span className="mt-1 block md:hidden">
              <FlagLabel flag={flag} />
            </span>
          )}
        </span>

        {/* Tag + category get their own columns from medium up */}
        <span className="hidden truncate font-mono text-xs text-slate-500 md:block dark:text-slate-400">
          {item.id}
        </span>
        <span className="hidden text-sm text-slate-600 md:block dark:text-slate-400">{item.category}</span>

        {/* In stock: only exceptions get a flag; slashes line up between rows */}
        <span className="flex items-center justify-end gap-3">
          {flag && (
            <span className="hidden md:block">
              <FlagLabel flag={flag} />
            </span>
          )}
          <span className="inline-flex items-baseline gap-1 text-sm tabular-nums">
            <span className="min-w-[3ch] text-right font-medium text-slate-900 dark:text-slate-100">
              {item.available}
            </span>
            <span className="min-w-[5ch] text-slate-500 dark:text-slate-400">/ {item.total}</span>
          </span>
        </span>

        <ChevronRight
          size={16}
          aria-hidden="true"
          className="justify-self-end text-slate-500 transition-[transform,color] duration-150 ease-out group-hover:translate-x-0.5 group-hover:text-slate-900 dark:group-hover:text-slate-200"
        />
      </button>
    </li>
  );
};