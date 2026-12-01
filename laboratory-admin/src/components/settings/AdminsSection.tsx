import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useAdmins } from '../../hooks/useAdmins';

const fieldClass =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const prettyDate = (value: string | null) => {
  if (!value) return 'Never';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? 'Unknown' : dateFmt.format(d);
};

export const AdminsSection: React.FC = () => {
  const { admins, loading, error, addAdmin, removeAdmin } = useAdmins();
  const [email, setEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) return setFormError('Enter the email of the person you want to add.');

    setFormError('');
    setAdding(true);
    try {
      await addAdmin(value);
      setEmail('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not add that person.');
    } finally {
      setAdding(false);
    }
  };

  const handleRemove = async (uid: string) => {
    setRemovingId(uid);
    setFormError('');
    try {
      await removeAdmin(uid);
      setConfirmId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not remove that person.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section aria-label="Admins" className="surface-frame p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Admins</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        People who can sign in to this admin panel and answer requests. To add someone, they must have signed in to the
        app once so that they have an account.
      </p>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : loading ? (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">Loading…</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {admins.map((admin) => (
            <li key={admin.uid} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {admin.email ?? 'Unknown account'}
                  {admin.isYou && (
                    <span className="ml-2 rounded-md bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300">
                      You
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-slate-600 dark:text-slate-400">
                  {admin.name ? `${admin.name} · ` : ''}Last sign-in {prettyDate(admin.lastSignIn)}
                </p>
              </div>

              {!admin.isYou &&
                (confirmId === admin.uid ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="hidden text-xs text-slate-600 dark:text-slate-400 sm:inline">Remove access?</span>
                    <button
                      type="button"
                      disabled={removingId === admin.uid}
                      onClick={() => void handleRemove(admin.uid)}
                      className="h-9 rounded-lg bg-rose-500 px-3 text-xs font-bold text-white outline-none hover:bg-rose-600 focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
                    >
                      {removingId === admin.uid ? 'Removing…' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      disabled={removingId === admin.uid}
                      onClick={() => setConfirmId(null)}
                      className="h-9 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700 outline-none hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmId(admin.uid)}
                    aria-label={`Remove ${admin.email ?? 'this admin'}`}
                    className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 outline-none hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                  >
                    <Trash2 size={18} aria-hidden="true" />
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} noValidate className="mt-5 space-y-3">
        <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">Add an admin</h3>
        <div className="space-y-1">
          <label htmlFor="admin-email" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Email
          </label>
          <input
            id="admin-email"
            type="email"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="teacher@school.edu"
            className={fieldClass}
          />
        </div>

        {formError && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={adding}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 active:scale-[0.96] disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
        >
          <Plus size={16} aria-hidden="true" />
          {adding ? 'Adding…' : 'Add admin'}
        </button>
      </form>
    </section>
  );
};