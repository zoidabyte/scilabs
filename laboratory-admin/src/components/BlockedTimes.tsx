import React, { useMemo, useState } from 'react';
import { CalendarOff, Trash2 } from 'lucide-react';
import type { LabBlock, LabName, Reservation } from '../types';
import { formatClock, parseTimeSlot, relativeDayLabel, toDateKey } from '../utils/schedule';

interface BlockedTimesProps {
  blocks: LabBlock[];
  reservations: Reservation[];
  /** Resolves true when the closed time was saved. */
  onAdd: (block: Omit<LabBlock, 'id' | 'createdAt'>) => Promise<boolean>;
  onRemove: (id: string) => void;
  defaultLab?: LabName;
  className?: string;
}

const labs: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];
const shortLab = (lab: LabName) => lab.replace(' Laboratory', '');

/** "13:30" -> 810 minutes after midnight */
const toMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

const fieldClass =
  'h-11 w-full rounded-xl border border-[#8895aa] bg-white px-3.5 text-sm text-slate-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100';

const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-400';

export const BlockedTimes: React.FC<BlockedTimesProps> = ({
  blocks,
  reservations,
  onAdd,
  onRemove,
  defaultLab = 'Biology Laboratory',
  className = '',
}) => {
  const [lab, setLab] = useState<LabName>(defaultLab);
  const [date, setDate] = useState('');
  const [fullDay, setFullDay] = useState(false);
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('10:00');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const todayKey = toDateKey(new Date());
  const startMin = toMinutes(start);
  const endMin = toMinutes(end);

  let problem: string | null = null;
  if (date && date < todayKey) problem = 'Pick today or a later date.';
  else if (!fullDay && (!start || !end || endMin <= startMin)) problem = 'The end time must be after the start time.';

  const canSave = Boolean(date) && !problem && !saving;

  // Bookings that already exist in the time being closed. They are NOT cancelled, so the admin should know.
  const conflicts = useMemo(() => {
    if (!date) return 0;
    return reservations.filter((r) => {
      if (r.lab !== lab || r.date !== date || r.status === 'Rejected') return false;
      if (fullDay) return true;
      const range = parseTimeSlot(r.timeSlot);
      return range ? range.start < endMin && range.end > startMin : false;
    }).length;
  }, [reservations, lab, date, fullDay, startMin, endMin]);

  const upcoming = useMemo(
    () =>
      blocks
        .filter((b) => b.date >= todayKey)
        .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start),
    [blocks, todayKey]
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    const ok = await onAdd({
      lab,
      date,
      fullDay,
      start: fullDay ? 0 : startMin,
      end: fullDay ? 24 * 60 : endMin,
      reason: reason.trim() || undefined,
    });
    setSaving(false);
    if (ok) {
      setDate('');
      setReason('');
    }
  };

  return (
    <section aria-label="Closed dates and times" className={`surface-frame overflow-hidden ${className}`}>
      <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <CalendarOff size={18} aria-hidden="true" className="text-slate-500 dark:text-slate-400" />
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Closed dates &amp; times</h2>
      </div>

      <div className="grid gap-6 p-5 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="block-lab" className={labelClass}>
              Laboratory
            </label>
            <select id="block-lab" value={lab} onChange={(e) => setLab(e.target.value as LabName)} className={fieldClass}>
              {labs.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label htmlFor="block-date" className={labelClass}>
              Date
            </label>
            <input
              id="block-date"
              type="date"
              min={todayKey}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={fieldClass}
            />
          </div>

          {/* Full day switch */}
          <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-100 px-3.5 dark:bg-slate-800">
            <span id="block-fullday-label" className="text-sm font-medium text-slate-800 dark:text-slate-200">
              Full day
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={fullDay}
              aria-labelledby="block-fullday-label"
              onClick={() => setFullDay((v) => !v)}
              className={`relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                fullDay ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-150 ${
                  fullDay ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label htmlFor="block-start" className={labelClass}>
                From
              </label>
              <input
                id="block-start"
                type="time"
                value={start}
                disabled={fullDay}
                onChange={(e) => setStart(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="block-end" className={labelClass}>
                Until
              </label>
              <input
                id="block-end"
                type="time"
                value={end}
                disabled={fullDay}
                onChange={(e) => setEnd(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="block-reason" className={labelClass}>
              Reason <span className="font-normal">(optional, only you see this)</span>
            </label>
            <input
              id="block-reason"
              type="text"
              maxLength={80}
              autoComplete="off"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Maintenance, school event"
              className={fieldClass}
            />
          </div>

          {problem && (
            <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
              {problem}
            </p>
          )}
          {!problem && conflicts > 0 && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {conflicts} existing {conflicts === 1 ? 'request is' : 'requests are'} already in this time. Closing it
              won’t cancel {conflicts === 1 ? 'it' : 'them'}, so reject {conflicts === 1 ? 'it' : 'them'} yourself if
              needed.
            </p>
          )}

          <button
            type="submit"
            disabled={!canSave}
            className="h-11 w-full rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white outline-none transition-[background-color,transform,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 enabled:hover:bg-indigo-700 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
          >
            {saving ? 'Saving…' : fullDay ? 'Close for the whole day' : 'Close this time'}
          </button>
        </form>

        {/* Upcoming closures */}
        <div className="min-w-0">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Upcoming <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400">{upcoming.length}</span>
          </h3>

          {upcoming.length > 0 ? (
            <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {upcoming.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                      {shortLab(b.lab)} · {b.date}
                    </p>
                    <p className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                      {relativeDayLabel(b.date, todayKey)} ·{' '}
                      {b.fullDay ? 'Full day' : `${formatClock(b.start)} – ${formatClock(b.end)}`}
                      {b.reason ? ` · ${b.reason}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(b.id)}
                    aria-label={`Reopen ${shortLab(b.lab)} on ${b.date}`}
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-500 outline-none transition-colors duration-150 hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Nothing is closed</p>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Students can book any open time. Closed dates will show up here.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};