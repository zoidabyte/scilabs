import React from 'react';
import { FlaskConical } from 'lucide-react';
import { GlassCard } from './GlassCard';
import { StatusBadge } from './StatusBadge';
import type { EquipmentItem } from '../types';

interface InventoryCardProps {
  item: EquipmentItem;
  onClick: () => void;
  index?: number;
}

export const InventoryCard: React.FC<InventoryCardProps> = ({ item, onClick, index = 0 }) => {
  const isOut = item.available === 0;
  const ratio = item.total > 0 ? item.available / item.total : 0;
  const isLowStock = !isOut && ratio <= 0.25;
  const stockPercentage = Math.round(ratio * 100);

  const statusText =
    item.condition === 'Out of Order'
      ? 'Out of Order'
      : item.condition === 'Needs Maintenance'
      ? 'Needs Maintenance'
      : isOut
      ? 'Out of Stock'
      : 'Available';

  return (
    <div
      className="animate-fade-in-up h-full"
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
    >
      <GlassCard
        onClick={onClick}
        className="group relative h-full flex flex-col p-5 cursor-pointer hover:-translate-y-1.5 transition-all duration-300 ease-smooth border border-white/60 dark:border-slate-800/80 hover:border-indigo-500/40 dark:hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/10 overflow-hidden"
      >
        {/* Card Header */}
        <div className="flex items-center justify-between gap-2 mb-3.5">
          <span className="font-mono text-[11px] font-bold text-slate-400 dark:text-slate-500 tracking-wider uppercase truncate">
            {item.id}
          </span>
          <StatusBadge status={statusText} />
        </div>

        {/* Card Body */}
        <div className="flex items-start gap-3.5 mb-5">
          <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-all duration-300 ease-smooth shadow-sm group-hover:shadow-indigo-500/30 group-hover:scale-105 shrink-0">
            <FlaskConical size={22} className="transition-transform duration-300 group-hover:rotate-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base leading-snug line-clamp-2 break-words group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors duration-200">
              {item.name}
            </h3>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {item.level}
              {item.jhsSubject ? ` · ${item.jhsSubject}` : ''}
            </p>
          </div>
        </div>

        {/* Card Footer */}
        <div className="mt-auto pt-3.5 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-medium text-slate-500 dark:text-slate-400">In Stock</span>
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              <span
                className={
                  isOut
                    ? 'text-rose-500 font-bold'
                    : isLowStock
                    ? 'text-amber-500 font-bold'
                    : 'text-indigo-600 dark:text-indigo-400 font-bold'
                }
              >
                {item.available}
              </span>
              <span className="text-slate-400 dark:text-slate-500 font-normal"> / {item.total}</span>
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                isOut ? 'bg-rose-500' : isLowStock ? 'bg-amber-500' : 'bg-indigo-600 dark:bg-indigo-500'
              }`}
              style={{ width: `${stockPercentage}%` }}
            />
          </div>
        </div>
      </GlassCard>
    </div>
  );
};