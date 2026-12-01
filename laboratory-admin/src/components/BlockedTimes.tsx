import React, { useMemo, useState } from 'react';
import { CalendarOff, Trash2 } from 'lucide-react';
import type { LabBlock, LabName, Reservation } from '../types';
import { formatClock, parseTimeSlot, relativeDayLabel, toDateKey } from '../utils/schedule';

interface BlockedTimesProps {
  blocks: LabBlock[];
  reservations: Reservation[];
  /** Resolves true when the closed time was saved. Called once per laboratory per closed day. */
  onAdd: (block: Omit<LabBlock, 'id' | 'createdAt'>) => Promise<boolean>;
  onRemove: (id: string) => void;
  defaultLab?: LabName;
  className?: string;
}

type RepeatMode = 'single' | 'range' | 'weekly';

const labs: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];
const shortLab = (lab: LabName) => lab.replace(' Laboratory', '');

const MODES: Array<{ value: RepeatMode; label: string }> = [
  { value: 'single', label: 'One day' },
  { value: 'range', label: 'Date range' },
  { value: 'weekly', label: 'Every week' },
];

/** 0 = Sunday ... 6 = Saturday, shown Monday first. */
const WEEKDAYS: Array<{ value: number; label: string }> = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];

/** The most days one save can close, the most entries (days x laboratories), and the longest span it looks across. */
const MAX_DAYS = 120;
const MAX_ENTRIES = 240;
const MAX_SPAN_DAYS = 366;

/** "13:30" -> 810 minutes after midnight */
const toMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

/** "2026-12-25" -> a local Date at midnight (avoids the UTC shift of new Date("2026-12-25")). */
const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

const nextDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);

const daysBetween = (from: string, to: string) =>
  Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / 86_400_000);

interface ExpandParams {
  mode: RepeatMode;
  date: string;
  until: string;
  weekdays: number[];
  includeWeekends: boolean;
}

/** Turns the form choices into the list of calendar days (YYYY-MM-DD) to close. */
function expandDates({ mode, date, until, weekdays, includeWeekends }: ExpandParams): string[] {
  if (!date) return [];
  if (mode === 'single') return [date];
  if (!until || until < date) return [];

  const span = Math.min(daysBetween(date, until), MAX_SPAN_DAYS);
  const days: string[] = [];
  let cursor = parseKey(date);
  for (let i = 0; i <= span; i += 1) {
    const dow = cursor.getDay();
    const keep = mode === 'weekly' ? weekdays.includes(dow) : includeWeekends || (dow !== 0 && dow !== 6);
    if (keep) days.push(toDateKey(cursor));
    cursor = nextDay(cursor);
  }
  return days;
}

const fieldClass =
  'h-11 w-full rounded-xl border border-[#8895aa] bg-white px-3.5 text-sm text-slate-900 outline-none transition-[border-color,box-shadow] duration-150 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100';

const labelClass = 'text-xs font-medium text-slate-600 dark:text-slate-400';

const chipClass = (on: boolean) =>
  `h-11 rounded-xl px-3 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
    on
      ? 'bg-indigo-600 text-white'
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
  }`;

interface SwitchRowProps {
  id: string;
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const SwitchRow: React.FC<SwitchRowProps> = ({ id, label, checked, onChange }) => (
  <div className="flex min-h-11 items-center justify-between gap-3 rounded-xl bg-slate-100 px-3.5 dark:bg-slate-800">
    <span id={id} className="text-sm font-medium text-slate-800 dark:text-slate-200">
      {label}
    </span>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={id}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
        checked ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
      }`}
    >
      <span
        className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-150 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

interface Entry {
  lab: LabName;
  date: string;
}

export const BlockedTimes: React.FC<BlockedTimesProps> = ({
  blocks,
  reservations,
  onAdd,
  onRemove,
  defaultLab = 'Biology Laboratory',
  className = '',
}) => {
  const [selectedLabs, setSelectedLabs] = useState<LabName[]>([defaultLab]);
  const [mode, setMode] = useState<RepeatMode>('single');
  const [date, setDate] = useState('');
  const [until, setUntil] = useState('');
  const [weekdays, setWeekdays] = useState<number[]>([1]);
  const [includeWeekends, setIncludeWeekends] = useState(false);
  const [fullDay, setFullDay] = useState(false);
  const [start, setStart] = useState('08:00');
  const [end, setEnd] = useState('10:00');
  const [reason, setReason] = useState('');
  const [showReason, setShowReason] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const todayKey = toDateKey(new Date());
  const startMin = toMinutes(start);
  const endMin = toMinutes(end);
  const isRepeating = mode !== 'single';
  const allLabsSelected = selectedLabs.length === labs.length;
  const hasReason = reason.trim().length > 0;

  const dates = useMemo(
    () => expandDates({ mode, date, until, weekdays, includeWeekends }),
    [mode, date, until, weekdays, includeWeekends]
  );

  // Every (laboratory, day) pair the form would close, in laboratory order
  const entries = useMemo<Entry[]>(
    () => labs.filter((l) => selectedLabs.includes(l)).flatMap((l) => dates.map((d) => ({ lab: l, date: d }))),
    [selectedLabs, dates]
  );

  // Days that are already closed for each lab (same or wider time), so we don't save them twice.
  const alreadyClosed = useMemo(() => {
    const closed = new Set<string>();
    for (const b of blocks) {
      const covers = b.fullDay || (!fullDay && b.start <= startMin && b.end >= endMin);
      if (covers) closed.add(`${b.lab}|${b.date}`);
    }
    return closed;
  }, [blocks, fullDay, startMin, endMin]);

  const toSave = useMemo(() => entries.filter((e) => !alreadyClosed.has(`${e.lab}|${e.date}`)), [entries, alreadyClosed]);
  const skipped = entries.length - toSave.length;

  let problem: string | null = null;
  if (selectedLabs.length === 0) problem = 'Pick at least one laboratory.';
  else if (date && date < todayKey) problem = 'Pick today or a later date.';
  else if (isRepeating && date && until && until < date) problem = 'The last day must be on or after the first day.';
  else if (isRepeating && date && until && daysBetween(date, until) > MAX_SPAN_DAYS)
    problem = 'Pick a span of one year or less.';
  else if (mode === 'weekly' && weekdays.length === 0) problem = 'Pick at least one weekday.';
  else if (!fullDay && (!start || !end || endMin <= startMin)) problem = 'The end time must be after the start time.';
  else if (dates.length > MAX_DAYS)
    problem = `That is ${dates.length} days. Close up to ${MAX_DAYS} days at a time.`;
  else if (entries.length > MAX_ENTRIES)
    problem = `That is ${entries.length} entries (days times laboratories). Close up to ${MAX_ENTRIES} at a time.`;
  else if (isRepeating && date && until && dates.length === 0)
    problem = 'No matching days fall between those dates.';

  const canSave = toSave.length > 0 && !problem && !saving;

  // Bookings that already exist in the time being closed. They are NOT cancelled, so the admin should know.
  const conflicts = useMemo(() => {
    if (dates.length === 0 || selectedLabs.length === 0) return 0;
    const daySet = new Set(dates);
    return reservations.filter((r) => {
      if (!selectedLabs.includes(r.lab) || !daySet.has(r.date) || r.status === 'Rejected') return false;
      if (fullDay) return true;
      const range = parseTimeSlot(r.timeSlot);
      return range ? range.start < endMin && range.end > startMin : false;
    }).length;
  }, [reservations, selectedLabs, dates, fullDay, startMin, endMin]);

  const upcoming = useMemo(
    () =>
      blocks
        .filter((b) => b.date >= todayKey)
        .sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start || a.lab.localeCompare(b.lab)),
    [blocks, todayKey]
  );

  const toggleWeekday = (value: number) =>
    setWeekdays((current) => (current.includes(value) ? current.filter((d) => d !== value) : [...current, value]));

  const toggleLab = (lab: LabName) =>
    setSelectedLabs((current) => (current.includes(lab) ? current.filter((l) => l !== lab) : [...current, lab]));

  const toggleAllLabs = () => setSelectedLabs(allLabsSelected ? [] : [...labs]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;

    const total = toSave.length;
    setSaving(true);
    setProgress(0);
    setNotice(null);

    let saved = 0;
    for (const entry of toSave) {
      const ok = await onAdd({
        lab: entry.lab,
        date: entry.date,
        fullDay,
        start: fullDay ? 0 : startMin,
        end: fullDay ? 24 * 60 : endMin,
        reason: reason.trim() || undefined,
        // Only shared with students when there is a reason and the switch is on
        showReason: showReason && hasReason ? true : undefined,
      });
      if (!ok) break;
      saved += 1;
      setProgress(saved);
    }

    setSaving(false);

    if (saved === total) {
      setDate('');
      setUntil('');
      setReason('');
      setShowReason(false); // back to private for the next closure
      setNotice(`Closed ${saved} ${saved === 1 ? 'entry' : 'entries'}.`);
    } else {
      setNotice(
        `Saved ${saved} of ${total}. The rest did not save, so check the message at the top of the page and try again. Entries already saved are skipped on retry.`
      );
    }
  };

  const buttonLabel = () => {
    const n = toSave.length;
    if (saving) return `Saving ${progress} of ${n}…`;
    if (n <= 1) return fullDay ? 'Close for the whole day' : 'Close this time';
    return fullDay ? `Close ${n} full days` : `Close ${n} times`;
  };

  const summary = () => {
    if (toSave.length === 0) return 'All of these are already closed.';
    const labText = selectedLabs.length > 1 ? ` across ${selectedLabs.length} laboratories` : '';
    const dayText = `${dates.length} ${dates.length === 1 ? 'day' : 'days'}`;
    const entryText = `${toSave.length} ${toSave.length === 1 ? 'entry' : 'entries'}`;
    const skipText = skipped > 0 ? `, skipping ${skipped} already closed` : '';
    return `This will close ${dayText}${labText} (${entryText})${skipText}.`;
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
          {/* Laboratories (pick one or more) */}
          <div className="space-y-2">
            <span id="block-labs-label" className={labelClass}>
              Laboratories
            </span>
            <div role="group" aria-labelledby="block-labs-label" className="flex flex-wrap gap-2">
              {labs.map((l) => {
                const on = selectedLabs.includes(l);
                return (
                  <button
                    key={l}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      toggleLab(l);
                      setNotice(null);
                    }}
                    className={chipClass(on)}
                  >
                    {shortLab(l)}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={allLabsSelected}
                onClick={() => {
                  toggleAllLabs();
                  setNotice(null);
                }}
                className={chipClass(allLabsSelected)}
              >
                All labs
              </button>
            </div>
          </div>

          {/* How many days */}
          <div className="space-y-2">
            <span id="block-mode-label" className={labelClass}>
              Close
            </span>
            <div
              role="radiogroup"
              aria-labelledby="block-mode-label"
              className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            >
              {MODES.map((m) => {
                const selected = mode === m.value;
                return (
                  <button
                    key={m.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => {
                      setMode(m.value);
                      setNotice(null);
                    }}
                    className={`h-9 rounded-lg px-2 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      selected
                        ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={isRepeating ? 'grid grid-cols-2 gap-3' : ''}>
            <div className="space-y-2">
              <label htmlFor="block-date" className={labelClass}>
                {isRepeating ? 'From' : 'Date'}
              </label>
              <input
                id="block-date"
                type="date"
                min={todayKey}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setNotice(null);
                }}
                className={fieldClass}
              />
            </div>
            {isRepeating && (
              <div className="space-y-2">
                <label htmlFor="block-until" className={labelClass}>
                  Until
                </label>
                <input
                  id="block-until"
                  type="date"
                  min={date || todayKey}
                  value={until}
                  onChange={(e) => {
                    setUntil(e.target.value);
                    setNotice(null);
                  }}
                  className={fieldClass}
                />
              </div>
            )}
          </div>

          {mode === 'range' && (
            <SwitchRow
              id="block-weekends-label"
              label="Include Saturdays and Sundays"
              checked={includeWeekends}
              onChange={setIncludeWeekends}
            />
          )}

          {mode === 'weekly' && (
            <div className="space-y-2">
              <span id="block-weekdays-label" className={labelClass}>
                Repeat on
              </span>
              <div role="group" aria-labelledby="block-weekdays-label" className="flex flex-wrap gap-2">
                {WEEKDAYS.map((d) => {
                  const on = weekdays.includes(d.value);
                  return (
                    <button
                      key={d.value}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleWeekday(d.value)}
                      className={`${chipClass(on)} min-w-12`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Full day switch */}
          <SwitchRow id="block-fullday-label" label="Full day" checked={fullDay} onChange={setFullDay} />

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
              Reason <span className="font-normal">(optional)</span>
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
            {hasReason && (
              <>
                <SwitchRow
                  id="block-show-reason-label"
                  label="Show this reason to students"
                  checked={showReason}
                  onChange={setShowReason}
                />
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {showReason
                    ? 'Students will see this reason next to the closed day or time on the reservation form.'
                    : 'Only you see this reason. Students will just see the day or time as closed.'}
                </p>
              </>
            )}
          </div>

          {problem && (
            <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-400">
              {problem}
            </p>
          )}

          {!problem && dates.length > 0 && (isRepeating || selectedLabs.length > 1 || skipped > 0) && (
            <p className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-400">{summary()}</p>
          )}

          {!problem && conflicts > 0 && (
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {conflicts} existing {conflicts === 1 ? 'request is' : 'requests are'} already in this time. Closing it
              won’t cancel {conflicts === 1 ? 'it' : 'them'}, so reject {conflicts === 1 ? 'it' : 'them'} yourself if
              needed.
            </p>
          )}

          {notice && (
            <p role="status" className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={!canSave}
            className="h-11 w-full rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white outline-none transition-[background-color,transform,opacity] duration-150 ease-out focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 enabled:hover:bg-indigo-700 enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
          >
            {buttonLabel()}
          </button>
        </form>

        {/* Upcoming closures */}
        <div className="min-w-0">
          <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
            Upcoming <span className="font-normal tabular-nums text-slate-600 dark:text-slate-400">{upcoming.length}</span>
          </h3>

          {upcoming.length > 0 ? (
            <ul className="max-h-[32rem] divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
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
                      {b.reason && b.showReason ? ' (shown to students)' : ''}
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