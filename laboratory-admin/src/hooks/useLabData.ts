import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { onValue, push, ref, runTransaction, update } from 'firebase/database';
import { db } from '../lib/firebase.ts';
import { notifyDecision } from '../lib/notifyDecision';
import { logAudit } from '../lib/audit';
import { playSfx } from '../lib/sfx';
import { useRealtimeList } from '../lib/useRealtimeList';
import { describeItems, toHistoryRecord, toReservation } from '../student/logic';
import type {
  BorrowRequest,
  LabRequest,
  Replacement,
  RequestedItem,
  RequestStatus,
  StudentRequest,
} from '../student/types';
import type {
  EquipmentItem,
  HistoryRecord,
  LabBlock,
  ReplacementKind,
  Reservation,
  ReservationStatus,
} from '../types';
import { formatClock, toDateKey } from '../utils/schedule';

/** A "full day" closure is stored as 00:00 to 24:00, so it overlaps any time slot a student could pick. */
const FULL_DAY_END = 24 * 60;

const stampFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

/** Shown to the admin when approving would take more stock than is left. */
class StockError extends Error {}

/** Lab requests: Approved stays Ongoing here, then Activity Logs works out Scheduled / Ongoing / Already Done. */
const labHistoryStatus: Record<RequestStatus, HistoryRecord['status']> = {
  Pending: 'Pending',
  Approved: 'Ongoing',
  Rejected: 'Already Done',
};

/** The day borrowed apparatus is due back: the student's return date, or the needed date for older requests. */
const dueOf = (request: BorrowRequest): string =>
  request.returnBy && request.returnBy >= request.neededOn ? request.returnBy : request.neededOn;

/** "Damaged: 2 beakers (replacement pending)" */
const replacementNote = (replacement?: Replacement): string | undefined => {
  if (!replacement) return undefined;
  const state =
    replacement.status === 'Pending' ? 'replacement pending' : replacement.status === 'Replaced' ? 'replaced' : 'waived';
  return `${replacement.kind}: ${replacement.note} (${state})`;
};

const toReplacementInfo = (replacement?: Replacement): HistoryRecord['replacement'] =>
  replacement
    ? {
        kind: replacement.kind as ReplacementKind,
        status: replacement.status,
        note: replacement.note,
      }
    : undefined;

/** A student's lab request, shaped like the admin's Reservation (with all the extra details). */
const toLabReservation = (request: LabRequest): Reservation => {
  const items = request.items ?? [];
  const base = toReservation({ ...request, items });
  return {
    ...base,
    status: request.status,
    createdAt: request.createdAt,
    researchCodename: request.researchCodename,
    rejectReason: request.rejectReason,
    additionalStudents: Array.isArray(request.additionalStudents) ? request.additionalStudents : undefined,
    items: items.map(({ name, qty }) => ({ name, qty })),
  };
};

/**
 * A student's borrow request, shaped like an Activity Logs row.
 *  - Pending                          -> Pending
 *  - Rejected                         -> Already Done (with the reason as a note)
 *  - Approved and handed back         -> Already Done ("Returned ...")
 *  - Approved, lost or damaged        -> Already Done (the replacement is tracked in "To Replace")
 *  - Approved, needed in the future   -> Scheduled
 *  - Approved, in use, due back today or later -> Ongoing
 *  - Approved, return date passed and not returned -> Overdue
 */
const toBorrowRecord = (request: BorrowRequest, todayKey: string): HistoryRecord => {
  const returnedAt = request.returnedAt ? new Date(request.returnedAt) : null;
  const returned = returnedAt !== null && !Number.isNaN(returnedAt.getTime());
  const due = dueOf(request);

  let status: HistoryRecord['status'] = 'Pending';
  let note: string | undefined;

  if (request.status === 'Rejected') {
    status = 'Already Done';
    note = request.rejectReason ? `Rejected: ${request.rejectReason}` : 'Rejected';
  } else if (request.status === 'Approved') {
    if (returned && returnedAt) {
      status = 'Already Done';
      note = `Returned ${stampFmt.format(returnedAt)}`;
    } else if (request.replacement) {
      status = 'Already Done';
    } else if (due < todayKey) {
      status = 'Overdue';
      note = `Not returned yet. It was due back on ${due}.`;
    } else if (request.neededOn > todayKey) {
      status = 'Scheduled';
      note = `Needed on ${request.neededOn}, due back ${due}`;
    } else {
      status = 'Ongoing';
      note = due === todayKey ? 'Due back today' : `Due back ${due}`;
    }
  }

  const combined = [note, replacementNote(request.replacement)].filter(Boolean).join(' · ');

  return {
    ...toHistoryRecord({ ...request, items: request.items ?? [] }),
    status,
    source: 'borrow',
    requestStatus: request.status,
    returned,
    note: combined || undefined,
    replacement: toReplacementInfo(request.replacement),
  };
};

/** A student's lab request, shaped like an Activity Logs row. */
const toLabRecord = (request: LabRequest, todayKey: string, nowMinutes: number): HistoryRecord => {
  const created = new Date(request.createdAt);
  const items = request.items ?? [];

  const sessionOver =
    request.date < todayKey || (request.date === todayKey && request.end <= nowMinutes);
  const sessionStarted =
    request.date < todayKey || (request.date === todayKey && request.start <= nowMinutes);

  let status: HistoryRecord['status'] = labHistoryStatus[request.status];
  if (request.status === 'Approved') {
    if (sessionOver) status = 'Already Done';
    else if (sessionStarted) status = 'Ongoing';
    else status = 'Scheduled';
  }

  const parts = [
    `${request.lab} · ${request.date} · ${formatClock(request.start)} - ${formatClock(request.end)}`,
    items.length > 0 ? `Apparatus: ${describeItems(items)}` : '',
  ].filter(Boolean);

  const note = [
    request.status === 'Rejected' && request.rejectReason ? `Rejected: ${request.rejectReason}` : '',
    replacementNote(request.replacement) ?? '',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    id: request.id,
    dateTime: `${toDateKey(created)} ${formatClock(created.getHours() * 60 + created.getMinutes())}`,
    studentName: request.student.name,
    studentInfo: `${request.student.grade} - ${request.student.section}`,
    requestedItems: parts.join(' · '),
    status,
    source: 'lab',
    requestStatus: request.status,
    note: note || undefined,
    replacement: toReplacementInfo(request.replacement),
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

  // Dates and times the admin closed the labs. Each one is also mirrored into /busy so students can't book it.
  const [blocks, setBlocks] = useState<LabBlock[]>([]);

  useEffect(
    () =>
      onValue(
        ref(db, 'blocks'),
        (snap) => {
          const value = snap.val() as Record<string, Omit<LabBlock, 'id'>> | null;
          setBlocks(
            value
              ? Object.entries(value)
                  .filter(([, b]) => b && typeof b === 'object')
                  .map(([id, b]) => ({ ...b, id }) as LabBlock)
              : []
          );
        },
        (err) => {
          console.warn('Could not read /blocks (check the database rules):', err);
          setBlocks([]);
        }
      ),
    []
  );

  // Ticks every minute so Scheduled -> Ongoing -> Already Done (and Overdue) update by themselves.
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

  /** For the audit log: the name of the student a request belongs to. */
  const studentName = useCallback(
    (id: string) => requests.find((r) => r.id === id)?.student.name ?? 'a student',
    [requests]
  );

  const history = useMemo(() => {
    const todayKey = toDateKey(now);
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return [
      ...legacyHistory,
      ...borrowRequests.map((r) => toBorrowRecord(r, todayKey)),
      ...labRequests.map((r) => toLabRecord(r, todayKey, nowMinutes)),
    ];
  }, [legacyHistory, borrowRequests, labRequests, now]);

  /* ---------- Stock ---------- */

  /**
   * Take items out of stock (sign -1) or put them back (sign +1), one safe transaction per item.
   * If any item can't be changed (for example, not enough left), everything already changed is put back.
   */
  const changeStock = useCallback(
    async (items: RequestedItem[], sign: 1 | -1): Promise<{ undo: () => Promise<void> }> => {
      const applied: RequestedItem[] = [];

      const shift = async (item: RequestedItem, direction: 1 | -1, strict: boolean) => {
        const total = equipment.items.find((e) => e.id === item.id)?.total;
        return runTransaction(ref(db, `equipment/${item.id}/available`), (current: unknown) => {
          if (current === null) return 0; // first guess before the real value arrives; Firebase retries
          if (typeof current !== 'number') return undefined;
          const next = current + direction * item.qty;
          if (next < 0) return strict ? undefined : 0; // abort when there isn't enough
          return total !== undefined ? Math.min(next, total) : next;
        });
      };

      const undo = async () => {
        for (const item of applied) {
          try {
            await shift(item, (sign * -1) as 1 | -1, false);
          } catch (err) {
            console.error('Could not put stock back for', item.name, err);
          }
        }
      };

      for (const item of items) {
        let committed = false;
        try {
          committed = (await shift(item, sign, true)).committed;
        } catch (err) {
          console.error('Stock change failed for', item.name, err);
        }
        if (!committed) {
          await undo();
          throw new StockError(
            sign === -1
              ? `Not enough "${item.name}" in stock to approve this request.`
              : `Could not return "${item.name}" to stock. Try again.`
          );
        }
        applied.push(item);
      }

      return { undo };
    },
    [equipment.items]
  );

  /* ---------- Approve / reject ---------- */

  /**
   * Approve / reject a student request. Several requests can share the same lab and time; the admin decides each one.
   * Borrow requests also move stock: approving takes the items out, rejecting an approved one puts them back.
   * A rejection can carry a short reason that the student sees.
   * Once saved, the student is emailed (if they gave an email).
   */
  const setRequestStatus = useCallback(
    async (id: string, status: ReservationStatus, reason?: string) => {
      const lab = labRequests.find((r) => r.id === id);
      const borrow = borrowRequests.find((r) => r.id === id);
      if (borrow?.returnedAt) return; // already handed back, nothing left to change

      const trimmed = reason?.trim();
      const updates: Record<string, unknown> = {
        [`requests/${id}/status`]: status,
        [`requests/${id}/decidedAt`]: new Date().toISOString(),
        // null removes an old reason when the request is approved
        [`requests/${id}/rejectReason`]: status === 'Rejected' && trimmed ? trimmed.slice(0, 200) : null,
      };
      // Lab requests no longer block the time (several groups can share a lab), so clear any old "taken" entry
      if (lab) updates[`busy/${lab.lab}/${lab.date}/${id}`] = null;

      // Borrowed apparatus: stock moves only when the request starts or stops holding items
      let stock: { undo: () => Promise<void> } | null = null;
      if (borrow) {
        const holdingBefore = borrow.status === 'Approved';
        const holdingAfter = status === 'Approved';
        const items = borrow.items ?? [];
        if (!holdingBefore && holdingAfter) stock = await changeStock(items, -1);
        else if (holdingBefore && !holdingAfter) stock = await changeStock(items, 1);
      }

      try {
        await update(ref(db), updates);
      } catch (err) {
        if (stock) await stock.undo();
        throw err;
      }

      const target = borrow ?? lab;
      void logAudit({
        action:
          status === 'Approved' ? 'request.approved' : status === 'Rejected' ? 'request.rejected' : 'request.reopened',
        targetId: id,
        summary: `${status === 'Pending' ? 'Reopened' : status} ${borrow ? 'borrow request' : 'lab reservation'} ${id}${
          target ? ` from ${target.student.name}` : ''
        }${status === 'Rejected' && trimmed ? ` (reason: ${trimmed.slice(0, 120)})` : ''}`,
      });

      if (status === 'Approved') playSfx('success');
      else if (status === 'Rejected') playSfx('soft');

      // Saved: email the student. This never blocks or undoes the decision.
      if (status !== 'Pending') void notifyDecision(id);
    },
    [labRequests, borrowRequests, changeStock]
  );

  const reportFailure = useCallback((err: unknown, fallback: string) => {
    console.error(fallback, err);
    setRequestWriteError(err instanceof StockError ? err.message : fallback);
  }, []);

  // LabSchedule calls this like a normal state setter. Any status change (and reject reason) is saved to /requests.
  const setReservations: Dispatch<SetStateAction<Reservation[]>> = useCallback(
    (action) => {
      const next = typeof action === 'function' ? action(reservations) : action;
      const before = new Map(reservations.map((r) => [r.id, r]));
      for (const res of next) {
        const prev = before.get(res.id);
        if (prev && prev.status !== res.status) {
          setRequestStatus(res.id, res.status, res.rejectReason).catch((err: unknown) =>
            reportFailure(err, 'Could not update that request. Check your connection and try again.')
          );
        }
      }
    },
    [reservations, setRequestStatus, reportFailure]
  );

  /** Activity Logs: approve or reject a borrow request. */
  const updateBorrowStatus = useCallback(
    async (id: string, status: ReservationStatus, reason?: string) => {
      try {
        await setRequestStatus(id, status, reason);
      } catch (err) {
        reportFailure(err, 'Could not update that request. Check your connection and try again.');
      }
    },
    [setRequestStatus, reportFailure]
  );

  /** Activity Logs: the apparatus was handed back. Puts the items back into stock. */
  const markReturned = useCallback(
    async (id: string) => {
      const borrow = borrowRequests.find((r) => r.id === id);
      if (!borrow || borrow.status !== 'Approved' || borrow.returnedAt) return;
      try {
        const stock = await changeStock(borrow.items ?? [], 1);
        try {
          await update(ref(db), { [`requests/${id}/returnedAt`]: new Date().toISOString() });
        } catch (err) {
          await stock.undo();
          throw err;
        }
        void logAudit({
          action: 'request.returned',
          targetId: id,
          summary: `Marked ${id} as returned (${borrow.student.name})`,
        });
        playSfx('success');
      } catch (err) {
        reportFailure(err, 'Could not mark that as returned. Check your connection and try again.');
      }
    },
    [borrowRequests, changeStock, reportFailure]
  );

  /* ---------- Lost / damaged items ---------- */

  /**
   * Activity Logs: something was lost, broken or never returned. The student has to replace it,
   * and it stays under "To Replace" until it is marked replaced or waived.
   * Stock counts are not changed automatically: adjust the item under Apparatus if needed.
   */
  const recordReplacement = useCallback(
    async (id: string, kind: ReplacementKind, note: string) => {
      try {
        await update(ref(db), {
          [`requests/${id}/replacement`]: {
            kind,
            status: 'Pending',
            note: note.trim().slice(0, 300),
            reportedAt: new Date().toISOString(),
          },
        });
        void logAudit({
          action: 'replacement.reported',
          targetId: id,
          summary: `Reported ${kind.toLowerCase()} items for ${studentName(id)} (${id}): ${note.trim().slice(0, 150)}`,
        });
      } catch (err) {
        reportFailure(err, 'Could not save that. Check your connection and try again.');
      }
    },
    [reportFailure, studentName]
  );

  /** Activity Logs: the student replaced the item, or the admin waived the replacement. */
  const resolveReplacement = useCallback(
    async (id: string, status: 'Replaced' | 'Waived') => {
      try {
        await update(ref(db), {
          [`requests/${id}/replacement/status`]: status,
          [`requests/${id}/replacement/resolvedAt`]: new Date().toISOString(),
        });
        void logAudit({
          action: status === 'Replaced' ? 'replacement.replaced' : 'replacement.waived',
          targetId: id,
          summary: `${status === 'Replaced' ? 'Marked replaced' : 'Waived replacement'} for ${studentName(id)} (${id})`,
        });
      } catch (err) {
        reportFailure(err, 'Could not save that. Check your connection and try again.');
      }
    },
    [reportFailure, studentName]
  );

  /* ---------- Closed dates and times ---------- */

  /** Close a lab for a date (full day, or just a time range). Saved in one atomic update to /blocks and /busy. */
  const addBlock = useCallback(async (block: Omit<LabBlock, 'id' | 'createdAt'>): Promise<boolean> => {
    const id = push(ref(db, 'blocks')).key;
    if (!id) return false;

    const start = block.fullDay ? 0 : block.start;
    const end = block.fullDay ? FULL_DAY_END : block.end;
    const record: Record<string, unknown> = {
      lab: block.lab,
      date: block.date,
      fullDay: block.fullDay,
      start,
      end,
      createdAt: new Date().toISOString(),
    };
    // Firebase rejects `undefined`, so only add the reason when there is one
    const reason = block.reason?.trim();
    if (reason) record.reason = reason;

    // Students can read /busy, so the reason only goes there when the admin chose to show it
    const showReason = Boolean(block.showReason && reason);
    if (showReason) record.showReason = true;
    const busyEntry: Record<string, unknown> = { start, end };
    if (showReason && reason) busyEntry.reason = reason;

    try {
      await update(ref(db), {
        [`blocks/${id}`]: record,
        [`busy/${block.lab}/${block.date}/${id}`]: busyEntry,
      });
      void logAudit({
        action: 'block.added',
        targetId: id,
        summary: `Closed ${block.lab} on ${block.date} (${
          block.fullDay ? 'full day' : `${formatClock(start)} - ${formatClock(end)}`
        })${reason ? `, reason: ${reason.slice(0, 80)}` : ''}${showReason ? ', shown to students' : ''}`,
      });
      return true;
    } catch (err) {
      console.error('Could not save the closed time:', err);
      setRequestWriteError('Could not save that closed time. Check your connection and try again.');
      return false;
    }
  }, []);

  const removeBlock = useCallback(
    async (id: string) => {
      const block = blocks.find((b) => b.id === id);
      if (!block) return;
      try {
        await update(ref(db), {
          [`blocks/${id}`]: null,
          [`busy/${block.lab}/${block.date}/${id}`]: null,
        });
        void logAudit({
          action: 'block.removed',
          targetId: id,
          summary: `Reopened ${block.lab} on ${block.date} (${
            block.fullDay ? 'full day' : `${formatClock(block.start)} - ${formatClock(block.end)}`
          })`,
        });
      } catch (err) {
        console.error('Could not remove the closed time:', err);
        setRequestWriteError('Could not remove that closed time. Check your connection and try again.');
      }
    },
    [blocks]
  );

  return {
    blocks,
    addBlock,
    removeBlock,
    updateBorrowStatus,
    markReturned,
    recordReplacement,
    resolveReplacement,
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