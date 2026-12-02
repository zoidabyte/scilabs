import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ThemeToggle } from '../ThemeToggle';
import { useTerms } from '../../hooks/useTerms';
import { isPermissionDenied } from '../../lib/errors';
import { AdminsSection } from '../settings/AdminsSection';
import { AuditSection } from '../settings/AuditSection';
import { BookingSection } from '../settings/BookingSection';
import { SoundSection } from '../settings/SoundSection';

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

/** The school year (SY) that starts in August: Aug-Dec of year Y, then Jan-May and Summer of year Y + 1. */
const currentSchoolYearStart = () => {
  const now = new Date();
  return now.getMonth() >= 7 ? now.getFullYear() : now.getFullYear() - 1;
};

const termPresets = (y: number) => [
  { id: 'first', short: '1st Semester', label: `1st Semester, SY ${y}-${y + 1}`, start: `${y}-08-01`, end: `${y}-12-31` },
  { id: 'second', short: '2nd Semester', label: `2nd Semester, SY ${y}-${y + 1}`, start: `${y + 1}-01-01`, end: `${y + 1}-05-31` },
  { id: 'summer', short: 'Summer', label: `Summer, SY ${y}-${y + 1}`, start: `${y + 1}-06-01`, end: `${y + 1}-07-31` },
];

const presetChip = (on: boolean) =>
  `inline-flex h-10 items-center rounded-lg px-3.5 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
    on
      ? 'bg-indigo-600 text-white'
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
  }`;

const TermsSection: React.FC = () => {
  const { terms, loading, error, addTerm, removeTerm } = useTerms();
  const firstYear = currentSchoolYearStart();
  const [schoolYear, setSchoolYear] = useState(firstYear);
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const presets = termPresets(schoolYear);
  const overlaps = (s: string, e: string) => terms.find((t) => s <= t.end && e >= t.start);

  const fill = (preset: { label: string; start: string; end: string }) => {
    setLabel(preset.label);
    setStart(preset.start);
    setEnd(preset.end);
    setFormError('');
    setNotice('');
  };

  const handleAdd = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = label.trim();
    if (name.length < 2) return setFormError('Enter a name for the term, or tap one of the buttons above.');
    if (!start || !end) return setFormError('Choose the first and last day of the term.');
    if (end < start) return setFormError('The last day can’t be before the first day.');
    const clash = overlaps(start, end);
    if (clash) return setFormError(`These dates overlap with “${clash.label}”. Remove it first or change the dates.`);

    setFormError('');
    setNotice('');
    setSaving(true);
    try {
      await addTerm({ label: name, start, end });
      setLabel('');
      setStart('');
      setEnd('');
      setNotice(`Added “${name}”.`);
    } catch (err) {
      console.error('Could not save the term:', err);
      setFormError('Could not save the term. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  // One tap adds the usual three terms for the chosen school year (skipping any that overlap)
  const handleAddAll = async () => {
    setFormError('');
    setNotice('');
    setSaving(true);
    let added = 0;
    try {
      for (const preset of presets) {
        if (overlaps(preset.start, preset.end)) continue;
        await addTerm({ label: preset.label, start: preset.start, end: preset.end });
        added += 1;
      }
      setNotice(
        added > 0
          ? `Added ${added} ${added === 1 ? 'term' : 'terms'} for SY ${schoolYear}-${schoolYear + 1}.`
          : 'Those terms are already there.'
      );
    } catch (err) {
      console.error('Could not save the terms:', err);
      setFormError('Could not save the terms. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (id: string) => {
    setRemovingId(id);
    setFormError('');
    try {
      await removeTerm(id);
      setConfirmId(null);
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
        over. With no terms added, the usual calendar is used.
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
              {confirmId === term.id ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={removingId === term.id}
                    onClick={() => void handleRemove(term.id)}
                    className="h-9 rounded-lg bg-rose-500 px-3 text-xs font-bold text-white outline-none hover:bg-rose-600 focus-visible:ring-2 focus-visible:ring-rose-500 disabled:opacity-50"
                  >
                    {removingId === term.id ? 'Removing…' : 'Remove'}
                  </button>
                  <button
                    type="button"
                    disabled={removingId === term.id}
                    onClick={() => setConfirmId(null)}
                    className="h-9 rounded-lg bg-slate-100 px-3 text-xs font-bold text-slate-700 outline-none hover:bg-slate-200 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(term.id)}
                  aria-label={`Remove ${term.label}`}
                  className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 outline-none hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-300"
                >
                  <Trash2 size={18} aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-600 dark:border-slate-700 dark:text-slate-400">
          No terms added yet. The usual calendar is in use: 1st Semester August to December, 2nd Semester January to
          May, and Summer June to July.
        </p>
      )}

      <div className="mt-5 space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Add terms</h3>

        <div role="group" aria-label="School year" className="flex flex-wrap gap-2">
          {[firstYear, firstYear + 1].map((y) => (
            <button
              key={y}
              type="button"
              aria-pressed={schoolYear === y}
              onClick={() => setSchoolYear(y)}
              className={presetChip(schoolYear === y)}
            >
              SY {y}-{y + 1}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleAddAll()}
          className="inline-flex h-11 items-center gap-2 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white outline-none transition-[background-color,transform] duration-150 hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 active:scale-[0.96] disabled:opacity-50 dark:focus-visible:ring-offset-slate-900"
        >
          <Plus size={16} aria-hidden="true" />
          {saving ? 'Adding…' : `Add all three for SY ${schoolYear}-${schoolYear + 1}`}
        </button>

        <div className="flex items-center gap-3 pt-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          or add one yourself
          <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        <div role="group" aria-label="Fill in a term" className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <button key={p.id} type="button" onClick={() => fill(p)} className={presetChip(label === p.label)}>
              {p.short}
            </button>
          ))}
        </div>

        <form onSubmit={handleAdd} noValidate className="space-y-3">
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
          {notice && !formError && (
            <p role="status" className="text-sm text-emerald-700 dark:text-emerald-300">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Plus size={16} aria-hidden="true" />
            {saving ? 'Saving…' : 'Add this term'}
          </button>
        </form>
      </div>
    </section>
  );
};

type SettingsTab = 'general' | 'booking' | 'admins' | 'activity';

const TABS: Array<{ id: SettingsTab; label: string; hint: string }> = [
  { id: 'general', label: 'General', hint: 'Appearance and account' },
  { id: 'booking', label: 'Booking & terms', hint: 'Lab hours, loans, semesters' },
  { id: 'admins', label: 'Admins', hint: 'Who has access' },
  { id: 'activity', label: 'Audit log', hint: 'Who did what' },
];

export const Settings: React.FC<SettingsProps> = ({ theme, setTheme, userEmail, onSignOut }) => {
  const [tab, setTab] = useState<SettingsTab>('general');

  // Arrow keys move between the tabs, like a normal tab list
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const next = TABS[(index + step + TABS.length) % TABS.length];
    setTab(next.id);
    document.getElementById(`settings-tab-${next.id}`)?.focus();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:items-start">
      {/* Section list: a row you can swipe on phones, a column beside the content on desktop */}
      <div
        role="tablist"
        aria-label="Settings sections"
        aria-orientation="vertical"
        onKeyDown={handleTabKeyDown}
        className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:gap-1 lg:overflow-visible lg:px-0 lg:pb-0"
      >
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              id={`settings-tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls={`settings-panel-${t.id}`}
              tabIndex={active ? 0 : -1}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-xl px-4 py-2.5 text-left outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 lg:bg-transparent lg:hover:bg-slate-100 dark:lg:bg-transparent dark:lg:hover:bg-slate-800'
              }`}
            >
              <span className="block text-sm font-medium">{t.label}</span>
              <span
                className={`hidden text-xs lg:block ${active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}
              >
                {t.hint}
              </span>
            </button>
          );
        })}
      </div>

      {/* Only the chosen section is shown, so the page never turns into one long scroll */}
      <div
        role="tabpanel"
        id={`settings-panel-${tab}`}
        aria-labelledby={`settings-tab-${tab}`}
        className="min-w-0"
      >
        {tab === 'general' && (
          <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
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

            <SoundSection />
          </div>
        )}

        {tab === 'booking' && (
          <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
            <BookingSection />
            <TermsSection />
          </div>
        )}

        {tab === 'admins' && (
          <div className="max-w-2xl">
            <AdminsSection />
          </div>
        )}

        {tab === 'activity' && <AuditSection />}
      </div>
    </div>
  );
};