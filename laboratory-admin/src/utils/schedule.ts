/* Date and time helpers for the lab schedule. Everything uses the device's local time. */

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** Local date -> "YYYY-MM-DD" (never goes through UTC, so no off-by-one near midnight). */
export const toDateKey = (d: Date) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;

/** "YYYY-MM-DD" -> local Date at midnight. */
export const fromDateKey = (key: string): Date => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

export const isSameMonth = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();

/** 6 weeks x 7 days, Sunday first. Always 42 cells so the calendar never changes height. */
export const buildMonthGrid = (month: Date): Date[] => {
  const first = startOfMonth(month);
  const gridStart = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));
};

export interface TimeRange {
  start: number; // minutes from midnight
  end: number;
}

const TIME_SLOT = /(\d{1,2}):(\d{2})\s*(AM|PM)\s*[-–—]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i;

const toMinutes = (hours: string, minutes: string, meridiem: string) => {
  let h = Number(hours) % 12;
  if (meridiem.toUpperCase() === 'PM') h += 12;
  return h * 60 + Number(minutes);
};

/** "10:30 AM - 12:00 PM" -> { start: 630, end: 720 }. Returns null if it can't be read. */
export const parseTimeSlot = (slot: string): TimeRange | null => {
  const m = slot.match(TIME_SLOT);
  if (!m) return null;
  const start = toMinutes(m[1], m[2], m[3]);
  const end = toMinutes(m[4], m[5], m[6]);
  return end > start ? { start, end } : null;
};

const to12h = (hour24: number) => (hour24 % 12 === 0 ? 12 : hour24 % 12);

/** 630 -> "10:30 AM" */
export const formatClock = (minutes: number) => {
  const h24 = Math.floor(minutes / 60) % 24;
  return `${to12h(h24)}:${pad2(minutes % 60)} ${h24 >= 12 ? 'PM' : 'AM'}`;
};

/** 630 -> "10:30a", 480 -> "8a" (for tight calendar chips) */
export const formatClockCompact = (minutes: number) => {
  const h24 = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${to12h(h24)}${m ? `:${pad2(m)}` : ''}${h24 >= 12 ? 'p' : 'a'}`;
};

/** 13 -> "1 PM" */
export const formatHour = (hour24: number) => `${to12h(hour24 % 24)} ${hour24 % 24 >= 12 ? 'PM' : 'AM'}`;

const dayShortFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export const formatDayShort = (key: string) => dayShortFmt.format(fromDateKey(key));

/** Today / Tomorrow / Yesterday, otherwise "Thu, Nov 26" */
export const relativeDayLabel = (key: string, todayKey: string) => {
  const diff = Math.round((fromDateKey(key).getTime() - fromDateKey(todayKey).getTime()) / 86_400_000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDayShort(key);
};

export type Placed<T extends TimeRange> = T & { lane: number; lanes: number };

/**
 * Side-by-side layout for overlapping sessions: every session gets a lane, and
 * `lanes` is how many lanes its overlapping group needs (so widths split evenly).
 */
export function layoutOverlaps<T extends TimeRange>(entries: T[]): Placed<T>[] {
  const sorted = [...entries].sort((a, b) => a.start - b.start || a.end - b.end);
  const out: Placed<T>[] = [];
  let cluster: Placed<T>[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;

  const flush = () => {
    for (const p of cluster) p.lanes = laneEnds.length;
    out.push(...cluster);
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };

  for (const entry of sorted) {
    if (cluster.length > 0 && entry.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= entry.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(entry.end);
    } else {
      laneEnds[lane] = entry.end;
    }
    cluster.push({ ...entry, lane, lanes: 1 });
    clusterEnd = Math.max(clusterEnd, entry.end);
  }
  flush();
  return out;
}