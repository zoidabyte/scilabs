import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  let styles = 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20';

  const statusUpper = status.toUpperCase();

  if (['APPROVED', 'AVAILABLE', 'GOOD', 'ALREADY DONE'].includes(statusUpper)) {
    styles = 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 shadow-xs shadow-emerald-500/5';
  } else if (['PENDING', 'FAIR', 'NEEDS MAINTENANCE', 'MAINTENANCE'].includes(statusUpper)) {
    styles = 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/25 shadow-xs shadow-amber-500/5';
  } else if (['ONGOING', 'IN USE'].includes(statusUpper)) {
    styles = 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25 shadow-xs shadow-indigo-500/5';
  } else if (['SCHEDULED'].includes(statusUpper)) {
    styles = 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25 shadow-xs shadow-sky-500/5';
  } else if (['REJECTED', 'OVERDUE', 'OUT OF ORDER', 'OUT OF STOCK'].includes(statusUpper)) {
    styles = 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25 shadow-xs shadow-rose-500/5';
  }

  return (
    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase border transition-all duration-200 ${styles}`}>
      {status}
    </span>
  );
};