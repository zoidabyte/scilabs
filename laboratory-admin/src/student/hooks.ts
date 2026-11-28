import { useCallback, useEffect, useMemo, useState } from 'react';
import { initialEquipment, initialReservations } from '../data/mockData';
import type { LabName } from '../types';
import { parseTimeSlot } from '../utils/schedule';
import { MAX_BASKET_ITEMS, type Interval } from './logic';
import { loadRequests, saveRequests } from './storage';
import type { LabRequest, StudentRequest } from './types';

/**
 * While this is false, requests are only saved on the student's phone and the app says so.
 * Flip it to true once requests are really sent to the lab (see useStudentData below).
 */
export const SYNC_ENABLED = false;

/**
 * Everything the student screens read and write lives here, so connecting the real
 * database later means changing this one hook and nothing else:
 *   - `equipment`  -> read the inventory
 *   - `getBusy`    -> read which times are already taken (names are never needed)
 *   - `submit`     -> send the request
 */
export function useStudentData() {
  const [requests, setRequests] = useState<StudentRequest[]>(loadRequests);

  useEffect(() => {
    saveRequests(requests);
  }, [requests]);

  const equipment = initialEquipment;

  const getBusy = useCallback(
    (lab: LabName, date: string): Interval[] => {
      const fromLab = initialReservations
        .filter((r) => r.lab === lab && r.date === date && r.status !== 'Rejected')
        .map((r) => parseTimeSlot(r.timeSlot))
        .filter((range): range is Interval => range !== null);
      const own = requests
        .filter((r): r is LabRequest => r.kind === 'lab' && r.lab === lab && r.date === date)
        .map((r) => ({ start: r.start, end: r.end }));
      return [...fromLab, ...own];
    },
    [requests]
  );

  const submit = useCallback((request: StudentRequest) => {
    setRequests((prev) => [request, ...prev]);
  }, []);

  return { equipment, getBusy, requests, submit };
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