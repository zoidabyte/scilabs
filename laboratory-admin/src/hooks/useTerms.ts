import { useCallback, useEffect, useState } from 'react';
import { onValue, push, ref, remove, set } from 'firebase/database';
import { db } from '../lib/firebase';
import type { SchoolTerm } from '../types';

const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * School terms the admin set in Settings, kept live from /settings/terms.
 * The daily email job uses them to group overdue apparatus by semester.
 */
export function useTerms() {
  const [terms, setTerms] = useState<SchoolTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      onValue(
        ref(db, 'settings/terms'),
        (snap) => {
          const value = snap.val() as Record<string, Partial<Omit<SchoolTerm, 'id'>>> | null;
          const list = value
            ? Object.entries(value)
                .filter(
                  ([, t]) =>
                    t &&
                    typeof t.label === 'string' &&
                    typeof t.start === 'string' &&
                    typeof t.end === 'string' &&
                    DATE_KEY.test(t.start) &&
                    DATE_KEY.test(t.end)
                )
                .map(([id, t]) => ({ id, label: t.label, start: t.start, end: t.end }) as SchoolTerm)
            : [];
          setTerms(list.sort((a, b) => a.start.localeCompare(b.start)));
          setError(null);
          setLoading(false);
        },
        (err) => {
          console.error('Could not read school terms:', err);
          setError(err);
          setLoading(false);
        }
      ),
    []
  );

  const addTerm = useCallback(async (term: Omit<SchoolTerm, 'id'>) => {
    const id = push(ref(db, 'settings/terms')).key;
    if (!id) throw new Error('Could not create the term.');
    await set(ref(db, `settings/terms/${id}`), {
      label: term.label.trim().slice(0, 60),
      start: term.start,
      end: term.end,
    });
  }, []);

  const removeTerm = useCallback(async (id: string) => {
    await remove(ref(db, `settings/terms/${id}`));
  }, []);

  return { terms, loading, error, addTerm, removeTerm };
}