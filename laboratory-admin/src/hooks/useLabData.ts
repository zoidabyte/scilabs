import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { db } from '../lib/firebase.ts';
import { useRealtimeList } from '../lib/useRealtimeList';
import { toHistoryRecord, toReservation } from '../student/logic';
import type { BorrowRequest, LabRequest, RequestStatus, StudentRequest } from '../student/types';
import type { EquipmentItem, HistoryRecord, Reservation, ReservationStatus } from '../types';

const isRequestId = (id: string) => id.startsWith('REQ-');

/** Borrow requests only have three words in Activity Logs. */
const historyStatus: Record<RequestStatus, HistoryRecord['status']> = {
  Pending: 'Pending',
  Approved: 'Ongoing',
  Rejected: 'Already Done',
};

/** A student's lab request, shaped like the admin's own Reservation. */
const toLabReservation = (request: LabRequest): Reservation => {
  const base = toReservation({ ...request, items: request.items ?? [] });
  const notes = [
    request.researchCodename ? `Research: ${request.researchCodename}` : '',
    request.additionalStudents && request.additionalStudents.length > 0
      ? `With: ${request.additionalStudents.map((s) => `${s.name} (${s.grade} - ${s.section})`).join(', ')}`
      : '',
  ].filter(Boolean);
  return { ...base, status: request.status, purpose: [base.purpose, ...notes].join(' · ') };
};

/** A student's borrow request, shaped like an Activity Logs row. */
const toBorrowRecord = (request: BorrowRequest): HistoryRecord => ({
  ...toHistoryRecord({ ...request, items: request.items ?? [] }),
  status: historyStatus[request.status],
});

/** Everything the admin screens need, kept live from the Realtime Database. */
export function useLabData() {
  // Stock counts are adjusted by +/- amounts (transactions), so two admins never overwrite each other.
  const equipment = useRealtimeList<EquipmentItem>('equipment', { counters: ['available'] });
  const reservations = useRealtimeList<Reservation>('reservations');
  const history = useRealtimeList<HistoryRecord>('history');

  // Requests sent from the student page (/student)
  const [requests, setRequests] = useState<StudentRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState<Error | null>(null);
  const [requestWriteError, setRequestWriteError] = useState<string | null>(null);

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

  const labRequests = useMemo(
    () => requests.filter((r): r is LabRequest => r.kind === 'lab'),
    [requests]
  );
  const borrowRequests = useMemo(
    () => requests.filter((r): r is BorrowRequest => r.kind === 'borrow'),
    [requests]
  );

  const mergedReservations = useMemo(
    () => [...reservations.items, ...labRequests.map(toLabReservation)],
    [reservations.items, labRequests]
  );
  const mergedHistory = useMemo(
    () => [...history.items, ...borrowRequests.map(toBorrowRecord)],
    [history.items, borrowRequests]
  );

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

  // LabSchedule calls this like a normal state setter. Student requests go to /requests,
  // everything else goes to /reservations exactly as before.
  const setReservations: Dispatch<SetStateAction<Reservation[]>> = useCallback(
    (action) => {
      const next = typeof action === 'function' ? action(mergedReservations) : action;
      const before = new Map(mergedReservations.map((r) => [r.id, r]));
      const nativeNext: Reservation[] = [];

      for (const res of next) {
        if (isRequestId(res.id)) {
          const prev = before.get(res.id);
          if (prev && prev.status !== res.status) {
            setRequestStatus(res.id, res.status).catch((err: unknown) => {
              console.error('Could not update request:', err);
              setRequestWriteError('Could not update that request. Check your connection and try again.');
            });
          }
        } else {
          nativeNext.push(res);
        }
      }

      const nativeChanged =
        nativeNext.length !== reservations.items.length ||
        nativeNext.some((res, i) => res !== reservations.items[i]);
      if (nativeChanged) reservations.setItems(nativeNext);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mergedReservations, reservations.items, reservations.setItems, setRequestStatus]
  );

  return {
    equipment: equipment.items,
    setEquipment: equipment.setItems,
    reservations: mergedReservations,
    setReservations,
    history: mergedHistory,
    loading: equipment.loading || reservations.loading || history.loading || requestsLoading,
    error: equipment.error ?? reservations.error ?? history.error ?? requestsError,
    writeError: equipment.writeError ?? reservations.writeError ?? history.writeError ?? requestWriteError,
    clearWriteError: () => {
      equipment.clearWriteError();
      reservations.clearWriteError();
      history.clearWriteError();
      setRequestWriteError(null);
    },
  };
}