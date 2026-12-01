import { useEffect, useState } from 'react';
import { limitToLast, onValue, query, ref } from 'firebase/database';
import { db } from '../lib/firebase';
import type { AuditEntry } from '../types';

/** The newest audit lines, kept live, newest first. Only admins can read /audit. */
export function useAudit(limit = 200) {
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(
    () =>
      onValue(
        query(ref(db, 'audit'), limitToLast(limit)),
        (snap) => {
          const value = snap.val() as Record<string, Partial<Omit<AuditEntry, 'id'>>> | null;
          const list = value
            ? Object.entries(value)
                .filter(
                  ([, e]) =>
                    e && typeof e.at === 'string' && typeof e.action === 'string' && typeof e.summary === 'string'
                )
                .map(
                  ([id, e]) =>
                    ({
                      id,
                      at: e.at,
                      uid: typeof e.uid === 'string' ? e.uid : '',
                      email: typeof e.email === 'string' ? e.email : null,
                      action: e.action,
                      summary: e.summary,
                      targetId: typeof e.targetId === 'string' ? e.targetId : undefined,
                    }) as AuditEntry
                )
            : [];
          setEntries(list.sort((a, b) => b.at.localeCompare(a.at)));
          setError(null);
          setLoading(false);
        },
        (err) => {
          console.error('Could not read the audit log:', err);
          setError(err);
          setLoading(false);
        }
      ),
    [limit]
  );

  return { entries, loading, error };
}