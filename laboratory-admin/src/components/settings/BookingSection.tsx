import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { db } from '../../lib/firebase';
import { logAudit } from '../../lib/audit';
import {
  DEFAULT_BOOKING_SETTINGS,
  LIMITS,
  saveBookingSettings,
  useBookingSettings,
  validateBookingSettings,
  type BookingSettings,
} from '../../lib/bookingSettings';
import { isPermissionDenied } from '../../lib/errors';

const fieldClass =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const WEEKDAYS = [
  { day: 0, short: 'Sun', long: 'Sunday' },
  { day: 1, short: 'Mon', long: 'Monday' },
  { day: 2, short: 'Tue', long: 'Tuesday' },
  { day: 3, short: 'Wed', long: 'Wednesday' },
  { day: 4, short: 'Thu', long: 'Thursday' },
  { day: 5, short: 'Fri', long: 'Friday' },
  { day: 6, short: 'Sat', long: 'Saturday' },
];

/* One-tap choices, so the admin rarely needs to type anything */
const HOURS_PRESETS = [
  { label: '7 AM – 5 PM', open: 7 * 60, close: 17 * 60 },
  { label: '7 AM – 6 PM', open: 7 * 60, close: 18 * 60 },
  { label: '8 AM – 4 PM', open: 8 * 60, close: 16 * 60 },
  { label: '8 AM – 5 PM', open: 8 * 60, close: 17 * 60 },
];

const DAY_PRESETS = [
  { label: 'Mon – Fri', days: [1, 2, 3, 4, 5] },
  { label: 'Mon – Sat', days: [1, 2, 3, 4, 5, 6] },
  { label: 'Every day', days: [0, 1, 2, 3, 4, 5, 6] },
];

const WINDOW_PRESETS = [
  { label: '2 weeks', value: 14 },
  { label: '1 month', value: 30 },
  { label: '2 months', value: 60 },
  { label: '3 months', value: 90 },
  { label: '6 months', value: 180 },
];

const LOAN_PRESETS = [
  { label: '1 day', value: 1 },
  { label: '3 days', value: 3 },
  { label: '1 week', value: 7 },
  { label: '2 weeks', value: 14 },
  { label: '30 days', value: 30 },
];

const toTimeValue = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const fromTimeValue = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN;
};

const sameDays = (a: number[], b: number[]) => [...a].sort().join() === [...b].sort().join();

const sameSettings = (a: BookingSettings, b: BookingSettings) =>
  a.openMin === b.openMin &&
  a.closeMin === b.closeMin &&
  a.daysAhead === b.daysAhead &&
  a.maxLoanDays === b.maxLoanDays &&
  sameDays(a.openWeekdays, b.openWeekdays);

const chipClass = (on: boolean) =>
  `inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
    on
      ? 'bg-indigo-600 text-white'
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
  }`;

interface GroupProps {
  title: string;
  hint?: string;
  children: React.ReactNode;
}

const Group: React.FC<GroupProps> = ({ title, hint, children }) => (
  <div className="space-y-3 border-t border-slate-200 pt-5 first:border-t-0 first:pt-0 dark:border-slate-800">
    <div>
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
      {hint && <p className="text-xs text-slate-600 dark:text-slate-400">{hint}</p>}
    </div>
    {children}
  </div>
);

export const BookingSection: React.FC = () => {
  const { settings, loading, error } = useBookingSettings(db);
  const [draft, setDraft] = useState<BookingSettings>(DEFAULT_BOOKING_SETTINGS);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const filled = useRef(false);

  // Fill the form once, when the saved settings arrive (don't overwrite what the admin is doing)
  useEffect(() => {
    if (loading || filled.current) return;
    filled.current = true;
    setDraft(settings);
  }, [loading, settings]);

  const dirty = !sameSettings(draft, settings);

  const update = (patch: Partial<BookingSettings>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setSaved(false);
    setFormError('');
  };

  const toggleDay = (day: number) =>
    update({
      openWeekdays: draft.openWeekdays.includes(day)
        ? draft.openWeekdays.filter((d) => d !== day)
        : [...draft.openWeekdays, day].sort(),
    });

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const problem = validateBookingSettings(draft);
    if (problem) return setFormError(problem);

    setSaving(true);
    try {
      await saveBookingSettings(db, draft);
      void logAudit({
        action: 'settings.booking',
        summary: `Changed lab hours and booking rules: open ${toTimeValue(draft.openMin)}-${toTimeValue(draft.closeMin)}, ${draft.openWeekdays
          .map((d) => WEEKDAYS[d].short)
          .join(' ')}, up to ${draft.daysAhead} days ahead, loans up to ${draft.maxLoanDays} days`,
      });
      setSaved(true);
    } catch (err) {
      console.error('Could not save the booking settings:', err);
      setFormError(
        isPermissionDenied(err)
          ? 'Your account isn’t allowed to save settings. Publish the latest database rules and try again.'
          : 'Could not save. Check your connection and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-label="Lab hours and booking rules" className="surface-frame p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Lab hours and booking rules</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        What students can pick when they reserve a laboratory or borrow apparatus. Changes apply as soon as you save.
      </p>

      {error && (
        <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
          Could not load the saved settings, so the usual defaults are shown. Check your connection and reload the page.
        </p>
      )}

      <form onSubmit={handleSave} noValidate className="mt-5 space-y-5">
        <Group title="Opening hours" hint="The earliest and latest time a student can reserve.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Common opening hours">
            {HOURS_PRESETS.map((p) => {
              const on = draft.openMin === p.open && draft.closeMin === p.close;
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ openMin: p.open, closeMin: p.close })}
                  className={chipClass(on)}
                >
                  {on && <Check size={14} aria-hidden="true" />}
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="lab-open" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Opens at
              </label>
              <input
                id="lab-open"
                type="time"
                value={Number.isFinite(draft.openMin) ? toTimeValue(draft.openMin) : ''}
                onChange={(e) => update({ openMin: fromTimeValue(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="lab-close" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
                Closes at
              </label>
              <input
                id="lab-close"
                type="time"
                value={Number.isFinite(draft.closeMin) ? toTimeValue(draft.closeMin) : ''}
                onChange={(e) => update({ closeMin: fromTimeValue(e.target.value) })}
                className={fieldClass}
              />
            </div>
          </div>
        </Group>

        <Group title="Open days" hint="Days that aren’t selected are crossed out on the student calendar.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Common open days">
            {DAY_PRESETS.map((p) => {
              const on = sameDays(draft.openWeekdays, p.days);
              return (
                <button
                  key={p.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ openWeekdays: p.days })}
                  className={chipClass(on)}
                >
                  {on && <Check size={14} aria-hidden="true" />}
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Pick individual days">
            {WEEKDAYS.map(({ day, short, long }) => {
              const on = draft.openWeekdays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  aria-label={long}
                  onClick={() => toggleDay(day)}
                  className={`h-10 min-w-12 rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                    on
                      ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-300 dark:bg-indigo-500/20 dark:text-indigo-200 dark:ring-indigo-400/40'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700'
                  }`}
                >
                  {short}
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="How far ahead students can book">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Booking window">
            {WINDOW_PRESETS.map((p) => {
              const on = draft.daysAhead === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ daysAhead: p.value })}
                  className={chipClass(on)}
                >
                  {on && <Check size={14} aria-hidden="true" />}
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="lab-days-ahead" className="shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">
              Or a custom number of days
            </label>
            <input
              id="lab-days-ahead"
              type="number"
              inputMode="numeric"
              min={LIMITS.daysAhead.min}
              max={LIMITS.daysAhead.max}
              value={Number.isFinite(draft.daysAhead) ? draft.daysAhead : ''}
              onChange={(e) => update({ daysAhead: e.target.value === '' ? NaN : Number(e.target.value) })}
              className={`${fieldClass} w-24`}
            />
          </div>
        </Group>

        <Group title="Longest loan for apparatus" hint="How long a student can keep borrowed items.">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Longest loan">
            {LOAN_PRESETS.map((p) => {
              const on = draft.maxLoanDays === p.value;
              return (
                <button
                  key={p.value}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update({ maxLoanDays: p.value })}
                  className={chipClass(on)}
                >
                  {on && <Check size={14} aria-hidden="true" />}
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-3">
            <label htmlFor="lab-loan-days" className="shrink-0 text-xs font-medium text-slate-600 dark:text-slate-400">
              Or a custom number of days
            </label>
            <input
              id="lab-loan-days"
              type="number"
              inputMode="numeric"
              min={LIMITS.maxLoanDays.min}
              max={LIMITS.maxLoanDays.max}
              value={Number.isFinite(draft.maxLoanDays) ? draft.maxLoanDays : ''}
              onChange={(e) => update({ maxLoanDays: e.target.value === '' ? NaN : Number(e.target.value) })}
              className={`${fieldClass} w-24`}
            />
          </div>
        </Group>

        {formError && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            {formError}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-5 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving || !dirty}
            className="h-11 rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 active:scale-[0.96] disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <button
            type="button"
            disabled={saving || !dirty}
            onClick={() => {
              setDraft(settings);
              setFormError('');
              setSaved(false);
            }}
            className="h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Discard
          </button>
          <button
            type="button"
            onClick={() => update(DEFAULT_BOOKING_SETTINGS)}
            className="h-11 rounded-lg px-4 text-sm font-medium text-slate-600 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            Use defaults
          </button>
          {saved && !dirty && (
            <p role="status" className="inline-flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
              <Check size={16} aria-hidden="true" /> Saved
            </p>
          )}
        </div>
      </form>
    </section>
  );
};