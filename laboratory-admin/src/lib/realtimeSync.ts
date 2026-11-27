import { ref, runTransaction, update } from 'firebase/database';
import { db } from './firebase.ts';
import { clean, fieldsOf, planListWrites, type ListWriteOptions } from './listDiff';

type Json = Record<string, unknown>;

export type { ListWriteOptions };

/** Works out what changed between two lists and writes only that. */
export async function writeListDiff<T extends { id: string }>(
  path: string,
  current: T[],
  next: T[],
  options: ListWriteOptions = {}
): Promise<void> {
  const plan = planListWrites(path, current, next, options);
  const tasks: Array<Promise<unknown>> = [];

  if (Object.keys(plan.multi).length > 0) tasks.push(update(ref(db), plan.multi));

  for (const { path: nodePath, field, delta } of plan.deltas) {
    tasks.push(
      runTransaction(ref(db, nodePath), (node: unknown) => {
        // `null` means "not loaded yet": hand it back and the SDK retries with the real value.
        if (node === null || typeof node !== 'object') return node;
        const record = node as Json;
        const currentValue = typeof record[field] === 'number' ? (record[field] as number) : 0;
        const max = typeof record.total === 'number' ? record.total : Number.POSITIVE_INFINITY;
        return { ...record, [field]: Math.max(0, Math.min(max, currentValue + delta)) };
      })
    );
  }

  await Promise.all(tasks);
}

/* ---------- First-time import of the sample inventory ---------- */

// Realtime Database keys can't contain these characters.
const BAD_KEY = /[.$#[\]/]/;

export async function seedDatabase(options: { includeSample: boolean }): Promise<void> {
  const { initialEquipment, initialReservations, initialHistory } = await import('../data/mockData');
  const updates: Record<string, unknown> = {};

  const add = (folder: string, rows: Array<{ id: string }>) => {
    for (const row of rows) {
      if (BAD_KEY.test(row.id)) throw new Error(`"${row.id}" can't be used as an ID (it contains . $ # [ ] or /).`);
      updates[`${folder}/${row.id}`] = clean(fieldsOf(row));
    }
  };

  add('equipment', initialEquipment);
  if (options.includeSample) {
    add('reservations', initialReservations);
    add('history', initialHistory);
  }

  await update(ref(db), updates);
}