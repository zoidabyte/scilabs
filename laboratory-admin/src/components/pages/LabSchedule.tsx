import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, X } from 'lucide-react';
import { BlockedTimes } from '../BlockedTimes';
import { ReservationModal } from '../ReservationModal';
import { ScheduleCalendar } from '../ScheduleCalendar';
import { usePresence } from '../../hooks/usePresence';
import type { LabBlock, Reservation, ReservationStatus, LabName, ScheduleStatusFilter } from '../../types';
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
  blocks: LabBlock[];
  onAddBlock: (block: Omit<LabBlock, 'id' | 'createdAt'>) => Promise<boolean>;
  onRemoveBlock: (id: string) => void;
}

const labs: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];
const statusOptions: ScheduleStatusFilter[] = ['All', 'Approved', 'Pending', 'Rejected'];

/** How many requests the card on the page shows before "View all". */
const PREVIEW_COUNT = 4;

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

const shortLab = (lab: LabName) => lab.replace(' Laboratory', '');

const sortRequests = (list: Reservation[]) =>
  [...list].sort(
    (a, b) =>
      statusRank[a.status] - statusRank[b.status] ||
      a.date.localeCompare(b.date) ||
      startMinutes(a) - startMinutes(b)
  );

/** Small red number bubble, like a notification count. Hidden from screen readers (the text next to it says it). */
const CountBubble: React.FC<{ count: number }> = ({ count }) => (
  <span
    aria-hidden="true"
    className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-rose-600 px-1.5 text-[11px] font-semibold leading-none tabular-nums text-white"
  >
    {count > 99 ? '99+' : count}
  </span>
);

/* ---------- One request in a list ---------- */

interface RequestRowProps {
  res: Reservation;
  todayKey: string;
  onOpen: (res: Reservation) => void;
}

const RequestRow: React.FC<RequestRowProps> = ({ res, todayKey, onOpen }) => (
  <li>
    <button
      type="button"
      onClick={() => onOpen(res)}
      aria-label={`${res.studentName}, ${shortLab(res.lab)}, ${res.purpose}, ${relativeDayLabel(res.date, todayKey)} ${timeLabel(res)}, ${res.status}. Open request`}
      className="flex min-h-16 w-full flex-col gap-0.5 px-5 py-3 text-left outline-none transition-colors duration-150 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 dark:hover:bg-slate-800/50 dark:focus-visible:bg-slate-800/50"
    >
      <span className="flex items-center justify-between gap-3">
        <span className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{res.studentName}</span>
        <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${statusText[res.status]}`}>
          <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
          {res.status}
        </span>
      </span>
      <span className="line-clamp-1 text-sm text-slate-700 dark:text-slate-300">{res.purpose}</span>
      <span className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
        {shortLab(res.lab)} · {res.grade} - {res.section} · {relativeDayLabel(res.date, todayKey)} · {timeLabel(res)}
      </span>
    </button>
  </li>
);

/* ---------- "View all requests" pop-up ---------- */

interface RequestsDialogProps {
  open: boolean;
  reservations: Reservation[];
  todayKey: string;
  /** True while a request's detail pop-up is open on top, so Escape only closes that one. */
  detailOpen: boolean;
  onClose: () => void;
  onSelect: (res: Reservation) => void;
}

const RequestsDialog: React.FC<RequestsDialogProps> = ({
  open,
  reservations,
  todayKey,
  detailOpen,
  onClose,
  onSelect,
}) => {
  const { mounted, visible } = usePresence(open, 200);
  const [status, setStatus] = useState<ScheduleStatusFilter>('All');
  const [labFilter, setLabFilter] = useState<LabName | 'All'>('All');
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !detailOpen) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, detailOpen, onClose]);

  useEffect(() => {
    if (visible) closeRef.current?.focus();
  }, [visible]);

  const inLab = useMemo(
    () => (labFilter === 'All' ? reservations : reservations.filter((r) => r.lab === labFilter)),
    [reservations, labFilter]
  );

  const list = useMemo(
    () => sortRequests(status === 'All' ? inLab : inLab.filter((r) => r.status === status)),
    [inLab, status]
  );

  if (!mounted) return null;

  const chip = (active: boolean) =>
    `h-9 shrink-0 rounded-lg px-3 text-xs font-medium outline-none transition-[color,background-color,transform] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] ${
      active
        ? 'bg-indigo-600 text-white'
        : 'bg-slate-100 text-slate-600 hover:text-slate-900 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
    }`;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="All requests"
      className={`fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 transition-opacity duration-200 ease-out dark:bg-slate-950/70 sm:p-6 ${
        visible ? 'opacity-100' : 'pointer-events-none opacity-0'
      }`}
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className={`relative flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl shadow-indigo-500/10 transition-[opacity,transform] duration-200 ease-out dark:border-slate-700 dark:bg-slate-900 ${
          visible ? 'translate-y-0 scale-100 opacity-100' : 'translate-y-3 scale-95 opacity-0'
        }`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            All requests{' '}
            <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400">{list.length}</span>
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-500 outline-none hover:bg-slate-100 hover:text-slate-800 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Filters */}
        <div className="space-y-2 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
          <div role="group" aria-label="Filter by status" className="flex gap-1.5 overflow-x-auto">
            {statusOptions.map((s) => {
              const count = s === 'All' ? inLab.length : inLab.filter((r) => r.status === s).length;
              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={status === s}
                  onClick={() => setStatus(s)}
                  className={chip(status === s)}
                >
                  {s} <span className="tabular-nums opacity-70">({count})</span>
                </button>
              );
            })}
          </div>
          <div role="group" aria-label="Filter by laboratory" className="flex gap-1.5 overflow-x-auto">
            {(['All', ...labs] as Array<LabName | 'All'>).map((l) => (
              <button
                key={l}
                type="button"
                aria-pressed={labFilter === l}
                onClick={() => setLabFilter(l)}
                className={chip(labFilter === l)}
              >
                {l === 'All' ? 'All labs' : shortLab(l)}
              </button>
            ))}
          </div>
        </div>

        {/* The list scrolls inside the pop-up, so the page never gets longer */}
        {list.length > 0 ? (
          <ul className="min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-800">
            {list.map((res) => (
              <RequestRow key={res.id} res={res} todayKey={todayKey} onOpen={onSelect} />
            ))}
          </ul>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No requests</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">Nothing matches these filters.</p>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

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

export const LabSchedule: React.FC<LabScheduleProps> = ({
  reservations,
  setReservations,
  blocks,
  onAddBlock,
  onRemoveBlock,
}) => {
  const [selectedLab, setSelectedLab] = useState<LabName>('Biology Laboratory');
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>('All');
  const [allOpen, setAllOpen] = useState(false);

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

  const totalPending = labs.reduce((sum, lab) => sum + pendingCounts[lab], 0);

  const labReservations = useMemo(
    () => reservations.filter((r) => r.lab === selectedLab),
    [reservations, selectedLab]
  );

  // Requests card: requests from every laboratory (respecting the status filter), a few at a time
  const requestList = useMemo(
    () => sortRequests(statusFilter === 'All' ? reservations : reservations.filter((r) => r.status === statusFilter)),
    [reservations, statusFilter]
  );
  const preview = requestList.slice(0, PREVIEW_COUNT);

  // Calendar: what's actually scheduled in the chosen lab. Rejected requests are only drawn if you filter for them.
  const calendarReservations = useMemo(
    () =>
      labReservations.filter((r) => (statusFilter === 'All' ? r.status !== 'Rejected' : r.status === statusFilter)),
    [labReservations, statusFilter]
  );

  const handleUpdateStatus = (id: string, newStatus: 'Approved' | 'Rejected', reason?: string) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus, rejectReason: reason } : r))
    );
  };

  // Opening a request also switches to its lab and jumps the calendar to its day
  const openFromList = (res: Reservation) => {
    setSelectedLab(res.lab);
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
          blocks={blocks}
          showRejected={statusFilter === 'Rejected'}
          viewMonth={viewMonth}
          onViewMonthChange={setViewMonth}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onOpenReservation={setSelectedResId}
        />
      </div>

      {/* Requests under the controls: every laboratory, a few at a time */}
      <section
        aria-label="Reservation requests"
        className="surface-frame relative z-10 overflow-hidden xl:col-start-1 xl:row-start-2 xl:self-start"
      >
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Requests <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400">{requestList.length}</span>
          </h2>
          {totalPending > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              {totalPending} pending
            </span>
          )}
        </div>

        {preview.length > 0 ? (
          <>
            <ul className="divide-y divide-slate-200 dark:divide-slate-800">
              {preview.map((res) => (
                <RequestRow key={res.id} res={res} todayKey={todayKey} onOpen={openFromList} />
              ))}
            </ul>
            {requestList.length > PREVIEW_COUNT && (
              <div className="border-t border-slate-200 p-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAllOpen(true)}
                  className="h-11 w-full rounded-lg text-sm font-medium text-indigo-700 outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98] dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                >
                  View all {requestList.length} requests
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">No requests</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {statusFilter === 'All'
                ? 'Nobody has sent a laboratory request yet.'
                : `No ${statusFilter.toLowerCase()} requests.`}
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

      {/* Closed dates and times: block a lab for a day or a time range */}
      <BlockedTimes
        className="xl:col-span-2"
        blocks={blocks}
        reservations={reservations}
        onAdd={onAddBlock}
        onRemove={onRemoveBlock}
        defaultLab={selectedLab}
      />

      {/* "View all" pop-up: the full list scrolls inside it */}
      <RequestsDialog
        open={allOpen}
        reservations={reservations}
        todayKey={todayKey}
        detailOpen={selectedRes !== null}
        onClose={() => setAllOpen(false)}
        onSelect={openFromList}
      />

      {/* Request details pop-up: always rendered so it can animate out */}
      <ReservationModal
        item={selectedRes}
        type="reservation"
        onClose={() => setSelectedResId(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </div>
  );
};