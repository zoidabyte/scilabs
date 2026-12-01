import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useAudit } from '../../hooks/useAudit';
import { isPermissionDenied } from '../../lib/errors';

const GROUPS = [
  { id: 'all', label: 'All', prefixes: [] as string[] },
  { id: 'requests', label: 'Requests', prefixes: ['request.'] },
  { id: 'replacements', label: 'Lost / damaged', prefixes: ['replacement.'] },
  { id: 'closures', label: 'Closures', prefixes: ['block.'] },
  { id: 'settings', label: 'Settings', prefixes: ['settings.', 'term.'] },
  { id: 'admins', label: 'Admins', prefixes: ['admin.'] },
];

const SHOWN_AT_FIRST = 25;

const stampFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const prettyStamp = (value: string) => {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : stampFmt.format(d);
};

export const AuditSection: React.FC = () => {
  const { entries, loading, error } = useAudit(200);
  const [group, setGroup] = useState('all');
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);

  const prefixes = GROUPS.find((g) => g.id === group)?.prefixes ?? [];
  const needle = search.trim().toLowerCase();

  const filtered = entries.filter(
    (e) =>
      (prefixes.length === 0 || prefixes.some((p) => e.action.startsWith(p))) &&
      (!needle ||
        e.summary.toLowerCase().includes(needle) ||
        (e.email ?? '').toLowerCase().includes(needle) ||
        (e.targetId ?? '').toLowerCase().includes(needle))
  );
  const visible = showAll ? filtered : filtered.slice(0, SHOWN_AT_FIRST);

  return (
    <section aria-label="Audit log" className="surface-frame p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Audit log</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        A record of who approved, rejected or returned requests, reported lost items, closed days, and changed settings
        or admins. Lines can’t be edited or deleted. Showing the latest {entries.length >= 200 ? '200' : 'entries'}.
      </p>

      {error ? (
        <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-300">
          {isPermissionDenied(error)
            ? 'Your account isn’t allowed to read the audit log. Publish the latest database rules and try again.'
            : 'Could not load the audit log. Check your connection and reload the page.'}
        </p>
      ) : loading ? (
        <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">Loading…</p>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                aria-pressed={group === g.id}
                onClick={() => {
                  setGroup(g.id);
                  setShowAll(false);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  group === g.id
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-800 dark:bg-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="relative mt-3">
            <label htmlFor="audit-search" className="sr-only">
              Search the audit log
            </label>
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400"
            />
            <input
              id="audit-search"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setShowAll(false);
              }}
              placeholder="Search by name, email or reference…"
              className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {visible.length > 0 ? (
            <ul className="mt-4 max-h-[60vh] divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {visible.map((entry) => (
                <li key={entry.id} className="px-4 py-3">
                  <p className="text-sm text-slate-900 dark:text-slate-100">{entry.summary}</p>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {entry.email ?? 'Unknown admin'} · {prettyStamp(entry.at)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-400">
              {entries.length === 0
                ? 'Nothing has been logged yet. New actions will show up here.'
                : 'No entries match that filter.'}
            </p>
          )}

          {!showAll && filtered.length > SHOWN_AT_FIRST && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="mt-3 h-11 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Show all {filtered.length}
            </button>
          )}
        </>
      )}
    </section>
  );
};