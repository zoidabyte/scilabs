import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { get, ref } from 'firebase/database';
import { auth, db } from '../lib/firebase.ts';

export type AdminSession =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notAdmin'; user: User }
  | { status: 'error'; user: User }
  | { status: 'admin'; user: User };

/**
 * Who is signed in, and are they an admin?
 * "Admin" means the database has `admins/<their uid>: true`. This only decides what to show;
 * the database rules are what actually protect the data.
 */
export function useAdminSession(): AdminSession {
  const [session, setSession] = useState<AdminSession>({ status: 'loading' });

  useEffect(() => {
    let latest = 0;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      const run = ++latest;
      if (!user) {
        setSession({ status: 'signedOut' });
        return;
      }
      setSession({ status: 'loading' });
      get(ref(db, `admins/${user.uid}`))
        .then((snapshot) => {
          if (run === latest) setSession({ status: snapshot.val() === true ? 'admin' : 'notAdmin', user });
        })
        .catch(() => {
          if (run === latest) setSession({ status: 'error', user });
        });
    });
    return () => {
      latest += 1;
      unsubscribe();
    };
  }, []);

  return session;
}

export const signOutUser = () => signOut(auth);