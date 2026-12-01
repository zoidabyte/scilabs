import React, { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { GlassCard } from './GlassCard';
import type { NavPage } from '../types';

/* ---------- Minimum loading time ---------- */

/**
 * Keeps "loading" true for at least `minMs` after the page first opens,
 * so the skeleton doesn't just flash when the data arrives instantly.
 */
export function useMinimumLoading(loading: boolean, minMs = 2000): boolean {
  const [holding, setHolding] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setHolding(false), minMs);
    return () => clearTimeout(timer);
  }, [minMs]);
  return loading || holding;
}

/* ---------- Building blocks ---------- */

/** One pulsing placeholder block. Size and shape come from className. */
export const Skeleton: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div
    aria-hidden="true"
    className={`animate-pulse motion-reduce:animate-none rounded-md bg-slate-200/80 dark:bg-slate-700/50 ${className}`}
  />
);

interface LoadingBadgeProps {
  show: boolean;
  label?: string;
  /** Vertical position. The student page passes a higher one so it clears the bottom nav bar. */
  bottomClass?: string;
}

/** Small spinner badge fixed to the bottom-right corner. Disappears when `show` is false. */
export const LoadingBadge: React.FC<LoadingBadgeProps> = ({
  show,
  label = 'Syncing data…',
  bottomClass = 'bottom-4 sm:bottom-6',
}) => {
  if (!show) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-fade-in-up fixed right-4 z-50 flex items-center gap-2.5 rounded-full border border-slate-200/80 bg-white/90 px-4 py-2.5 text-xs font-medium text-slate-700 shadow-lg shadow-indigo-500/10 backdrop-blur dark:border-slate-700/80 dark:bg-slate-900/90 dark:text-slate-200 sm:right-6 ${bottomClass}`}
    >
      <Loader2 size={16} aria-hidden="true" className="animate-spin text-indigo-600 dark:text-indigo-400" />
      {label}
    </div>
  );
};

/* ---------- Whole-screen pieces (admin) ---------- */

/** Matches the desktop sidebar. Hidden on phones, where the real sidebar is an off-screen drawer. */
export const SidebarSkeleton: React.FC = () => (
  <aside
    aria-hidden="true"
    className="hidden w-64 shrink-0 flex-col justify-between border-r border-slate-200/50 bg-white/90 p-4 dark:border-slate-800/50 dark:bg-slate-900/90 lg:sticky lg:top-0 lg:flex lg:h-dvh"
  >
    <div>
      {/* Logo + name */}
      <div className="mb-6 flex items-center gap-3 border-b border-slate-200/60 px-3 py-4 dark:border-slate-800/60">
        <Skeleton className="size-11 shrink-0 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-20" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>

      {/* Nav items */}
      <div className="space-y-1.5">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex h-11 items-center gap-3 px-3.5">
            <Skeleton className="size-[18px] rounded" />
            <Skeleton className="h-3.5 w-24" />
          </div>
        ))}
      </div>
    </div>

    {/* Footer card */}
    <div className="space-y-2 rounded-xl border border-slate-200/50 bg-slate-100/70 px-3.5 py-3 dark:border-slate-800/60 dark:bg-slate-800/40">
      <Skeleton className="h-2.5 w-16" />
      <Skeleton className="h-3.5 w-20" />
    </div>
  </aside>
);

/** The sticky top bar that phones and tablets show instead of the sidebar. */
export const MobileTopBarSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200/60 bg-white/95 px-4 py-3 dark:border-slate-800/60 dark:bg-slate-950/95 lg:hidden"
  >
    <Skeleton className="-ml-2 size-10 rounded-xl" />
    <Skeleton className="size-7 rounded-lg" />
    <Skeleton className="h-4 w-36" />
  </div>
);

/** Page title + subtitle. */
export const PageHeaderSkeleton: React.FC = () => (
  <div aria-hidden="true" className="mb-6 space-y-2.5 lg:mb-8">
    <Skeleton className="h-8 w-64 max-w-full sm:h-9" />
    <Skeleton className="h-3 w-80 max-w-full" />
  </div>
);

/* ---------- Admin page skeletons ---------- */

export const ApparatusSkeleton: React.FC = () => (
  <div aria-hidden="true" className="w-full max-w-5xl space-y-4">
    {/* Toolbar: level tabs + search */}
    <div className="flex flex-col-reverse gap-3 border-b border-slate-200 pb-3 dark:border-slate-800 md:flex-row md:items-end md:justify-between">
      <div className="flex gap-3">
        <Skeleton className="h-7 w-32" />
        <Skeleton className="h-7 w-16" />
      </div>
      <Skeleton className="h-11 w-full rounded-xl md:w-80" />
    </div>

    {/* Category chips */}
    <div className="flex flex-wrap gap-2">
      {['w-16', 'w-24', 'w-20', 'w-28', 'w-24'].map((w, i) => (
        <Skeleton key={i} className={`h-9 rounded-full ${w}`} />
      ))}
    </div>

    {/* List */}
    <div className="surface-frame overflow-hidden">
      <div className="flex h-11 items-center gap-6 border-b border-slate-200 bg-slate-50 px-5 dark:border-slate-800 dark:bg-slate-800/40">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="hidden h-3 w-10 md:block" />
        <Skeleton className="hidden h-3 w-16 md:block" />
        <Skeleton className="ml-auto h-3 w-16" />
      </div>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-5 py-4">
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3.5 w-2/3 max-w-xs" />
              <Skeleton className="h-3 w-1/4 max-w-[8rem]" />
            </div>
            <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
            <Skeleton className="h-4 w-14" />
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 dark:border-slate-800">
        <Skeleton className="h-4 w-32" />
        <div className="flex gap-2">
          <Skeleton className="h-11 w-24 rounded-lg" />
          <Skeleton className="h-11 w-20 rounded-lg" />
        </div>
      </div>
    </div>
  </div>
);

export const ScheduleSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)] xl:grid-rows-[auto_1fr]"
  >
    {/* Controls */}
    <div className="surface-frame space-y-5 p-5 xl:col-start-1 xl:row-start-1">
      <Skeleton className="h-5 w-40" />
      <div className="space-y-2">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-3 w-14" />
        <Skeleton className="h-[52px] w-full rounded-xl" />
      </div>
    </div>

    {/* Calendar */}
    <div className="surface-frame min-w-0 space-y-4 p-5 xl:col-start-2 xl:row-span-2 xl:row-start-1">
      <div className="flex items-center justify-between">
        <Skeleton className="h-6 w-40" />
        <div className="flex gap-2">
          <Skeleton className="size-10 rounded-xl" />
          <Skeleton className="size-10 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 7 }).map((_, i) => (
          <Skeleton key={i} className="mx-auto h-3 w-8" />
        ))}
      </div>
      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: 35 }).map((_, i) => (
          <Skeleton key={i} className="h-14 rounded-lg sm:h-20" />
        ))}
      </div>
    </div>

    {/* Requests */}
    <div className="surface-frame overflow-hidden xl:col-start-1 xl:row-start-2 xl:self-start">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-4 w-20" />
      </div>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="space-y-2 px-5 py-3.5">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const HistorySkeleton: React.FC = () => (
  <GlassCard className="space-y-6 p-4 sm:p-6">
    <div
      aria-hidden="true"
      className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800"
    >
      <Skeleton className="h-6 w-36" />
      <div className="flex flex-wrap gap-2">
        <Skeleton className="h-8 w-28 rounded-xl" />
        <Skeleton className="h-8 w-24 rounded-xl" />
        <Skeleton className="h-8 w-24 rounded-xl" />
        <Skeleton className="h-8 w-32 rounded-xl" />
      </div>
    </div>
    <div aria-hidden="true" className="space-y-1">
      <div className="flex gap-6 border-b border-slate-200 pb-3 dark:border-slate-800">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-3 w-28" />
        <Skeleton className="ml-auto h-3 w-14" />
      </div>
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-6 border-b border-slate-100 py-4 last:border-b-0 dark:border-slate-800"
        >
          <Skeleton className="h-3.5 w-32 shrink-0" />
          <div className="w-32 shrink-0 space-y-2">
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
          <Skeleton className="h-3.5 min-w-0 flex-1" />
          <Skeleton className="h-5 w-20 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  </GlassCard>
);

/** Picks the skeleton that matches the page being loaded. */
export const PageSkeleton: React.FC<{ page: NavPage }> = ({ page }) => {
  if (page === 'schedule') return <ScheduleSkeleton />;
  if (page === 'history') return <HistorySkeleton />;
  return <ApparatusSkeleton />;
};

/* ---------- Student page skeletons (phone layout) ---------- */

/** Top bar: logo + name. */
export const StudentHeaderSkeleton: React.FC = () => (
  <header
    aria-hidden="true"
    className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 dark:border-slate-800 dark:bg-slate-950/95"
  >
    <Skeleton className="size-8 shrink-0 rounded-lg" />
    <Skeleton className="h-4 w-40" />
  </header>
);

/** Bottom tab bar: three icons with labels. */
export const StudentNavSkeleton: React.FC = () => (
  <div
    aria-hidden="true"
    className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom,0px)] dark:border-slate-800 dark:bg-slate-950"
  >
    <div className="mx-auto grid h-16 max-w-md grid-cols-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="flex flex-col items-center justify-center gap-1.5">
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="h-3 w-12" />
        </div>
      ))}
    </div>
  </div>
);

/** The page content between the header and the bottom bar. */
export const StudentSkeleton: React.FC = () => (
  <div aria-hidden="true" className="space-y-4">
    <Skeleton className="h-6 w-44" />
    <Skeleton className="h-11 w-full rounded-xl" />
    <div className="flex gap-2 overflow-hidden">
      <Skeleton className="h-9 w-16 shrink-0 rounded-full" />
      <Skeleton className="h-9 w-24 shrink-0 rounded-full" />
      <Skeleton className="h-9 w-20 shrink-0 rounded-full" />
      <Skeleton className="h-9 w-24 shrink-0 rounded-full" />
    </div>
    <div className="space-y-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-10 w-24 rounded-xl" />
        </div>
      ))}
    </div>
  </div>
);