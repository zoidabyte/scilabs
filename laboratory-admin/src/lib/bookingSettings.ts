import { useEffect, useState } from 'react';
import { onValue, ref, set, type Database } from 'firebase/database';

/**
 * Lab hours and booking rules, saved at /settings/lab. Students can read them (the student forms need them);
 * only admins can change them. If nothing is saved yet, the defaults below are used, so nothing breaks.
 */
export interface BookingSettings {
  /** Opening time, in minutes after midnight. */
  openMin: number;
  /** Closing time, in minutes after midnight. */
  closeMin: number;
  /** How many days ahead students can book (counting today). */
  daysAhead: number;
  /** Days the laboratories are open. 0 = Sunday ... 6 = Saturday. */
  openWeekdays: number[];
  /** The longest time a student can keep borrowed apparatus, in days. */
  maxLoanDays: number;
}

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  openMin: 7 * 60,
  closeMin: 18 * 60,
  daysAhead: 60,
  openWeekdays: [0, 1, 2, 3, 4, 5, 6],
  maxLoanDays: 30,
};

export const LIMITS = {
  daysAhead: { min: 7, max: 365 },
  maxLoanDays: { min: 1, max: 90 },
};

const clampInt = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;

/** Turns whatever is saved in the database into safe settings, falling back to the defaults for anything odd. */
export function normalizeBookingSettings(raw: unknown): BookingSettings {
  const d = DEFAULT_BOOKING_SETTINGS;
  if (!raw || typeof raw !== 'object') return d;
  const r = raw as Record<string, unknown>;

  let openMin = clampInt(r.openMin, 0, 24 * 60, d.openMin);
  let closeMin = clampInt(r.closeMin, 0, 24 * 60, d.closeMin);
  if (closeMin <= openMin) {
    openMin = d.openMin;
    closeMin = d.closeMin;
  }

  const days =
    typeof r.openDays === 'string'
      ? [...new Set(r.openDays.split('').map(Number))].filter((n) => Number.isInteger(n) && n >= 0 && n <= 6).sort()
      : [];

  return {
    openMin,
    closeMin,
    daysAhead: clampInt(r.daysAhead, LIMITS.daysAhead.min, LIMITS.daysAhead.max, d.daysAhead),
    openWeekdays: days.length > 0 ? days : d.openWeekdays,
    maxLoanDays: clampInt(r.maxLoanDays, LIMITS.maxLoanDays.min, LIMITS.maxLoanDays.max, d.maxLoanDays),
  };
}

/** A message for the admin if the settings can't be saved, or an empty string when they are fine. */
export function validateBookingSettings(s: BookingSettings): string {
  if (!Number.isFinite(s.openMin) || !Number.isFinite(s.closeMin)) return 'Enter both an opening and a closing time.';
  if (s.closeMin <= s.openMin) return 'The closing time must be after the opening time.';
  if (s.openWeekdays.length === 0) return 'Choose at least one day the laboratories are open.';
  if (!Number.isInteger(s.daysAhead) || s.daysAhead < LIMITS.daysAhead.min || s.daysAhead > LIMITS.daysAhead.max) {
    return `Booking window must be between ${LIMITS.daysAhead.min} and ${LIMITS.daysAhead.max} days.`;
  }
  if (!Number.isInteger(s.maxLoanDays) || s.maxLoanDays < LIMITS.maxLoanDays.min || s.maxLoanDays > LIMITS.maxLoanDays.max) {
    return `Loan length must be between ${LIMITS.maxLoanDays.min} and ${LIMITS.maxLoanDays.max} days.`;
  }
  return '';
}

/** Keeps the live settings from /settings/lab. Starts with the defaults, so screens never wait on it. */
export function useBookingSettings(db: Database) {
  const [settings, setSettings] = useState<BookingSettings>(DEFAULT_BOOKING_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      onValue(
        ref(db, 'settings/lab'),
        (snap) => {
          setSettings(normalizeBookingSettings(snap.val()));
          setError(null);
          setLoading(false);
        },
        (err) => {
          console.warn('Could not read the booking settings, using the defaults:', err);
          setError(err);
          setLoading(false);
        }
      ),
    [db]
  );

  return { settings, loading, error };
}

/** Admin only. */
export async function saveBookingSettings(db: Database, s: BookingSettings) {
  await set(ref(db, 'settings/lab'), {
    openMin: s.openMin,
    closeMin: s.closeMin,
    daysAhead: s.daysAhead,
    openDays: [...new Set(s.openWeekdays)].sort().join(''),
    maxLoanDays: s.maxLoanDays,
  });
}