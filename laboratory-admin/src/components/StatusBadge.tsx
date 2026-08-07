import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  let styles = 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300';

  if (['Approved', 'Available', 'Good', 'Already Done'].includes(status)) {
    styles = 'bg-emerald-100/80 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200/50 dark:border-emerald-800/50';
  } else if (['Pending', 'Fair', 'Needs Maintenance'].includes(status)) {
    styles = 'bg-amber-100/80 text-amber-800 dark:bg-amber-950/50 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/50';
  } else if (['Rejected', 'Out of Order', 'Ongoing'].includes(status)) {
    styles = status === 'Ongoing' 
      ? 'bg-indigo-100/80 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50'
      : 'bg-rose-100/80 text-rose-800 dark:bg-rose-950/50 dark:text-rose-400 border border-rose-200/50 dark:border-rose-800/50';
  }

  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold tracking-wide uppercase ${styles}`}>
      {status}
    </span>
  );
};