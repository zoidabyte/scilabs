import React, { useState } from 'react';
import { FirebaseError } from 'firebase/app';
import { signInWithEmailAndPassword, type User } from 'firebase/auth';
import { FlaskConical } from 'lucide-react';
import { auth } from '../lib/firebase.ts';
import { signOutUser, useAdminSession } from '../hooks/useAdminSession';

const primaryButton =
  'h-11 w-full rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900';

const secondaryButton =
  'h-11 w-full rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800';

const inputClass =
  'h-11 w-full rounded-xl border border-[#8895aa] bg-white px-3.5 text-sm text-slate-900 outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-slate-500 focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-500 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400';

/** Turns a Firebase sign-in error into a sentence that says what to do next. */
export const describeSignInError = (err: unknown): string => {
  const code = err instanceof FirebaseError ? err.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'That email and password don’t match. Check them and try again.';
    case 'auth/too-many-requests':
      return 'There have been too many tries. Wait a few minutes, then try again.';
    case 'auth/network-request-failed':
      return 'Can’t reach the server. Check your connection and try again.';
    case 'auth/user-disabled':
      return 'This account is turned off. Ask the lab administrator to turn it back on.';
    case 'auth/unauthorized-domain':
      return 'This web address isn’t approved for sign-in yet. In Firebase, add it under Authentication, Settings, Authorized domains.';
    default:
      return 'Something went wrong while signing in. Try again in a moment.';
  }
};

const Shell: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <main className="flex min-h-screen items-center justify-center px-4 py-10">
    <div className="surface-frame w-full max-w-sm p-6 sm:p-8">
      <div className="mb-6 flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white">
          <FlaskConical size={20} aria-hidden="true" />
        </div>
        <div>
          <p className="text-base font-semibold text-slate-900 dark:text-white">Science Laboratories</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">Pascian TLE-ICT Lab Administration</p>
        </div>
      </div>
      {children}
    </div>
  </main>
);

const LoginForm: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      setError(describeSignInError(err));
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Sign in</h1>

      <div className="space-y-2">
        <label htmlFor="login-email" className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Email
        </label>
        <input
          id="login-email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          className={inputClass}
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="login-password" className="text-sm font-medium text-slate-700 dark:text-slate-300">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError(null);
          }}
          className={inputClass}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
};

const NotAdminScreen: React.FC<{ user: User }> = ({ user }) => (
  <Shell>
    <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
      This account can’t manage the labs
    </h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
      You’re signed in as {user.email ?? 'an account without an email'}, but it hasn’t been given admin access yet.
      Ask the lab administrator to add it.
    </p>
    <div className="mt-4 space-y-1">
      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Your user ID</p>
      <p className="select-all break-all rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
        {user.uid}
      </p>
    </div>
    <div className="mt-6">
      <button type="button" onClick={() => void signOutUser()} className={secondaryButton}>
        Sign out
      </button>
    </div>
  </Shell>
);

const AccessErrorScreen: React.FC = () => (
  <Shell>
    <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
      We couldn’t check your access
    </h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
      The database didn’t answer. Check your connection. If it keeps happening, make sure the database rules are
      published in Firebase.
    </p>
    <div className="mt-6 grid gap-3">
      <button type="button" onClick={() => window.location.reload()} className={primaryButton}>
        Try again
      </button>
      <button type="button" onClick={() => void signOutUser()} className={secondaryButton}>
        Sign out
      </button>
    </div>
  </Shell>
);

/** Shown when the .env.local values are missing, instead of a blank page. */
export const SetupNotice: React.FC<{ missing: string[] }> = ({ missing }) => (
  <Shell>
    <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Firebase isn’t set up yet</h1>
    <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
      These values are missing. Add them to <span className="font-mono text-xs">laboratory-admin/.env.local</span>,
      then restart the dev server. On Vercel, add them under Settings, Environment Variables, then redeploy.
    </p>
    <ul className="mt-4 space-y-1 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs text-slate-800 dark:bg-slate-800 dark:text-slate-200">
      {missing.map((name) => (
        <li key={name}>{name}</li>
      ))}
    </ul>
  </Shell>
);

interface AuthGateProps {
  children: (user: User) => React.ReactNode;
}

/** Only admins get past this. Everyone else sees a sign-in form or a clear explanation. */
export const AuthGate: React.FC<AuthGateProps> = ({ children }) => {
  const session = useAdminSession();

  switch (session.status) {
    case 'loading':
      return (
        <Shell>
          <p role="status" className="text-sm text-slate-600 dark:text-slate-400">
            Checking your sign-in…
          </p>
        </Shell>
      );
    case 'signedOut':
      return (
        <Shell>
          <LoginForm />
        </Shell>
      );
    case 'notAdmin':
      return <NotAdminScreen user={session.user} />;
    case 'error':
      return <AccessErrorScreen />;
    case 'admin':
      return <>{children(session.user)}</>;
  }
};