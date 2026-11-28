import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft } from 'lucide-react';
import type { LabName } from '../types';
import { formatClock, fromDateKey, toDateKey } from '../utils/schedule';
import { SYNC_ENABLED } from './hooks';
import {
  DURATIONS,
  LABS,
  buildStartOptions,
  formatDuration,
  listOpenDays,
  newRequestId,
  validateDetails,
  type DetailsInput,
  type Interval,
} from './logic';
import type { LabRequest, RequestedItem, StudentProfile } from './types';
import {
  DetailsFields,
  RadioChip,
  TestModeNotice,
  btnPrimary,
  btnSecondary,
  card,
  focusFirstError,
} from './ui';

const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const monthShort = new Intl.DateTimeFormat('en-US', { month: 'short' });
const dayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const dayMedium = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

interface ReserveTabProps {
  getBusy: (lab: LabName, date: string) => Interval[];
  basketItems: RequestedItem[];
  profile: StudentProfile;
  onProfileChange: (patch: Partial<StudentProfile>) => void;
  onSubmit: (request: LabRequest, student: StudentProfile) => void;
  onViewRequests: () => void;
  onGoBorrow: () => void;
}

type Step = 'when' | 'details' | 'done';

export const ReserveTab: React.FC<ReserveTabProps> = ({
  getBusy,
  basketItems,
  profile,
  onProfileChange,
  onSubmit,
  onViewRequests,
  onGoBorrow,
}) => {
  const now = new Date();
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const openDays = useMemo(() => listOpenDays(new Date()), []);

  const [step, setStep] = useState<Step>('when');
  const [lab, setLab] = useState<LabName | null>(null);
  const [date, setDate] = useState(openDays[0] ?? todayKey);
  const [duration, setDuration] = useState(120);
  const [start, setStart] = useState<number | null>(null);
  const [purpose, setPurpose] = useState('');
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState<LabRequest | null>(null);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus();
  }, [step]);

  const busy = lab ? getBusy(lab, date) : [];
  const options = buildStartOptions({ busy, durationMin: duration, isToday: date === todayKey, nowMinutes });
  // A chosen start only counts while it is still free for this lab, day and length
  const chosen = options.find((o) => o.start === start && o.state === 'free') ?? null;

  const hasTaken = options.some((o) => o.state === 'taken');
  const hasSoon = options.some((o) => o.state === 'soon');
  const sortedBusy = [...busy].sort((a, b) => a.start - b.start);

  const details: DetailsInput = { ...profile, purpose };
  const errors = validateDetails(details);

  const handleDetailsChange = (patch: Partial<DetailsInput>) => {
    const { purpose: nextPurpose, ...rest } = patch;
    if (Object.keys(rest).length > 0) onProfileChange(rest);
    if (nextPurpose !== undefined) setPurpose(nextPurpose);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0) {
      focusFirstError('reserve', errors);
      return;
    }
    if (!lab || !chosen) {
      setStep('when');
      return;
    }
    const student: StudentProfile = {
      name: profile.name.trim(),
      grade: profile.grade,
      section: profile.section.trim(),
    };
    const request: LabRequest = {
      kind: 'lab',
      id: newRequestId(),
      createdAt: new Date().toISOString(),
      status: 'Pending',
      student,
      purpose: purpose.trim(),
      items: basketItems,
      lab,
      date,
      start: chosen.start,
      end: chosen.end,
    };
    onSubmit(request, student);
    setSubmitted(request);
    setStep('done');
  };

  const startAnother = () => {
    setSubmitted(null);
    setLab(null);
    setStart(null);
    setPurpose('');
    setAttempted(false);
    setStep('when');
  };

  /* ---------- Done ---------- */
  if (step === 'done' && submitted) {
    return (
      <div className="space-y-5">
        <div className="grid size-14 place-items-center rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
          <Check size={28} aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
            {SYNC_ENABLED ? 'Reservation sent' : 'Reservation saved'}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400">
            Reference <span className="font-mono text-slate-900 dark:text-slate-100">{submitted.id}</span>
          </p>
        </div>

        <section aria-label="Your reservation" className={`${card} space-y-2`}>
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">{submitted.lab}</p>
          <p className="text-base text-slate-900 tabular-nums dark:text-slate-100">
            {dayMedium.format(fromDateKey(submitted.date))} · {formatClock(submitted.start)} –{' '}
            {formatClock(submitted.end)}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{submitted.purpose}</p>
          {submitted.items.length > 0 && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Apparatus: {submitted.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
            </p>
          )}
        </section>

        {!SYNC_ENABLED && <TestModeNotice />}

        <div className="grid gap-3">
          <button type="button" onClick={onViewRequests} className={btnPrimary}>
            View my requests
          </button>
          <button type="button" onClick={startAnother} className={btnSecondary}>
            Make another reservation
          </button>
        </div>
      </div>
    );
  }

  /* ---------- Details ---------- */
  if (step === 'details' && lab && chosen) {
    return (
      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <button
          type="button"
          onClick={() => setStep('when')}
          className="-ml-2 inline-flex h-11 items-center gap-1 rounded-lg px-2 text-base font-medium text-indigo-700 outline-none hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
        >
          <ChevronLeft size={20} aria-hidden="true" />
          Change time
        </button>

        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
          Your details
        </h1>

        <section aria-label="Your session" className={`${card} space-y-1`}>
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">{lab}</p>
          <p className="text-base tabular-nums text-slate-900 dark:text-slate-100">
            {dayMedium.format(fromDateKey(date))} · {formatClock(chosen.start)} – {formatClock(chosen.end)}
          </p>
        </section>

        <section aria-label="Apparatus" className={`${card} space-y-3`}>
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">Apparatus</h2>
            <button
              type="button"
              onClick={onGoBorrow}
              className="h-11 rounded-lg px-3 text-base font-medium text-indigo-700 outline-none hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
            >
              {basketItems.length > 0 ? 'Change' : 'Add'}
            </button>
          </div>
          {basketItems.length > 0 ? (
            <ul className="space-y-1">
              {basketItems.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 text-base text-slate-900 dark:text-slate-100">
                  <span className="min-w-0">{i.name}</span>
                  <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-400">× {i.qty}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              None chosen. You can add apparatus from the Borrow tab, or skip this.
            </p>
          )}
        </section>

        <section aria-label="Your details" className={card}>
          <DetailsFields
            idPrefix="reserve"
            value={details}
            errors={errors}
            attempted={attempted}
            onChange={handleDetailsChange}
          />
        </section>

        <button type="submit" className={btnPrimary}>
          Send reservation
        </button>
      </form>
    );
  }

  /* ---------- When and where ---------- */
  const hint = !lab ? 'Choose a laboratory first.' : !chosen ? 'Pick a start time to continue.' : '';

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
          Reserve a laboratory
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-400">Choose where, when and for how long.</p>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Laboratory</legend>
        <div className="grid gap-2">
          {LABS.map((name) => (
            <RadioChip
              key={name}
              name="reserve-lab"
              value={name}
              checked={lab === name}
              onChange={() => setLab(name)}
              className="justify-start px-4 text-left"
            >
              {name}
            </RadioChip>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Day</legend>
        <div className="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-2">
          {openDays.map((key) => {
            const d = fromDateKey(key);
            return (
              <RadioChip
                key={key}
                name="reserve-date"
                value={key}
                checked={date === key}
                ariaLabel={dayLong.format(d)}
                onChange={() => setDate(key)}
                wrapperClassName="shrink-0 snap-start"
                className="min-w-[4.5rem] flex-col gap-0.5 py-2"
              >
                <span className="text-sm">{weekdayShort.format(d)}</span>
                <span className="text-xl font-semibold tabular-nums">{d.getDate()}</span>
                <span className="text-sm">{monthShort.format(d)}</span>
              </RadioChip>
            );
          })}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">How long</legend>
        <div className="grid grid-cols-2 gap-2">
          {DURATIONS.map((minutes) => (
            <RadioChip
              key={minutes}
              name="reserve-duration"
              value={String(minutes)}
              checked={duration === minutes}
              onChange={() => setDuration(minutes)}
            >
              {formatDuration(minutes)}
            </RadioChip>
          ))}
        </div>
      </fieldset>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Start time</legend>
        {lab ? (
          <div className="space-y-3">
            {sortedBusy.length > 0 && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Already booked: {sortedBusy.map((b) => `${formatClock(b.start)} – ${formatClock(b.end)}`).join(', ')}
              </p>
            )}
            <div className="grid grid-cols-3 gap-2">
              {options.map((o) => (
                <RadioChip
                  key={o.start}
                  name="reserve-start"
                  value={String(o.start)}
                  checked={chosen?.start === o.start}
                  disabled={o.state !== 'free'}
                  ariaLabel={`${formatClock(o.start)}${
                    o.state === 'taken' ? ', already booked' : o.state === 'soon' ? ', too soon' : ''
                  }`}
                  onChange={() => setStart(o.start)}
                  className={`text-base tabular-nums ${o.state === 'taken' ? 'line-through' : ''}`}
                >
                  {formatClock(o.start)}
                </RadioChip>
              ))}
            </div>
            {(hasTaken || hasSoon) && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {hasTaken && 'Crossed-out times overlap a booking. '}
                {hasSoon && 'Greyed-out times are too close to now.'}
              </p>
            )}
            {options.length === 0 && (
              <p className="text-sm text-slate-600 dark:text-slate-400">
                That length doesn’t fit in one day. Pick a shorter one.
              </p>
            )}
            {chosen && (
              <p aria-live="polite" className="text-base font-medium tabular-nums text-slate-900 dark:text-slate-100">
                {formatClock(chosen.start)} – {formatClock(chosen.end)}
              </p>
            )}
          </div>
        ) : (
          <p className="text-sm text-slate-600 dark:text-slate-400">Choose a laboratory to see the free times.</p>
        )}
      </fieldset>

      <div className="space-y-2">
        <button
          type="button"
          disabled={!chosen}
          aria-describedby={hint ? 'reserve-continue-hint' : undefined}
          onClick={() => setStep('details')}
          className={btnPrimary}
        >
          Continue
        </button>
        {hint && (
          <p id="reserve-continue-hint" className="text-center text-sm text-slate-600 dark:text-slate-400">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
};