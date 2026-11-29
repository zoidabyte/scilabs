import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { ReservationModal } from '../ReservationModal';
import { ScheduleCalendar } from '../ScheduleCalendar';
import { usePresence } from '../../hooks/usePresence';
import type { Reservation, ReservationStatus, LabName, ScheduleStatusFilter } from '../../types';
import {
  formatClock,
  fromDateKey,
  parseTimeSlot,
  relativeDayLabel,
  startOfMonth,
  toDateKey,
} from '../../utils/schedule';

interface LabScheduleProps {
  reservations: Reservation[];
  setReservations: React.Dispatch<React.SetStateAction<Reservation[]>>;
}

const labs: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];
const statusOptions: ScheduleStatusFilter[] = ['All', 'Approved', 'Pending', 'Rejected'];

// Needs-action first, then by date and time
const statusRank: Record<ReservationStatus, number> = { Pending: 0, Approved: 1, Rejected: 2 };

const statusText: Record<ReservationStatus, string> = {
  Approved: 'text-emerald-700 dark:text-emerald-400',
  Pending: 'text-amber-700 dark:text-amber-400',
  Rejected: 'text-rose-700 dark:text-rose-400',
};

const startMinutes = (res: Reservation) => parseTimeSlot(res.timeSlot)?.start ?? 0;

const timeLabel = (res: Reservation) => {
  const range = parseTimeSlot(res.timeSlot);
  return range ? `${formatClock(range.start)} – ${formatClock(range.end)}` : res.timeSlot;
};

/** Small red number bubble, like a notification count. Hidden from screen readers (the text next to it says it). */
const CountBubble: React.FC<{ count: number }> = ({ count }) => (
  <span
    aria-hidden="true"
    className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold leading-none tabular-nums text-white"
  >
    {count > 99 ? '99+' : count}
  </span>
);

/* ---------- Laboratory picker (solid pop-up, closes smoothly) ---------- */

interface LabPickerProps {
  value: LabName;
  counts: Record<LabName, number>;
  pending: Record<LabName, number>;
  onChange: (lab: LabName) => void;
}

const LabPicker: React.FC<LabPickerProps> = ({ value, counts, pending, onChange }) => {
  const [open, setOpen] = useState(false);
  const menu = usePresence(open, 160);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Pending requests in the labs you are NOT looking at, so nothing gets missed
  const otherPending = labs.reduce((sum, lab) => (lab === value ? sum : sum + pending[lab]), 0);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!menu.visible) return;
    itemRefs.current[Math.max(0, labs.indexOf(value))]?.focus();
  }, [menu.visible]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' && !open) {
      e.preventDefault();
      setOpen(true);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const items = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null);
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === 'ArrowDown' ? (current + 1) % items.length : (current - 1 + items.length) % items.length;
    items[next]?.focus();
  };

  return (
    <div ref={wrapRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleTriggerKeyDown}
        className="flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-[#8895aa] bg-white px-3.5 text-sm font-medium text-slate-900 outline-none transition-[border-color,box-shadow,transform] duration-150 ease-out hover:border-slate-500 focus-visible:border-indigo-500 focus-visible:ring-4 focus-visible:ring-indigo-500/15 active:scale-[0.99] dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:hover:border-slate-400"
      >
        <span className="truncate">{value}</span>
        <span className="flex shrink-0 items-center gap-2">
          {otherPending > 0 && (
            <>
              <CountBubble count={otherPending} />
              <span className="sr-only">{otherPending} pending in other laboratories</span>
            </>
          )}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={`text-slate-500 transition-transform duration-200 ease-out dark:text-slate-400 ${
              open ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </span>
      </button>

      {menu.mounted && (
        <div
          role="menu"
          aria-label="Choose laboratory"
          onKeyDown={handleMenuKeyDown}
          className={`absolute inset-x-0 top-full z-40 mt-1 origin-top rounded-xl bg-white p-1.5 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.07)] ring-1 ring-slate-900/10 transition-[opacity,transform] duration-150 ease-out dark:bg-slate-900 dark:ring-white/10 ${
            menu.visible ? 'translate-y-0 scale-100 opacity-100' : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
          }`}
        >
          {labs.map((lab, index) => {
            const selected = lab === value;
            return (
              <button
                key={lab}
                ref={(el) => {
                  itemRefs.current[index] = el;
                }}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  onChange(lab);
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
                className={`flex min-h-11 w-full items-center justify-between rounded-md px-3 text-left text-sm outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                  selected
                    ? 'bg-indigo-50 font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex size-4 items-center justify-center">
                    {selected && <Check size={16} aria-hidden="true" />}
                  </span>
                  {lab}
                </span>
                <span className="flex items-center gap-2">
                  {pending[lab] > 0 && (
                    <>
                      <CountBubble count={pending[lab]} />
                      <span className="sr-only">{pending[lab]} pending</span>
                    </>
                  )}
                  <span className="text-xs font-normal tabular-nums text-slate-500 dark:text-slate-400">
                    {counts[lab]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ---------- Page ---------- */

export const LabSchedule: React.FC<LabScheduleProps> = ({ reservations, setReservations }) => {
  const [selectedLab, setSelectedLab] = useState<LabName>('Biology Laboratory');
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>('All');

  // The calendar opens on the current month with today selected
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDay, setSelectedDay] = useState(() => toDateKey(new Date()));

  // Store only the id; read the live reservation so the modal is never stale
  const [selectedResId, setSelectedResId] = useState<string | null>(null);
  const selectedRes = reservations.find((r) => r.id === selectedResId) ?? null;

  const todayKey = toDateKey(new Date());

  const labCounts = useMemo(() => {
    const counts: Record<LabName, number> = {
      'Biology Laboratory': 0,
      'Chemistry Laboratory': 0,
      'Physics Laboratory': 0,
    };
    for (const r of reservations) counts[r.lab] += 1;
    return counts;
  }, [reservations]);

  // Requests still waiting for an answer, per laboratory
  const pendingCounts = useMemo(() => {
    const counts: Record<LabName, number> = {
      'Biology Laboratory': 0,
      'Chemistry Laboratory': 0,
      'Physics Laboratory': 0,
    };
    for (const r of reservations) if (r.status === 'Pending') counts[r.lab] += 1;
    return counts;
  }, [reservations]);

  const labReservations = useMemo(
    () => reservations.filter((r) => r.lab === selectedLab),
    [reservations, selectedLab]
  );

  // Requests list: everything people asked for in this lab (respecting the status filter)
  const requestList = useMemo(() => {
    const filtered =
      statusFilter === 'All' ? labReservations : labReservations.filter((r) => r.status === statusFilter);
    return [...filtered].sort(
      (a, b) =>
        statusRank[a.status] - statusRank[b.status] ||
        a.date.localeCompare(b.date) ||
        startMinutes(a) - startMinutes(b)
    );
  }, [labReservations, statusFilter]);

  // Calendar: what's actually scheduled. Rejected requests are only drawn if you filter for them.
  const calendarReservations = useMemo(
    () =>
      labReservations.filter((r) => (statusFilter === 'All' ? r.status !== 'Rejected' : r.status === statusFilter)),
    [labReservations, statusFilter]
  );

  const pendingCount = labReservations.filter((r) => r.status === 'Pending').length;

  const handleUpdateStatus = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
  };

  // Opening a request from the list also jumps the calendar to its day
  const openFromList = (res: Reservation) => {
    setSelectedResId(res.id);
    setViewMonth(startOfMonth(fromDateKey(res.date)));
    setSelectedDay(res.date);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)] xl:grid-rows-[auto_1fr]">
      {/* Controls */}
      <section
        aria-label="Schedule controls"
        className="surface-frame relative z-20 space-y-5 p-5 xl:col-start-1 xl:row-start-1"
      >
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Schedule controls</h2>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Laboratory</span>
          <LabPicker value={selectedLab} counts={labCounts} pending={pendingCounts} onChange={setSelectedLab} />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">Status</span>
          <div
            role="group"
            aria-label="Filter by status"
            className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
          >
            {statusOptions.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={statusFilter === s}
                onClick={() => setStatusFilter(s)}
                className={`h-11 rounded-lg px-1 text-xs font-medium outline-none transition-[color,background-color,box-shadow,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 active:scale-[0.96] ${
                  statusFilter === s
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Rejected requests stay in the list but aren’t drawn on the calendar.
          </p>
        </div>
      </section>

      {/* Calendar (second in the source so it sits above the list on small screens) */}
      <div className="min-w-0 xl:col-start-2 xl:row-span-2 xl:row-start-1">
        <ScheduleCalendar
          labName={selectedLab}
          reservations={calendarReservations}
          showRejected={statusFilter === 'Rejected'}
          viewMonth={viewMonth}
          onViewMonthChange={setViewMonth}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onOpenReservation={setSelectedResId}
        />
      </div>

      {/* Requests under the controls */}
      <section
        aria-label="Reservation requests"
        className="surface-frame relative z-10 overflow-hidden xl:col-start-1 xl:row-start-2 xl:self-start"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Requests <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400">{requestList.length}</span>
          </h2>
          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {pendingCount} pending
            </span>
          )}
        </div>

        {requestList.length > 0 ? (
          <ul className="max-h-[28rem] divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
            {requestList.map((res) => (
              <li key={res.id}>
                <button
                  type="button"
                  onClick={() => openFromList(res)}
                  aria-label={`${res.studentName}, ${res.purpose}, ${relativeDayLabel(res.date, todayKey)} ${timeLabel(res)}, ${res.status}. Open request`}
                  className="flex min-h-16 w-full flex-col gap-0.5 px-5 py-3 text-left outline-none transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:hover:bg-slate-800/50 dark:focus-visible:bg-slate-800/50"
                >
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {res.studentName}
                    </span>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${statusText[res.status]}`}>
                      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                      {res.status}
                    </span>
                  </span>
                  <span className="line-clamp-1 text-sm text-slate-700 dark:text-slate-300">{res.purpose}</span>
                  <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {res.grade} - {res.section} · {relativeDayLabel(res.date, todayKey)} · {timeLabel(res)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No requests</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {statusFilter === 'All'
                ? `Nobody has requested the ${selectedLab} yet.`
                : `No ${statusFilter.toLowerCase()} requests for the ${selectedLab}.`}
            </p>
            {statusFilter !== 'All' && (
              <button
                type="button"
                onClick={() => setStatusFilter('All')}
                className="mt-4 h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Show all statuses
              </button>
            )}
          </div>
        )}
      </section>

      {/* Modal: always rendered so it can animate out */}
      <ReservationModal
        item={selectedRes}
        type="reservation"
        onClose={() => setSelectedResId(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </div>
  );
};