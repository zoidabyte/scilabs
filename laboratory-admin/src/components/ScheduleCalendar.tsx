import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar, CalendarOff } from 'lucide-react';
import type { LabBlock, Reservation, ReservationStatus } from '../types';
import {
  addDays,
  buildMonthGrid,
  formatClock,
  formatClockCompact,
  formatHour,
  fromDateKey,
  isSameMonth,
  layoutOverlaps,
  pad2,
  parseTimeSlot,
  startOfMonth,
  toDateKey,
} from '../utils/schedule';

interface ScheduleCalendarProps {
  labName: string;
  /** Already filtered for the calendar (lab + status). */
  reservations: Reservation[];
  /** Every closed date/time. The calendar only draws the ones for `labName`. */
  blocks: LabBlock[];
  showRejected: boolean;
  viewMonth: Date;
  onViewMonthChange: (month: Date) => void;
  selectedDay: string;
  onSelectDay: (key: string) => void;
  onOpenReservation: (id: string) => void;
}

interface Entry {
  res: Reservation;
  start: number;
  end: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const HOUR_PX = 56;
const DEFAULT_START = 7 * 60; // 7 AM
const DEFAULT_END = 18 * 60; // 6 PM
const MAX_CHIPS = 2;

const monthTitleFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const dayTitleFmt = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const dayLabelFmt = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const statusStyles: Record<ReservationStatus, { chip: string; dot: string; block: string }> = {
  Approved: {
    chip: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    block:
      'border-emerald-600/30 bg-emerald-50 text-emerald-900 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200 dark:hover:bg-emerald-500/25',
  },
  // Pending = dashed outline, so "tentative" reads without relying on colour alone
  Pending: {
    chip: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
    dot: 'bg-amber-600 dark:bg-amber-400',
    block:
      'border-dashed border-amber-600/50 bg-amber-50 text-amber-900 hover:bg-amber-100 dark:border-amber-400/50 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25',
  },
  Rejected: {
    chip: 'bg-slate-100 text-slate-700 line-through dark:bg-slate-800 dark:text-slate-300',
    dot: 'bg-slate-500 dark:bg-slate-400',
    block:
      'border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
  },
};

const toEntry = (res: Reservation): Entry => {
  const range = parseTimeSlot(res.timeSlot);
  return { res, start: range?.start ?? 8 * 60, end: range?.end ?? 9 * 60 };
};

const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? full;

/** "Closed all day" or "Closed 1:00 PM – 3:00 PM" */
const blockLabel = (b: LabBlock) =>
  b.fullDay ? 'Closed all day' : `Closed ${formatClock(b.start)} – ${formatClock(b.end)}`;

// Re-reads the clock every minute so "today" and the now-line stay correct without a refresh.
function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return now;
}

const iconButton =
  'grid size-11 place-items-center rounded-lg border border-slate-200 text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

export const ScheduleCalendar: React.FC<ScheduleCalendarProps> = ({
  labName,
  reservations,
  blocks,
  showRejected,
  viewMonth,
  onViewMonthChange,
  selectedDay,
  onSelectDay,
  onOpenReservation,
}) => {
  const now = useNow();
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const cellRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusAfterRender = useRef(false);

  const days = useMemo(() => buildMonthGrid(viewMonth), [viewMonth]);

  const entriesByDay = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const res of reservations) {
      const list = map.get(res.date) ?? [];
      list.push(toEntry(res));
      map.set(res.date, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }, [reservations]);

  // Closed dates/times for the lab being shown, grouped by day
  const blocksByDay = useMemo(() => {
    const map = new Map<string, LabBlock[]>();
    for (const b of blocks) {
      if (b.lab !== labName) continue;
      const list = map.get(b.date) ?? [];
      list.push(b);
      map.set(b.date, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.start - b.start);
    return map;
  }, [blocks, labName]);

  const monthPrefix = `${viewMonth.getFullYear()}-${pad2(viewMonth.getMonth() + 1)}-`;
  const monthCount = reservations.filter((r) => r.date.startsWith(monthPrefix)).length;

  const isViewingToday = isSameMonth(viewMonth, now) && selectedDay === todayKey;

  // Keep exactly one cell in the tab order (roving tabindex)
  const gridHasSelected = days.some((d) => toDateKey(d) === selectedDay);
  const tabKey = gridHasSelected ? selectedDay : toDateKey(startOfMonth(viewMonth));

  const goToMonth = (delta: number) => {
    const target = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + delta, 1);
    onViewMonthChange(target);
    onSelectDay(isSameMonth(target, now) ? todayKey : toDateKey(target));
  };

  const goToToday = () => {
    onViewMonthChange(startOfMonth(now));
    onSelectDay(todayKey);
  };

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const deltas: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    const delta = deltas[e.key];
    if (delta === undefined) return;
    e.preventDefault();
    const next = addDays(fromDateKey(selectedDay), delta);
    focusAfterRender.current = true;
    onSelectDay(toDateKey(next));
    if (!isSameMonth(next, viewMonth)) onViewMonthChange(startOfMonth(next));
  };

  // After an arrow-key move, put focus on the newly selected day once it has rendered
  useEffect(() => {
    if (!focusAfterRender.current) return;
    focusAfterRender.current = false;
    cellRefs.current.get(selectedDay)?.focus();
  }, [selectedDay, viewMonth]);

  // ----- Selected day timeline -----
  const dayEntries = entriesByDay.get(selectedDay) ?? [];
  const placed = useMemo(() => layoutOverlaps(dayEntries), [dayEntries]);
  const hasOverlap = placed.some((p) => p.lanes > 1);
  const selectedDate = fromDateKey(selectedDay);

  const dayBlocks = blocksByDay.get(selectedDay) ?? [];
  const partialBlocks = dayBlocks.filter((b) => !b.fullDay);
  const hasFullDayBlock = dayBlocks.some((b) => b.fullDay);
  const hasAnyBlocks = blocksByDay.size > 0;

  // Stretch the visible hours to fit every session and every closed time
  const starts = [...placed.map((p) => p.start), ...partialBlocks.map((b) => b.start)];
  const ends = [...placed.map((p) => p.end), ...partialBlocks.map((b) => b.end)];
  let rangeStart = DEFAULT_START;
  let rangeEnd = DEFAULT_END;
  if (starts.length > 0) {
    rangeStart = Math.min(DEFAULT_START, Math.floor(Math.min(...starts) / 60) * 60);
    rangeEnd = Math.min(24 * 60, Math.max(DEFAULT_END, Math.ceil(Math.max(...ends) / 60) * 60));
  }
  const hourCount = (rangeEnd - rangeStart) / 60;
  const showNowLine = selectedDay === todayKey && nowMinutes >= rangeStart && nowMinutes <= rangeEnd;

  // Draw the timeline when there is something timed to show. A lone full-day closure only needs the banner.
  const showTimeline = placed.length > 0 || partialBlocks.length > 0;

  let daySubtitle = `${labName} is free all day`;
  if (dayEntries.length > 0) {
    daySubtitle = `${dayEntries.length} ${dayEntries.length === 1 ? 'session' : 'sessions'} in ${labName}`;
  } else if (hasFullDayBlock) {
    daySubtitle = `${labName} is closed all day`;
  }

  return (
    <section aria-label={`${labName} calendar`} className="surface-frame min-w-0 overflow-hidden">
      {/* Month header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 md:px-5">
        <div className="min-w-0">
          <h2 aria-live="polite" className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            {monthTitleFmt.format(viewMonth)}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {labName} · {monthCount} {monthCount === 1 ? 'session' : 'sessions'} this month
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={goToToday}
            disabled={isViewingToday}
            className="h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-indigo-500 enabled:hover:bg-slate-50 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:enabled:hover:bg-slate-800"
          >
            Today
          </button>
          <button type="button" onClick={() => goToMonth(-1)} aria-label="Previous month" className={iconButton}>
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <button type="button" onClick={() => goToMonth(1)} aria-label="Next month" className={iconButton}>
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 pb-3 text-xs text-slate-600 md:px-5 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className={`size-2 rounded-full ${statusStyles.Approved.dot}`} aria-hidden="true" />
          Approved
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`size-2 rounded-full ${statusStyles.Pending.dot}`} aria-hidden="true" />
          Pending approval
        </span>
        {showRejected && (
          <span className="inline-flex items-center gap-1.5">
            <span className={`size-2 rounded-full ${statusStyles.Rejected.dot}`} aria-hidden="true" />
            Rejected
          </span>
        )}
        {hasAnyBlocks && (
          <span className="inline-flex items-center gap-1.5">
            <CalendarOff size={12} aria-hidden="true" />
            Closed
          </span>
        )}
      </div>

      {/* Weekday header */}
      <div className="grid grid-cols-7 border-y border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40">
        {WEEKDAYS.map((name) => (
          <div key={name} className="py-2 text-center text-xs font-medium text-slate-600 dark:text-slate-400">
            <span className="md:hidden" aria-hidden="true">
              {name[0]}
            </span>
            <span className="hidden md:inline">{name}</span>
            <span className="sr-only md:hidden">{name}</span>
          </div>
        ))}
      </div>

      {/* Month grid: 1px gaps over a tinted background draw the hairlines */}
      <div
        key={`${viewMonth.getFullYear()}-${viewMonth.getMonth()}`}
        role="group"
        aria-label={monthTitleFmt.format(viewMonth)}
        onKeyDown={handleGridKeyDown}
        className="list-enter grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-800"
      >
        {days.map((date) => {
          const key = toDateKey(date);
          const inMonth = isSameMonth(date, viewMonth);
          const isToday = key === todayKey;
          const selected = key === selectedDay;
          const dayEntriesForCell = entriesByDay.get(key) ?? [];
          const cellBlocks = blocksByDay.get(key) ?? [];
          const cellFullDay = cellBlocks.some((b) => b.fullDay);
          const shown = dayEntriesForCell.slice(0, MAX_CHIPS);
          const hiddenCount = dayEntriesForCell.length - shown.length;

          const ariaLabel = `${dayLabelFmt.format(date)}${isToday ? ', today' : ''}, ${
            dayEntriesForCell.length === 0
              ? 'no sessions'
              : `${dayEntriesForCell.length} ${dayEntriesForCell.length === 1 ? 'session' : 'sessions'}`
          }${cellBlocks.length > 0 ? (cellFullDay ? ', closed all day' : ', closed part of the day') : ''}`;

          return (
            <button
              key={key}
              ref={(el) => {
                if (el) cellRefs.current.set(key, el);
                else cellRefs.current.delete(key);
              }}
              type="button"
              tabIndex={key === tabKey ? 0 : -1}
              aria-pressed={selected}
              aria-current={isToday ? 'date' : undefined}
              aria-label={ariaLabel}
              onClick={() => {
                onSelectDay(key);
                if (!inMonth) onViewMonthChange(startOfMonth(date));
              }}
              className={`relative flex min-h-[72px] flex-col items-stretch gap-1 p-1.5 text-left outline-none transition-colors duration-150 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 md:min-h-[96px] md:p-2 ${
                selected
                  ? 'bg-indigo-50 ring-1 ring-inset ring-indigo-300 dark:bg-indigo-500/10 dark:ring-indigo-400/40'
                  : inMonth
                  ? 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/60'
                  : 'bg-slate-50 hover:bg-slate-100 dark:bg-slate-900/60 dark:hover:bg-slate-800/60'
              }`}
            >
              <span
                className={`inline-flex size-7 items-center justify-center self-start rounded-full text-sm tabular-nums ${
                  isToday
                    ? 'bg-indigo-600 font-semibold text-white'
                    : inMonth
                    ? 'font-medium text-slate-900 dark:text-slate-100'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {date.getDate()}
              </span>

              {/* Closed marker: icon on phones, short label on wide screens */}
              {cellBlocks.length > 0 && (
                <span
                  title={cellBlocks.map(blockLabel).join(', ')}
                  className="flex items-center gap-1 self-start rounded bg-slate-200 px-1.5 py-0.5 text-xs font-medium text-slate-800 md:self-stretch dark:bg-slate-700 dark:text-slate-200"
                >
                  <CalendarOff size={12} aria-hidden="true" className="shrink-0" />
                  <span className="hidden truncate md:inline">
                    {cellFullDay ? 'Closed' : `Closed ${formatClockCompact(cellBlocks[0].start)}`}
                  </span>
                </span>
              )}

              {/* Wide screens: time + first name; narrow screens: coloured dots */}
              {dayEntriesForCell.length > 0 && (
                <>
                  <span className="hidden flex-col gap-1 md:flex">
                    {shown.map((entry) => (
                      <span
                        key={entry.res.id}
                        title={`${entry.res.studentName}, ${formatClock(entry.start)} – ${formatClock(entry.end)} (${entry.res.status})`}
                        className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-xs ${statusStyles[entry.res.status].chip}`}
                      >
                        <span className="shrink-0 font-medium tabular-nums">{formatClockCompact(entry.start)}</span>
                        <span className="truncate">{firstName(entry.res.studentName)}</span>
                      </span>
                    ))}
                    {hiddenCount > 0 && (
                      <span className="px-1.5 text-xs text-slate-600 dark:text-slate-400">+{hiddenCount} more</span>
                    )}
                  </span>
                  <span className="flex flex-wrap gap-0.5 md:hidden" aria-hidden="true">
                    {dayEntriesForCell.slice(0, 4).map((entry) => (
                      <span key={entry.res.id} className={`size-1.5 rounded-full ${statusStyles[entry.res.status].dot}`} />
                    ))}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>

      {/* Selected day */}
      <div className="border-t border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-4 md:px-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {dayTitleFmt.format(selectedDate)}
              {selectedDay === todayKey && (
                <span className="ml-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">Today</span>
              )}
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">{daySubtitle}</p>
          </div>
          {hasOverlap && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              Overlapping times
            </span>
          )}
        </div>

        {/* Closed banners for this day */}
        {dayBlocks.length > 0 && (
          <ul className="mx-4 mb-3 space-y-1.5 md:mx-5">
            {dayBlocks.map((b) => (
              <li
                key={b.id}
                className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-800 dark:bg-slate-800 dark:text-slate-200"
              >
                <CalendarOff size={16} aria-hidden="true" className="shrink-0 text-slate-500 dark:text-slate-400" />
                <span className="font-medium tabular-nums">{blockLabel(b)}</span>
                {b.reason && <span className="min-w-0 truncate text-slate-600 dark:text-slate-400">· {b.reason}</span>}
              </li>
            ))}
          </ul>
        )}

        {!showTimeline ? (
          !hasFullDayBlock && (
            <div className="flex flex-col items-center px-6 pb-12 pt-4 text-center">
              <Calendar size={24} aria-hidden="true" className="mb-3 text-slate-500 dark:text-slate-400" />
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Nothing scheduled</p>
              <p className="mt-1 max-w-xs text-sm text-slate-600 dark:text-slate-400">
                Approved and pending sessions for this day will show up here, at their time.
              </p>
            </div>
          )
        ) : (
          <div className="px-4 pb-6 pt-3 md:px-5">
            <div className="relative" style={{ height: hourCount * HOUR_PX }}>
              {/* Hour lines + labels */}
              {Array.from({ length: hourCount + 1 }, (_, i) => {
                const hour = rangeStart / 60 + i;
                return (
                  <div key={hour} className="absolute inset-x-0" style={{ top: i * HOUR_PX }}>
                    <span className="absolute left-0 w-12 -translate-y-1/2 text-right text-xs tabular-nums text-slate-500 dark:text-slate-400">
                      {formatHour(hour)}
                    </span>
                    <span className="absolute left-14 right-0 border-t border-slate-200 dark:border-slate-800" />
                  </div>
                );
              })}

              {/* Closed times sit behind the sessions */}
              {dayBlocks.map((b) => {
                const s = b.fullDay ? rangeStart : Math.max(b.start, rangeStart);
                const e = b.fullDay ? rangeEnd : Math.min(b.end, rangeEnd);
                if (e <= s) return null;
                return (
                  <div
                    key={b.id}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-14 right-0 rounded-lg border border-dashed border-slate-300 bg-slate-100/80 dark:border-slate-600 dark:bg-slate-800/60"
                    style={{ top: ((s - rangeStart) / 60) * HOUR_PX, height: ((e - s) / 60) * HOUR_PX }}
                  >
                    <span className="m-2 inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400">
                      <CalendarOff size={12} aria-hidden="true" />
                      Closed
                    </span>
                  </div>
                );
              })}

              {/* Sessions at their real times */}
              <div className="absolute inset-y-0 left-14 right-0">
                {placed.map((p) => {
                  const top = ((p.start - rangeStart) / 60) * HOUR_PX;
                  const height = ((p.end - p.start) / 60) * HOUR_PX;
                  const compact = height < 48;
                  const roomy = height >= 80;
                  const range = `${formatClock(p.start)} – ${formatClock(p.end)}`;
                  return (
                    <div
                      key={p.res.id}
                      className="absolute p-0.5"
                      style={{
                        top,
                        height,
                        left: `${(p.lane / p.lanes) * 100}%`,
                        width: `${100 / p.lanes}%`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onOpenReservation(p.res.id)}
                        aria-label={`${p.res.studentName}, ${range}, ${p.res.status}. Open request`}
                        className={`flex h-full w-full flex-col overflow-hidden rounded-lg border px-2.5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                          compact ? 'justify-center py-0.5' : 'py-1.5'
                        } ${statusStyles[p.res.status].block}`}
                      >
                        {compact ? (
                          <span className="truncate text-xs">
                            <span className="font-medium">{p.res.studentName}</span> · {range}
                          </span>
                        ) : (
                          <>
                            <span className="truncate text-sm font-medium">{p.res.studentName}</span>
                            <span className="truncate text-xs tabular-nums">
                              {range} · {p.res.status}
                            </span>
                            {roomy && <span className="mt-0.5 line-clamp-2 text-xs">{p.res.purpose}</span>}
                          </>
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Now line (today only) */}
              {showNowLine && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-14 right-0 z-10 flex -translate-y-1/2 items-center"
                  style={{ top: ((nowMinutes - rangeStart) / 60) * HOUR_PX }}
                >
                  <span className="-ml-1 size-2 shrink-0 rounded-full bg-rose-500" />
                  <span className="h-px flex-1 bg-rose-500" />
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};