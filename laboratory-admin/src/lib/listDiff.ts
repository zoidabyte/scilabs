type Json = Record<string, unknown>;

export interface ListWriteOptions {
  /**
   * Number fields that must change by an amount, not be overwritten (for example stock levels).
   * They are applied with a transaction, so two people adjusting at once both count.
   * Counters are kept between 0 and the item's `total` (when it has one).
   */
  counters?: string[];
}

export interface WritePlan {
  /** Plain writes, sent together as one multi-location update. `null` deletes. */
  multi: Record<string, unknown>;
  /** Counter changes, each applied with its own transaction. */
  deltas: Array<{ path: string; field: string; delta: number }>;
}

/** Realtime Database refuses `undefined`, so drop those keys. */
export const clean = (obj: Json): Json => {
  const out: Json = {};
  for (const [key, value] of Object.entries(obj)) if (value !== undefined) out[key] = value;
  return out;
};

/** The item without its `id` (the id is the database key, so it isn't stored twice). */
export const fieldsOf = (item: { id: string }): Json => {
  const { id: _id, ...rest } = item as unknown as Json;
  return rest;
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Compares the list we had with the list we want and works out the smallest set of writes.
 * Pure function, so it can be tested without a database.
 */
export function planListWrites<T extends { id: string }>(
  path: string,
  current: T[],
  next: T[],
  options: ListWriteOptions = {}
): WritePlan {
  const counters = new Set(options.counters ?? []);
  const before = new Map(current.map((item) => [item.id, item]));
  const nextIds = new Set(next.map((item) => item.id));
  const plan: WritePlan = { multi: {}, deltas: [] };

  for (const item of next) {
    const old = before.get(item.id);
    if (!old) {
      plan.multi[`${path}/${item.id}`] = clean(fieldsOf(item));
      continue;
    }

    const oldFields = fieldsOf(old);
    const newFields = fieldsOf(item);
    for (const key of new Set([...Object.keys(oldFields), ...Object.keys(newFields)])) {
      const a = oldFields[key];
      const b = newFields[key];
      if (same(a, b)) continue;

      if (counters.has(key) && typeof a === 'number' && typeof b === 'number') {
        plan.deltas.push({ path: `${path}/${item.id}`, field: key, delta: b - a });
      } else {
        plan.multi[`${path}/${item.id}/${key}`] = b === undefined ? null : b;
      }
    }
  }

  for (const old of current) {
    if (!nextIds.has(old.id)) plan.multi[`${path}/${old.id}`] = null;
  }

  return plan;
}