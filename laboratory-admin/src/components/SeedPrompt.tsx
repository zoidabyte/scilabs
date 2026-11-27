import React, { useState } from 'react';
import { isPermissionDenied } from '../lib/errors';
import { seedDatabase } from '../lib/realtimeSync';

/** First-run screen: the database is empty, so offer to import the inventory list. */
export const SeedPrompt: React.FC = () => {
  const [includeSample, setIncludeSample] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImport = async () => {
    setPending(true);
    setError(null);
    try {
      await seedDatabase({ includeSample });
      // Nothing else to do: the live listeners pick up the new data and this screen goes away.
    } catch (err) {
      console.error('Import failed', err);
      setError(
        isPermissionDenied(err)
          ? 'The database refused the import. Check that the rules are published and that your user ID is listed under admins.'
          : 'The import didn’t finish. Check your connection and try again.'
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <section aria-label="First-time setup" className="surface-frame mx-auto max-w-lg p-6 sm:p-8">
      <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">The database is empty</h2>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
        Import the lab inventory list to get started. This only needs to happen once.
      </p>

      <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          checked={includeSample}
          onChange={(e) => setIncludeSample(e.target.checked)}
          className="size-5 shrink-0 rounded accent-indigo-600"
        />
        Also add sample reservations and history, for testing
      </label>

      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleImport}
        disabled={pending}
        className="mt-5 h-11 w-full rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 ease-out hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 enabled:active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:ring-offset-slate-900"
      >
        {pending ? 'Importing…' : 'Import inventory'}
      </button>
    </section>
  );
};