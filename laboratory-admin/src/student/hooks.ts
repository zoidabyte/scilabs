import { useCallback, useEffect, useMemo, useState } from 'react';
import { onValue, ref, update } from 'firebase/database';
import { initialEquipment } from '../data/mockData';
import type { EquipmentItem, LabName } from '../types';
import { db } from './firebase';
import { MAX_BASKET_ITEMS, type Interval } from './logic';
import { notifySubmitted } from './notify';
import { loadRequests, saveRequests } from './storage';
import type { StudentRequest } from './types';

/** Requests now go to Firebase, so the "test mode" notices are hidden. */
export const SYNC_ENABLED = true;

/**
 * A time the admin closed. `reason` is only there when the admin chose to show it to students.
 */
export type BusyBlock = Interval & { reason?: string };

/**
 * busy/{lab}/{date}/{id} = { start, end, reason? }. Only the times the admin closed (the id is the closure's id).
 * No names, so students can read it safely. Lab requests do NOT go in here: several groups can share a lab.
 */
type BusyTree = Record<string, Record<string, Record<string, BusyBlock>>>;

/** Copies what can change after sending (answers, return time, and the student's own edits) from the database. */
function applyLive(current: StudentRequest, live: Record<string, unknown>): StudentRequest {
  const keys =
    current.kind === 'borrow'
      ? ['status', 'rejectReason', 'returnedAt', 'purpose', 'neededOn']
      : ['status', 'rejectReason', 'purpose', 'date', 'start', 'end'];
  const next = { ...current } as Record<string, unknown>;
  let changed = false;
  for (const key of keys) {
    if (live[key] !== undefined) {
      if (live[key] !== next[key]) {
        next[key] = live[key];
        changed = true;
      }
    } else if ((key === 'rejectReason' || key === 'returnedAt') && next[key] !== undefined) {
      delete next[key];
      changed = true;
    }
  }
  return changed ? (next as unknown as StudentRequest) : current;
}

/**
 * Everything the student screens read and write lives here:
 *   - `equipment`  -> /equipment (falls back to the mock list while that node is empty)
 *   - `getBusy`    -> /busy (times the admin closed, never names; a reason only if the admin chose to show it)
 *   - `submit`     -> writes /requests/{id}
 *   - `requests`   -> this phone's own requests, with live status from /requests/{id}/status
 *   - `loading`    -> true until the first answer from /equipment and /busy has arrived
 */
export function useStudentData() {
  const [requests, setRequests] = useState<StudentRequest[]>(loadRequests);
  const [equipment, setEquipment] = useState<EquipmentItem[]>(initialEquipment);
  const [busyTree, setBusyTree] = useState<BusyTree>({});

  // Each flips to true once the database has answered (or failed), so the skeleton never hangs forever
  const [equipmentReady, setEquipmentReady] = useState(false);
  const [busyReady, setBusyReady] = useState(false);

  // Keep a copy on this phone so the list shows instantly and works offline
  useEffect(() => {
    saveRequests(requests);
  }, [requests]);

  // Inventory: the database key is the item id
  useEffect(
    () =>
      onValue(
        ref(db, 'equipment'),
        (snap) => {
          const value = snap.val() as Record<string, Omit<EquipmentItem, 'id'>> | null;
          const list = value
            ? Object.entries(value)
                .filter(([, item]) => item && typeof item === 'object')
                .map(([id, item]) => ({ ...item, id }) as EquipmentItem)
            : [];
          setEquipment(list.length > 0 ? list : initialEquipment);
          setEquipmentReady(true);
        },
        (error) => {
          console.error('Could not read equipment:', error);
          setEquipmentReady(true);
        }
      ),
    []
  );

  // Taken lab times
  useEffect(
    () =>
      onValue(
        ref(db, 'busy'),
        (snap) => {
          setBusyTree((snap.val() ?? {}) as BusyTree);
          setBusyReady(true);
        },
        (error) => {
          console.error('Could not read busy times:', error);
          setBusyReady(true);
        }
      ),
    []
  );

  // Live status (Pending / Approved / Rejected), reject reason and returned time for each request made on this phone
  const idsKey = requests.map((r) => r.id).join(',');
  useEffect(() => {
    const unsubscribers = idsKey
      .split(',')
      .filter(Boolean)
      .map((id) =>
        onValue(
          ref(db, `requests/${id}`),
          (snap) => {
            const live = snap.val() as Record<string, unknown> | null;
            if (!live || typeof live.status !== 'string') return;
            setRequests((prev) => {
              const current = prev.find((r) => r.id === id);
              if (!current) return prev;
              const next = applyLive(current, live);
              return next === current ? prev : prev.map((r) => (r.id === id ? next : r));
            });
          },
          (error) => console.error('Could not read request status:', error)
        )
      );
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
  }, [idsKey]);

  const getBusy = useCallback(
    (lab: LabName, date: string): BusyBlock[] =>
      // Older versions also stored every lab request here (ids start with "REQ-"). Those no longer block anyone.
      Object.entries(busyTree[lab]?.[date] ?? {})
        .filter(([key]) => !key.startsWith('REQ-'))
        .map(([, block]) => block),
    [busyTree]
  );

  const submit = useCallback((request: StudentRequest) => {
    setRequests((prev) => [request, ...prev]);

    // Round trip through JSON: Firebase rejects `undefined` values
    const updates: Record<string, unknown> = {
      [`requests/${request.id}`]: JSON.parse(JSON.stringify(request)),
    };

    update(ref(db), updates).then(
      () => {
        // Saved: tell the server so the admin gets an email (never blocks or fails the request)
        void notifySubmitted(request.id);
      },
      (error) => {
        console.error('Could not send request:', error);
        setRequests((prev) => prev.filter((r) => r.id !== request.id));
        window.alert('Your request could not be sent. Check your connection and try again.');
      }
    );
  }, []);

  const loading = !(equipmentReady && busyReady);

  return { equipment, getBusy, requests, submit, loading };
}

/** The "apparatus I want" list shared by the Borrow and Reserve screens. */
export function useBasket() {
  const [qtyById, setQtyById] = useState<Record<string, number>>({});

  const setQty = useCallback((id: string, qty: number, max: number) => {
    setQtyById((prev) => {
      const next = Number.isFinite(qty) ? Math.max(0, Math.min(max, Math.floor(qty))) : 0;
      if (next === 0) {
        if (!(id in prev)) return prev;
        const { [id]: _removed, ...rest } = prev;
        return rest;
      }
      if (prev[id] === next) return prev;
      if (!(id in prev) && Object.keys(prev).length >= MAX_BASKET_ITEMS) return prev;
      return { ...prev, [id]: next };
    });
  }, []);

  const clear = useCallback(() => setQtyById({}), []);
  const count = useMemo(() => Object.keys(qtyById).length, [qtyById]);

  return { qtyById, setQty, clear, count };
}

export type Basket = ReturnType<typeof useBasket>;