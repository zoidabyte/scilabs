import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import type { LabName } from '../types';
import { formatClock, fromDateKey, toDateKey } from '../utils/schedule';
import { useBookingSettings, type BookingSettings } from '../lib/bookingSettings';
import { EmailField } from './EmailField';
import { db } from './firebase';
import { isValidEmail, loadEmail } from './notify';
import { SYNC_ENABLED, type BusyBlock } from './hooks';
import {
  LABS,
  newRequestId,
  validateDetails,
  type DetailsInput,
  type Interval,
} from './logic';
import { playSfx } from '../lib/sfx';
import { LAB_POLICY_CHECKBOX_ID, PolicyAgreement } from './PolicyAgreement';
import { policyAcceptance } from './policy';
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

const monthYear = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' });
const dayLong = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const dayMedium = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Suggested codes for the left box. Students can still type any other code. */
const RESEARCH_CODES = ['RIM', 'LS', 'SIE', 'MCS'];

/** A time block that covers the whole day: the admin closed the lab for that date. */
const isFullDay = (b: Interval) => b.start <= 0 && b.end >= 24 * 60;

/** Every open day from today onward, as set in Settings (YYYY-MM-DD keys). */
const buildDays = (from: Date, nowMinutes: number, s: BookingSettings): string[] => {
  const keys: string[] = [];
  for (let i = 0; i < s.daysAhead; i++) {
    if (i === 0 && nowMinutes >= s.closeMin) continue; // already closed today
    const day = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    if (!s.openWeekdays.includes(day.getDay())) continue; // the laboratories are closed on this weekday
    keys.push(toDateKey(day));
  }
  return keys;
};

type Period = 'AM' | 'PM';
interface TimeParts {
  h: string;
  m: string;
  p: Period;
}
const EMPTY_TIME: TimeParts = { h: '', m: '', p: 'AM' };

/** Minutes from midnight, or null when the hour is empty or out of range. A blank minute counts as :00. */
const partsToMinutes = (t: TimeParts): number | null => {
  if (t.h === '') return null;
  const h = Number(t.h);
  const min = t.m === '' ? 0 : Number(t.m);
  if (!Number.isInteger(h) || h < 1 || h > 12 || !Number.isInteger(min) || min > 59) return null;
  return ((h % 12) + (t.p === 'PM' ? 12 : 0)) * 60 + min;
};

const isInvalidParts = (t: TimeParts) =>
  (t.h === '' && t.m !== '') || (t.h !== '' && partsToMinutes(t) === null);

const inputClass =
  'h-12 w-full rounded-lg border bg-white px-3 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-slate-900 dark:text-slate-100';

const MAX_EXTRA = 5;

interface ExtraStudent {
  key: number;
  name: string;
  grade: string;
  section: string;
}

const extraInputClass =
  'h-12 w-full rounded-lg border bg-white px-3 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-slate-900 dark:text-slate-100';

interface TimeFieldsProps {
  id: string;
  label: string;
  value: TimeParts;
  invalid: boolean;
  describedBy?: string;
  onChange: (next: TimeParts) => void;
  onLeave: () => void;
}

const TimeFields: React.FC<TimeFieldsProps> = ({ id, label, value, invalid, describedBy, onChange, onLeave }) => {
  const border = invalid ? 'border-red-500' : 'border-slate-300 dark:border-slate-700';
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 2);
  return (
    <div
      role="group"
      aria-labelledby={`${id}-label`}
      onBlur={(e) => {
        // Only react once focus leaves the whole group (hour, minute and AM/PM)
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) onLeave();
      }}
    >
      <p id={`${id}-label`} className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
      </p>
      <div className="flex items-center gap-2">
        <input
          id={`${id}-hour`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="9"
          aria-label={`${label}, hour`}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          value={value.h}
          onChange={(e) => onChange({ ...value, h: digits(e.target.value) })}
          className={`${inputClass} w-16 text-center tabular-nums ${border}`}
        />
        <span aria-hidden="true" className="text-lg font-medium text-slate-500 dark:text-slate-400">
          :
        </span>
        <input
          id={`${id}-minute`}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="00"
          aria-label={`${label}, minutes`}
          aria-invalid={invalid ? true : undefined}
          aria-describedby={describedBy}
          value={value.m}
          onChange={(e) => onChange({ ...value, m: digits(e.target.value) })}
          className={`${inputClass} w-16 text-center tabular-nums ${border}`}
        />
        <select
          id={`${id}-period`}
          aria-label={`${label}, AM or PM`}
          value={value.p}
          onChange={(e) => onChange({ ...value, p: e.target.value as Period })}
          className={`${inputClass} w-24 ${border}`}
        >
          <option value="AM">AM</option>
          <option value="PM">PM</option>
        </select>
      </div>
    </div>
  );
};

const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth();

const navBtn =
  'grid size-11 place-items-center rounded-lg text-slate-700 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-30 disabled:hover:bg-transparent dark:text-slate-300 dark:hover:bg-slate-800';

interface ReserveTabProps {
  getBusy: (lab: LabName, date: string) => BusyBlock[];
  basketItems: RequestedItem[];
  profile: StudentProfile;
  onProfileChange: (patch: Partial<StudentProfile>) => void;
  onSubmit: (request: LabRequest, student: StudentProfile) => void;
  onViewRequests: () => void;
  onGoBorrow: () => void;
}

type Step = 'when' | 'details' | 'done';

/* ---------- Month calendar ---------- */
interface CalendarProps {
  openDays: string[];
  /** Days the laboratory is closed for the whole day. They are crossed out and can't be picked. */
  closed: Set<string>;
  value: string;
  onChange: (key: string) => void;
}

const MonthCalendar: React.FC<CalendarProps> = ({ openDays, closed, value, onChange }) => {
  const openSet = useMemo(() => new Set(openDays), [openDays]);
  const firstOpen = fromDateKey(openDays[0] ?? value);
  const lastOpen = fromDateKey(openDays[openDays.length - 1] ?? value);

  const [view, setView] = useState(() => monthStart(fromDateKey(value)));

  // If the chosen day moves to another month (for example, the next open day after a closure), follow it
  useEffect(() => {
    setView(monthStart(fromDateKey(value)));
  }, [value]);

  const canPrev = monthIndex(view) > monthIndex(firstOpen);
  const canNext = monthIndex(view) < monthIndex(lastOpen);

  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
  const leading = view.getDay();
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  const shift = (delta: number) => setView(new Date(view.getFullYear(), view.getMonth() + delta, 1));

  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => shift(-1)} disabled={!canPrev} aria-label="Previous month" className={navBtn}>
          <ChevronLeft size={20} aria-hidden="true" />
        </button>
        <p aria-live="polite" className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {monthYear.format(view)}
        </p>
        <button type="button" onClick={() => shift(1)} disabled={!canNext} aria-label="Next month" className={navBtn}>
          <ChevronRight size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-7 text-center">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1 text-sm font-medium text-slate-600 dark:text-slate-400">
            {w}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-y-1">
        {cells.map((day, i) => {
          if (day === null) return <span key={`blank-${i}`} />;
          const d = new Date(view.getFullYear(), view.getMonth(), day);
          const key = toDateKey(d);
          const isClosed = closed.has(key);
          const isOpen = openSet.has(key) && !isClosed;
          const selected = key === value;
          return (
            <button
              key={key}
              type="button"
              disabled={!isOpen}
              aria-pressed={selected}
              aria-label={`${dayLong.format(d)}${isClosed ? ', closed' : ''}`}
              onClick={() => onChange(key)}
              className={`mx-auto grid size-11 place-items-center rounded-full text-base tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                selected
                  ? 'bg-indigo-600 font-semibold text-white'
                  : isOpen
                    ? 'text-slate-900 hover:bg-indigo-50 dark:text-slate-100 dark:hover:bg-indigo-500/10'
                    : 'text-slate-400 line-through dark:text-slate-600'
              }`}
            >
              {day}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const ReserveTab: React.FC<ReserveTabProps> = ({
  getBusy,
  basketItems,
  profile,
  onProfileChange,
  onSubmit,
  onViewRequests,
  onGoBorrow,
}) => {
  const { settings } = useBookingSettings(db);
  const now = new Date();
  const todayKey = toDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const openDays = useMemo(() => {
    const t = new Date();
    return buildDays(t, t.getHours() * 60 + t.getMinutes(), settings);
  }, [settings]);

  const [step, setStep] = useState<Step>('when');
  const [lab, setLab] = useState<LabName | null>(null);
  const [date, setDate] = useState(openDays[0] ?? todayKey);
  const [startTime, setStartTime] = useState<TimeParts>(EMPTY_TIME);
  const [endTime, setEndTime] = useState<TimeParts>(EMPTY_TIME);
  const [timeTouched, setTimeTouched] = useState(false);
  const [codeTag, setCodeTag] = useState('');
  const [codename, setCodename] = useState('');
  const [extras, setExtras] = useState<ExtraStudent[]>([]);
  const extraKey = useRef(0);
  const [purpose, setPurpose] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState<LabRequest | null>(null);

  // Days the chosen laboratory is closed for the whole day (set by the admin)
  const closedDays = useMemo(() => {
    const set = new Set<string>();
    if (!lab) return set;
    for (const day of openDays) {
      if (getBusy(lab, day).some(isFullDay)) set.add(day);
    }
    return set;
  }, [lab, openDays, getBusy]);

  // Closed days where the admin chose to share the reason with students
  const closureNotes = useMemo(() => {
    const notes: Array<{ day: string; reason: string }> = [];
    if (!lab) return notes;
    for (const day of openDays) {
      const block = getBusy(lab, day).find((b) => isFullDay(b) && b.reason);
      if (block?.reason) notes.push({ day, reason: block.reason });
    }
    return notes;
  }, [lab, openDays, getBusy]);

  // If the picked day is closed for this laboratory, move to the next open day
  useEffect(() => {
    if (!closedDays.has(date)) return;
    const next = openDays.find((d) => !closedDays.has(d));
    if (next) setDate(next);
  }, [closedDays, date, openDays]);

  // If the hours or open days change while the page is open, move off a day that is no longer bookable
  useEffect(() => {
    if (openDays.length > 0 && !openDays.includes(date)) setDate(openDays[0]);
  }, [openDays, date]);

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
  const startMin = partsToMinutes(startTime);
  const endMin = partsToMinutes(endTime);
  const startInvalid = isInvalidParts(startTime);
  const endInvalid = isInvalidParts(endTime);

  let timeError = '';
  if (startMin !== null && endMin !== null) {
    if (startMin < settings.openMin || endMin > settings.closeMin) {
      timeError = `Times must be between ${formatClock(settings.openMin)} and ${formatClock(settings.closeMin)}.`;
    } else if (endMin <= startMin) {
      timeError = 'End time must be after the start time.';
    } else if (date === todayKey && startMin <= nowMinutes) {
      timeError = 'That start time has already passed.';
    } else if (busy.some((b) => startMin < b.end && endMin > b.start)) {
      timeError = 'The laboratory is closed during this time. Please check the times above.';
    }
  }
  const chosen = startMin !== null && endMin !== null && !timeError ? { start: startMin, end: endMin } : null;

  // When the student leaves a time group, show any problem and tidy the minutes (9:5 becomes 9:05)
  const leaveTime = (t: TimeParts, set: (v: TimeParts) => void) => {
    setTimeTouched(true);
    if (t.h !== '' && t.m.length < 2) set({ ...t, m: t.m.padStart(2, '0') });
  };

  const message = !timeTouched
    ? ''
    : startInvalid
      ? 'Enter a valid start time: hour 1 to 12, minutes 00 to 59.'
      : endInvalid
        ? 'Enter a valid end time: hour 1 to 12, minutes 00 to 59.'
        : timeError;

  // Whole-day closures are shown on the calendar, so the list only has the timed ones
  const shownBusy = [...busy].filter((b) => !isFullDay(b)).sort((a, b) => a.start - b.start);
  const closedAllDay = busy.some(isFullDay);

  const details: DetailsInput = { ...profile, purpose };
  const errors = validateDetails(details);

  const handleDetailsChange = (patch: Partial<DetailsInput>) => {
    const { purpose: nextPurpose, ...rest } = patch;
    if (Object.keys(rest).length > 0) onProfileChange(rest);
    if (nextPurpose !== undefined) setPurpose(nextPurpose);
  };

  const addExtra = () => {
    const key = ++extraKey.current;
    setExtras((list) => [...list, { key, name: '', grade: '', section: '' }]);
  };
  const updateExtra = (key: number, patch: Partial<ExtraStudent>) =>
    setExtras((list) => list.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const removeExtra = (key: number) => setExtras((list) => list.filter((x) => x.key !== key));
  const extraMissing = (x: ExtraStudent) => (!x.name.trim() ? 'name' : !x.grade.trim() ? 'grade' : !x.section.trim() ? 'section' : null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setAttempted(true);
    if (Object.keys(errors).length > 0) {
      focusFirstError('reserve', errors);
      playSfx('error');
      return;
    }
    const firstBad = extras.find((x) => extraMissing(x));
    if (firstBad) {
      document.getElementById(`reserve-extra-${firstBad.key}-${extraMissing(firstBad)}`)?.focus();
      playSfx('error');
      return;
    }
    if (!isValidEmail(loadEmail())) {
      document.getElementById('reserve-email')?.focus();
      playSfx('error');
      return;
    }
    if (!agreed) {
      document.getElementById(LAB_POLICY_CHECKBOX_ID)?.focus();
      playSfx('error');
      return;
    }
    if (!lab || !chosen) {
      setStep('when');
      playSfx('error');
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
      researchCodename:
        [codeTag.trim().toUpperCase(), codename.trim()].filter(Boolean).join(' | ') || undefined,
      additionalStudents:
        extras.length > 0
          ? extras.map((x) => ({ name: x.name.trim(), grade: x.grade.trim(), section: x.section.trim() }))
          : undefined,
      items: basketItems,
      lab,
      date,
      start: chosen.start,
      end: chosen.end,
      policyAccepted: policyAcceptance('lab'),
    };
    onSubmit(request, student);
    playSfx('success');
    setSubmitted(request);
    setStep('done');
  };

  const startAnother = () => {
    setSubmitted(null);
    setLab(null);
    setStartTime(EMPTY_TIME);
    setEndTime(EMPTY_TIME);
    setTimeTouched(false);
    setCodeTag('');
    setCodename('');
    setExtras([]);
    setPurpose('');
    setAgreed(false);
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
          {submitted.researchCodename && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Research: {submitted.researchCodename}
            </p>
          )}
          {submitted.additionalStudents && submitted.additionalStudents.length > 0 && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              With: {submitted.additionalStudents.map((x) => `${x.name} (${x.grade} – ${x.section})`).join(', ')}
            </p>
          )}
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

        <section aria-label="Research" className={`${card} space-y-2`}>
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">
            Research <span className="font-normal text-slate-600 dark:text-slate-400">(if applicable)</span>
          </p>
          <div className="flex items-end gap-3">
            <div className="w-28 shrink-0 space-y-1">
              <label htmlFor="reserve-code" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Code
              </label>
              <input
                id="reserve-code"
                type="text"
                list="reserve-code-list"
                value={codeTag}
                onChange={(e) => setCodeTag(e.target.value)}
                maxLength={10}
                autoComplete="off"
                autoCapitalize="characters"
                placeholder="RIM"
                className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base uppercase text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <datalist id="reserve-code-list">
                {RESEARCH_CODES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <span aria-hidden="true" className="flex h-12 items-center text-xl text-slate-400 dark:text-slate-600">
              |
            </span>
            <div className="min-w-0 flex-1 space-y-1">
              <label htmlFor="reserve-codename" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Codename
              </label>
              <input
                id="reserve-codename"
                type="text"
                value={codename}
                onChange={(e) => setCodename(e.target.value)}
                maxLength={60}
                autoComplete="off"
                placeholder="e.g. S.O.L.I.D."
                className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Pick or type a code, then add the codename. Leave both blank if this isn’t for research.
          </p>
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

        <section aria-label="Email updates" className={card}>
          <EmailField idPrefix="reserve" showError={attempted} />
        </section>

        <section aria-label="Additional students" className={`${card} space-y-4`}>
          <div className="space-y-1">
            <h2 className="text-base font-medium text-slate-900 dark:text-slate-100">Other students</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Add classmates who will be using the laboratory with you.
            </p>
          </div>

          {extras.map((x, index) => {
            const missing = (v: string) => attempted && !v.trim();
            const border = (bad: boolean) => (bad ? 'border-red-500' : 'border-slate-300 dark:border-slate-700');
            return (
              <div key={x.key} className="space-y-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-base font-medium text-slate-900 dark:text-slate-100">Student {index + 2}</p>
                  <button
                    type="button"
                    onClick={() => removeExtra(x.key)}
                    aria-label={`Remove student ${index + 2}`}
                    className="grid size-11 place-items-center rounded-lg text-slate-600 outline-none hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    <X size={20} aria-hidden="true" />
                  </button>
                </div>

                <div className="space-y-1">
                  <label htmlFor={`reserve-extra-${x.key}-name`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Full name
                  </label>
                  <input
                    id={`reserve-extra-${x.key}-name`}
                    type="text"
                    autoComplete="off"
                    value={x.name}
                    aria-invalid={missing(x.name) ? true : undefined}
                    onChange={(e) => updateExtra(x.key, { name: e.target.value })}
                    className={`${extraInputClass} ${border(missing(x.name))}`}
                  />
                  {missing(x.name) && <p className="text-sm text-red-700 dark:text-red-400">Enter the full name.</p>}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor={`reserve-extra-${x.key}-grade`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Grade
                    </label>
                    <input
                      id={`reserve-extra-${x.key}-grade`}
                      type="text"
                      autoComplete="off"
                      value={x.grade}
                      aria-invalid={missing(x.grade) ? true : undefined}
                      onChange={(e) => updateExtra(x.key, { grade: e.target.value })}
                      className={`${extraInputClass} ${border(missing(x.grade))}`}
                    />
                    {missing(x.grade) && <p className="text-sm text-red-700 dark:text-red-400">Enter the grade.</p>}
                  </div>
                  <div className="space-y-1">
                    <label htmlFor={`reserve-extra-${x.key}-section`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                      Section
                    </label>
                    <input
                      id={`reserve-extra-${x.key}-section`}
                      type="text"
                      autoComplete="off"
                      value={x.section}
                      aria-invalid={missing(x.section) ? true : undefined}
                      onChange={(e) => updateExtra(x.key, { section: e.target.value })}
                      className={`${extraInputClass} ${border(missing(x.section))}`}
                    />
                    {missing(x.section) && <p className="text-sm text-red-700 dark:text-red-400">Enter the section.</p>}
                  </div>
                </div>
              </div>
            );
          })}

          {extras.length < MAX_EXTRA && (
            <button
              type="button"
              onClick={addExtra}
              className="-ml-2 inline-flex h-11 items-center gap-2 rounded-lg px-2 text-base font-medium text-indigo-700 outline-none hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
            >
              <Plus size={20} aria-hidden="true" />
              Add another student
            </button>
          )}
        </section>

        <PolicyAgreement kind="lab" checked={agreed} onChange={setAgreed} error={attempted && !agreed} />

        <button type="submit" className={btnPrimary}>
          Send reservation
        </button>
      </form>
    );
  }

  /* ---------- When and where ---------- */
  const hint = !lab ? 'Choose a laboratory first.' : !chosen ? 'Enter a start and end time to continue.' : '';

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

      <div className="min-w-0">
        <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Day</p>
        <MonthCalendar
          openDays={openDays}
          closed={closedDays}
          value={date}
          onChange={setDate}
        />
        {lab && closedDays.size > 0 && (
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Crossed-out days are closed for {lab}.
          </p>
        )}
        {lab && closureNotes.length > 0 && (
          <ul className="mt-1 space-y-1 text-sm text-slate-600 dark:text-slate-400">
            {closureNotes.slice(0, 5).map(({ day, reason }) => (
              <li key={day}>
                {dayMedium.format(fromDateKey(day))}: {reason}
              </li>
            ))}
            {closureNotes.length > 5 && <li>…and {closureNotes.length - 5} more closed days</li>}
          </ul>
        )}
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Time</legend>
        <div className="space-y-4">
          {lab && closedAllDay && (
            <p role="status" className="text-sm font-medium text-red-700 dark:text-red-400">
              {lab} is closed on this day. Please pick another day.
            </p>
          )}
          {lab && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Other students can request the same time. The admin approves each request.
            </p>
          )}
          {lab && shownBusy.length > 0 && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Closed during:{' '}
              {shownBusy
                .map((b) => `${formatClock(b.start)} – ${formatClock(b.end)}${b.reason ? ` (${b.reason})` : ''}`)
                .join(', ')}
            </p>
          )}
          <TimeFields
            id="reserve-start"
            label="Start time"
            value={startTime}
            invalid={Boolean(message) && (startInvalid || Boolean(timeError))}
            describedBy={message ? 'reserve-time-message' : undefined}
            onChange={setStartTime}
            onLeave={() => leaveTime(startTime, setStartTime)}
          />
          <TimeFields
            id="reserve-end"
            label="End time"
            value={endTime}
            invalid={Boolean(message) && (endInvalid || Boolean(timeError))}
            describedBy={message ? 'reserve-time-message' : undefined}
            onChange={setEndTime}
            onLeave={() => leaveTime(endTime, setEndTime)}
          />
          {message && (
            <p id="reserve-time-message" role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
              {message}
            </p>
          )}
        </div>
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