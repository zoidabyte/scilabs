import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { useTerms } from '../../hooks/useTerms';
import { isPermissionDenied } from '../../lib/errors';
import { AdminsSection } from '../settings/AdminsSection';
import { AuditSection } from '../settings/AuditSection';
import { BookingSection } from '../settings/BookingSection';

interface SettingsProps {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  userEmail: string | null;
  onSignOut: () => void;
}

const fieldClass =
  'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';

const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const prettyDay = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return dayFmt.format(new Date(y, m - 1, d));
};

const TermsSection: React.FC = () => {
  const { terms, loading, error, addTerm, removeTerm } = useTerms();
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = label.trim();
    if (name.length < 2) return setFormError('Enter a name for the term, for example “1st Semester, SY 2026-2027”.');
    if (!start || !end) return setFormError('Choose the first and last day of the term.');
    if (end < start) return setFormError('The last day can’t be before the first day.');
    const clash = terms.find((t) => start <= t.end && end >= t.start);
    if (clash) return setFormError(`These dates overlap with “${clash.label}”. Remove it first or change the dates.`);

    setFormError('');
    setSaving(true);
    try {
      await addTerm({ label: name, start, end });
      setLabel('');
      setStart('');
      setEnd('');
    } catch (err) {
      console.error('Could not save the term:', err);
      setFormError('Could not save the term. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    try {
      await removeTerm(id);
    } catch (err) {
      console.error('Could not remove the term:', err);
      setFormError('Could not remove that term. Check your connection and try again.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <section aria-label="School terms" className="surface-frame p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">School terms</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Overdue apparatus in the admin emails is grouped by term, and items from an earlier term are marked as carried
        over. If you add no terms, the usual calendar is used: 1st Semester August to December, 2nd Semester January to
        May, and Summer June to July.
      </p>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
          {isPermissionDenied(error)
            ? 'Your account isn’t allowed to read the settings. Publish the latest database rules and try again.'
            : 'Could not load the terms. Check your connection and reload the page.'}
        </p>
      ) : loading ? (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">Loading…</p>
      ) : terms.length > 0 ? (
        <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {terms.map((term) => (
            <li key={term.id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{term.label}</p>
                <p className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                  {prettyDay(term.start)} – {prettyDay(term.end)}
                </p>
              </div>
              <button
                type="button"
                disabled={removingId === term.id}
                onClick={() => void handleRemove(term.id)}
                aria-label={`Remove ${term.label}`}
                className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 outline-none hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
              >
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">No terms added yet. The usual calendar is in use.</p>
      )}

      <form onSubmit={handleAdd} noValidate className="mt-5 space-y-3">
        <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">Add a term</h3>
        <div className="space-y-1">
          <label htmlFor="term-label" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Name
          </label>
          <input
            id="term-label"
            type="text"
            maxLength={60}
            autoComplete="off"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="1st Semester, SY 2026-2027"
            className={fieldClass}
          />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="term-start" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              First day
            </label>
            <input id="term-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} className={fieldClass} />
          </div>
          <div className="space-y-1">
            <label htmlFor="term-end" className="block text-xs font-medium text-slate-600 dark:text-slate-400">
              Last day
            </label>
            <input id="term-end" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} className={fieldClass} />
          </div>
        </div>

        {formError && (
          <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={saving}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 active:scale-[0.96] disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
        >
          <Plus size={16} aria-hidden="true" />
          {saving ? 'Saving…' : 'Add term'}
        </button>
      </form>
    </section>
  );
};

export const Settings: React.FC<SettingsProps> = ({ theme, setTheme, userEmail, onSignOut }) => {
  return (
    <div className="max-w-xl space-y-6">
      <section aria-label="Appearance" className="surface-frame p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
        <div className="mt-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">Appearance mode</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Switch between light and dark user interface modes.
            </p>
          </div>
          <ThemeToggle theme={theme} setTheme={setTheme} />
        </div>
        <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
          This choice is remembered on this device only.
        </p>
      </section>

      <BookingSection />

      <TermsSection />

      <AdminsSection />

      <AuditSection />

      <section aria-label="Account" className="surface-frame p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Account</h2>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm text-slate-600 dark:text-slate-400">Signed in as</p>
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {userEmail ?? 'Unknown account'}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-[color,background-color,transform] duration-150 ease-out hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Sign out
          </button>
        </div>
      </section>
    </div>
  );
};