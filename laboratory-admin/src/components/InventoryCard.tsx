import React from 'react';
import { GlassCard } from './GlassCard';
import { StatusBadge } from './StatusBadge';
import type { EquipmentItem } from '../types';
import { Box } from 'lucide-react';

interface InventoryCardProps {
  item: EquipmentItem;
  onClick: () => void;
}

export const InventoryCard: React.FC<InventoryCardProps> = ({ item, onClick }) => {
  const isAvailable = item.available > 0;

  return (
    <GlassCard 
      onClick={onClick}
      className="p-5 cursor-pointer hover:-translate-y-1 group transition-all duration-200"
    >
      <div className="flex items-start justify-between mb-3">
        <span className="font-mono text-xs font-bold text-slate-400 dark:text-slate-500 tracking-wider">
          {item.id}
        </span>
        <StatusBadge status={isAvailable ? 'Available' : 'Out of Order'} />
      </div>

      <div className="flex items-center gap-3 my-2">
        <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 group-hover:scale-105 transition-transform">
          <Box size={22} />
        </div>
        <div>
          <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">{item.name}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {item.level} {item.jhsSubject ? `• ${item.jhsSubject}` : ''}
          </p>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
        <span className="text-slate-500 dark:text-slate-400">In Stock</span>
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          <span className={item.available < 5 ? 'text-rose-500 font-bold' : 'text-indigo-600 dark:text-indigo-400 font-bold'}>
            {item.available}
          </span> / {item.total}
        </span>
      </div>
    </GlassCard>
  );
};