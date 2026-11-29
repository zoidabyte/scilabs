import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { db } from '../lib/firebase.ts';
import { useRealtimeList } from '../lib/useRealtimeList';
import { describeItems, toHistoryRecord, toReservation } from '../student/logic';
import type { BorrowRequest, LabRequest, RequestStatus, StudentRequest } from '../student/types';
import type { EquipmentItem, HistoryRecord, Reservation, ReservationStatus } from '../types';
import { formatClock, toDateKey } from '../utils/schedule';

/** Borrow requests only have three words in Activity Logs. */
const historyStatus: Record<RequestStatus, HistoryRecord['status']> = {
  Pending: 'Pending',
  Approved: 'Ongoing',
  Rejected: 'Already Done',
};

/** A student's lab request, shaped like the admin's Reservation (with all the extra details). */
const toLabReservation = (request: LabRequest): Reservation => {
  const items = request.items ?? [];
  const base = toReservation({ ...request, items });
  return {
    ...base,
    status: request.status,
    createdAt: request.createdAt,
    researchCodename: request.researchCodename,
    additionalStudents: Array.isArray(request.additionalStudents) ? request.additionalStudents : undefined,
    items: items.map(({ name, qty }) => ({ name, qty })),
  };
};

/** A student's borrow request, shaped like an Activity Logs row. */
const toBorrowRecord = (request: BorrowRequest): HistoryRecord => ({
  ...toHistoryRecord({ ...request, items: request.items ?? [] }),
  status: historyStatus[request.status],
});

/**
 * A student's lab request, shaped like an Activity Logs row.
 * Approved lab requests are:
 *  - Scheduled    -> the session hasn't started yet (later today or another day)
 *  - Ongoing      -> we're inside the session's start/end time right now
 *  - Already Done -> the session has ended
 */
const toLabRecord = (request: LabRequest, todayKey: string, nowMinutes: number): HistoryRecord => {
  const created = new Date(request.createdAt);
  const items = request.items ?? [];

  const sessionOver =
    request.date < todayKey || (request.date === todayKey && request.end <= nowMinutes);
  const sessionStarted =
    request.date < todayKey || (request.date === todayKey && request.start <= nowMinutes);

  let status: HistoryRecord['status'] = historyStatus[request.status];
  if (request.status === 'Approved') {
    if (sessionOver) status = 'Already Done';
    else if (sessionStarted) status = 'Ongoing';
    else status = 'Scheduled';
  }

  const parts = [
    `${request.lab} · ${request.date} · ${formatClock(request.start)} - ${formatClock(request.end)}`,
    items.length > 0 ? `Apparatus: ${describeItems(items)}` : '',
  ].filter(Boolean);

  return {
    id: request.id,
    dateTime: `${toDateKey(created)} ${formatClock(created.getHours() * 60 + created.getMinutes())}`,
    studentName: request.student.name,
    studentInfo: `${request.student.grade} - ${request.student.section}`,
    requestedItems: parts.join(' · '),
    status,
  };
};

/**
 * Everything the admin screens need, kept live from the Realtime Database.
 * Lab Schedule comes from the student lab requests in /requests.
 * Activity Logs combines the older records in /history with every student request.
 */
export function useLabData() {
  // Stock counts are adjusted by +/- amounts (transactions), so two admins never overwrite each other.
  const equipment = useRealtimeList<EquipmentItem>('equipment', { counters: ['available'] });

  const [requests, setRequests] = useState<StudentRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<Error | null>(null);
  const [requestWriteError, setRequestWriteError] = useState<string | null>(null);

  // Older Activity Logs records. If this can't be read, Activity Logs still works with the requests.
  const [legacyHistory, setLegacyHistory] = useState<HistoryRecord[]>([]);

  // Ticks every minute so Scheduled -> Ongoing -> Already Done updates by itself while the page is open.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(
    () =>
      onValue(
        ref(db, 'requests'),
        (snap) => {
          const value = (snap.val() ?? {}) as Record<string, StudentRequest>;
          setRequests(Object.values(value).filter((r) => r && (r.kind === 'lab' || r.kind === 'borrow')));
          setRequestsError(null);
          setRequestsLoading(false);
        },
        (err) => {
          console.error('Could not read student requests:', err);
          setRequestsError(err);
          setRequestsLoading(false);
        }
      ),
    []
  );

  useEffect(
    () =>
      onValue(
        ref(db, 'history'),
        (snap) => {
          const value = snap.val() as Record<string, object> | null;
          setLegacyHistory(
            value ? Object.entries(value).map(([id, fields]) => ({ ...fields, id }) as HistoryRecord) : []
          );
        },
        (err) => {
          console.warn('Could not read /history (check the database rules):', err);
          setLegacyHistory([]);
        }
      ),
    []
  );

  const labRequests = useMemo(
    () => requests.filter((r): r is LabRequest => r.kind === 'lab'),
    [requests]
  );
  const borrowRequests = useMemo(
    () => requests.filter((r): r is BorrowRequest => r.kind === 'borrow'),
    [requests]
  );

  const reservations = useMemo(() => labRequests.map(toLabReservation), [labRequests]);

  const history = useMemo(() => {
    const todayKey = toDateKey(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return [
      ...legacyHistory,
      ...borrowRequests.map(toBorrowRecord),
      ...labRequests.map((r) => toLabRecord(r, todayKey, nowMinutes)),
    ];
  }, [legacyHistory, borrowRequests, labRequests, now]);

  /** Approve / reject a student request, and keep the "taken times" list in step. */
  const setRequestStatus = useCallback(
    async (id: string, status: ReservationStatus) => {
      const updates: Record<string, unknown> = { [`requests/${id}/status`]: status };
      const lab = labRequests.find((r) => r.id === id);
      if (lab) {
        updates[`busy/${lab.lab}/${lab.date}/${id}`] =
          status === 'Rejected' ? null : { start: lab.start, end: lab.end };
      }
      await update(ref(db), updates);
    },
    [labRequests]
  );

  // LabSchedule calls this like a normal state setter. Any status change is saved to /requests.
  const setReservations: Dispatch<SetStateAction<Reservation[]>> = useCallback(
    (action) => {
      const next = typeof action === 'function' ? action(reservations) : action;
      const before = new Map(reservations.map((r) => [r.id, r]));
      for (const res of next) {
        const prev = before.get(res.id);
        if (prev && prev.status !== res.status) {
          setRequestStatus(res.id, res.status).catch((err: unknown) => {
            console.error('Could not update request:', err);
            setRequestWriteError('Could not update that request. Check your connection and try again.');
          });
        }
      }
    },
    [reservations, setRequestStatus]
  );

  return {
    equipment: equipment.items,
    setEquipment: equipment.setItems,
    reservations,
    setReservations,
    history,
    loading: equipment.loading || requestsLoading,
    error: equipment.error ?? requestsError,
    writeError: equipment.writeError ?? requestWriteError,
    clearWriteError: () => {
      equipment.clearWriteError();
      setRequestWriteError(null);
    },
  };
}