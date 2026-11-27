import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../lib/firebase';
import { isPermissionDenied } from '../lib/errors';
import { writeListDiff } from '../lib/realtimeSync';
import type { ListWriteOptions } from '../lib/listDiff';

/**
 * Live list from the Realtime Database, shaped like a normal React `useState` list.
 *
 * `setItems` works exactly like a state setter (including `setItems(prev => prev.map(...))`),
 * but instead of changing local state it works out what changed and writes only that to
 * the database. The database then pushes the new list back, so every screen stays in sync.
 * Writes show up instantly on this device and are rolled back automatically if the
 * database refuses them.
 */
export function useRealtimeList<T extends { id: string }>(path: string, options: ListWriteOptions = {}) {
  const [items, setItemsState] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);

  const itemsRef = useRef<T[]>([]);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  useEffect(() => {
    setLoading(true);
    const unsubscribe = onValue(
      ref(db, path),
      (snapshot) => {
        const value = snapshot.val() as Record<string, object> | null;
        const list = value ? Object.entries(value).map(([id, fields]) => ({ ...fields, id }) as T) : [];
        itemsRef.current = list;
        setItemsState(list);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [path]);

  const setItems = useCallback<Dispatch<SetStateAction<T[]>>>(
    (action) => {
      const current = itemsRef.current;
      const next = typeof action === 'function' ? (action as (prev: T[]) => T[])(current) : action;
      writeListDiff(path, current, next, optionsRef.current).catch((err: unknown) => {
        console.error(`Could not save changes to "${path}"`, err);
        setWriteError(
          isPermissionDenied(err)
            ? 'The database refused that change. Sign in again, or check the database rules.'
            : 'That change could not be saved. Check your connection and try again.'
        );
      });
    },
    [path]
  );

  const clearWriteError = useCallback(() => setWriteError(null), []);

  return { items, setItems, loading, error, writeError, clearWriteError };
}