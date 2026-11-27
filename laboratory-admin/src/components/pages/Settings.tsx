import React from 'react';
import { ThemeToggle } from '../ThemeToggle';

interface SettingsProps {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  userEmail: string | null;
  onSignOut: () => void;
}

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