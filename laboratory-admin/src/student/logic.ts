import type { HistoryRecord, LabName, Reservation } from '../types';
import { addDays, formatClock, toDateKey } from '../utils/schedule';
import type { BorrowRequest, LabRequest, RequestedItem } from './types';

/* ---------------------------------------------------------------------------
   Lab rules. Change these to match how your school runs the laboratories.
   --------------------------------------------------------------------------- */
/** 0 = Sunday ... 6 = Saturday. Monday to Friday by default. */
export const OPEN_WEEKDAYS = [1, 2, 3, 4, 5];
export const OPEN_START = 7 * 60; // 7:00 AM
export const OPEN_END = 17 * 60; // 5:00 PM
export const SLOT_STEP = 30; // start times every 30 minutes
export const DURATIONS = [60, 90, 120, 180]; // minutes a student can ask for
/** A session can't start sooner than this many minutes from now (today only). */
export const MIN_LEAD_MINUTES = 60;
/** How far ahead students can book. */
export const BOOKING_WINDOW_DAYS = 28;
/** Most different apparatus in one request (keeps the request readable for the teacher). */
export const MAX_BASKET_ITEMS = 10;

export const GRADES = ['Grade 7', 'Grade 8', 'Grade 9', 'Grade 10', 'Grade 11', 'Grade 12'];
export const LABS: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];

export const formatDuration = (minutes: number) => {
  if (minutes === 60) return '1 hour';
  return `${minutes / 60} hours`;
};

/* ---------------------------------------------------------------------------
   Availability
   --------------------------------------------------------------------------- */
export interface Interval {
  start: number;
  end: number;
}

/** free = can pick it, taken = overlaps another session, soon = already passed or too close to now */
export type SlotState = 'free' | 'taken' | 'soon';

export interface StartOption extends Interval {
  state: SlotState;
}

export const overlaps = (a: Interval, b: Interval) => a.start < b.end && b.start < a.end;

/** Open days (as YYYY-MM-DD) from `from` for the next `windowDays` calendar days. */
export function listOpenDays(from: Date, windowDays = BOOKING_WINDOW_DAYS): string[] {
  const days: string[] = [];
  for (let i = 0; i < windowDays; i += 1) {
    const day = addDays(from, i);
    if (OPEN_WEEKDAYS.includes(day.getDay())) days.push(toDateKey(day));
  }
  return days;
}

/** Every start time that still fits before closing, each marked free, taken or too soon. */
export function buildStartOptions(params: {
  busy: Interval[];
  durationMin: number;
  isToday: boolean;
  nowMinutes: number;
}): StartOption[] {
  const { busy, durationMin, isToday, nowMinutes } = params;
  const options: StartOption[] = [];
  for (let start = OPEN_START; start + durationMin <= OPEN_END; start += SLOT_STEP) {
    const end = start + durationMin;
    let state: SlotState = 'free';
    if (isToday && start < nowMinutes + MIN_LEAD_MINUTES) state = 'soon';
    else if (busy.some((b) => overlaps({ start, end }, b))) state = 'taken';
    options.push({ start, end, state });
  }
  return options;
}

/* ---------------------------------------------------------------------------
   Form checks
   --------------------------------------------------------------------------- */
export interface DetailsInput {
  name: string;
  grade: string;
  section: string;
  purpose: string;
}

export type DetailsErrors = Partial<Record<keyof DetailsInput, string>>;

export const DETAIL_FIELD_ORDER: Array<keyof DetailsInput> = ['name', 'grade', 'section', 'purpose'];

export function validateDetails(input: DetailsInput): DetailsErrors {
  const errors: DetailsErrors = {};
  if (input.name.trim().length < 2) errors.name = 'Enter your full name.';
  if (!input.grade) errors.grade = 'Choose your grade.';
  if (!input.section.trim()) errors.section = 'Enter your section, like Rizal or STEM A.';
  if (input.purpose.trim().length < 3) errors.purpose = 'Tell us briefly what this is for.';
  return errors;
}

export function validateNeededOn(date: string, todayKey: string): string | null {
  if (!date) return 'Pick the day you need it.';
  if (date < todayKey) return 'Pick today or a later day.';
  return null;
}

/* ---------------------------------------------------------------------------
   Ids and conversion to the admin app's own record types
   --------------------------------------------------------------------------- */
// No 0/O or 1/I, so a student can read the reference aloud without mix-ups.
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 characters, so no modulo bias from random bytes

/** Random, unique reference like REQ-K7M2-QX4P. Safe to use as a database key. */
export const newRequestId = () => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => ID_ALPHABET[b % ID_ALPHABET.length]);
  return `REQ-${chars.slice(0, 4).join('')}-${chars.slice(4).join('')}`;
};

export const describeItems = (items: RequestedItem[]) =>
  items.map((i) => `${i.name} (${i.qty} ${i.qty === 1 ? 'unit' : 'units'})`).join(', ');

// The database rules cap this field at 500 characters.
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** What the admin Lab Schedule expects, so a student's request can drop straight in later. */
export const toReservation = (req: LabRequest): Reservation => ({
  id: req.id,
  studentName: req.student.name,
  grade: req.student.grade,
  section: req.student.section,
  lab: req.lab,
  date: req.date,
  timeSlot: `${formatClock(req.start)} - ${formatClock(req.end)}`,
  purpose: req.purpose,
  requestedApparatus: req.items.length > 0 ? clip(describeItems(req.items), 500) : 'None',
  status: 'Pending',
});

/** What the admin Activity Logs expects for a borrow-only request. */
export const toHistoryRecord = (req: BorrowRequest): HistoryRecord => {
  const created = new Date(req.createdAt);
  return {
    id: req.id,
    dateTime: `${toDateKey(created)} ${formatClock(created.getHours() * 60 + created.getMinutes())}`,
    studentName: req.student.name,
    studentInfo: `${req.student.grade} - ${req.student.section}`,
    requestedItems: clip(describeItems(req.items), 500),
    status: 'Pending',
  };
};