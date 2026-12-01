import { useCallback, useEffect, useState } from 'react';
import { auth } from '../lib/firebase';

export interface AdminInfo {
  uid: string;
  email: string | null;
  name: string | null;
  /** Date string from Firebase, or null if they never signed in. */
  lastSignIn: string | null;
  isYou: boolean;
}

/** Calls /api/admins with the signed-in admin's token. Throws an Error with a message that's safe to show. */
async function callAdmins(body: Record<string, unknown>) {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in first.');
  const token = await user.getIdToken();

  let res: Response;
  try {
    res = await fetch('/api/admins', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = (await res.json().catch(() => ({}))) as { error?: unknown } & Record<string, unknown>;
  if (!res.ok) throw new Error(typeof data.error === 'string' ? data.error : 'Something went wrong. Please try again.');
  return data;
}

/** The people who can use the admin panel. Changes go through the server, so the browser never edits /admins directly. */
export function useAdmins() {
  const [admins, setAdmins] = useState<AdminInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const data = await callAdmins({ action: 'list' });
      setAdmins(Array.isArray(data.admins) ? (data.admins as AdminInfo[]) : []);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the admins.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addAdmin = useCallback(
    async (email: string) => {
      await callAdmins({ action: 'add', email });
      await refresh();
    },
    [refresh]
  );

  const removeAdmin = useCallback(
    async (uid: string) => {
      await callAdmins({ action: 'remove', uid });
      await refresh();
    },
    [refresh]
  );

  return { admins, loading, error, addAdmin, removeAdmin };
}