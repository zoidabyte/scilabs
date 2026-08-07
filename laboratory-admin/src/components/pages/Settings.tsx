import React from 'react';
import { GlassCard } from '../components/GlassCard';
import { ThemeToggle } from '../components/ThemeToggle';

interface SettingsProps {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

export const Settings: React.FC<SettingsProps> = ({ theme, setTheme }) => {
  return (
    <GlassCard className="p-6 max-w-xl space-y-6">
      <h2 className="font-bold text-slate-900 dark:text-white text-lg">System Settings</h2>

      <div className="flex items-center justify-between py-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200">Appearance Mode</h3>
          <p className="text-xs text-slate-400">Switch between light and dark user interface modes.</p>
        </div>
        <ThemeToggle theme={theme} setTheme={setTheme} />
      </div>

      <div className="text-xs text-slate-400 pt-2">
        Changes are stored locally in your browser memory.
      </div>
    </GlassCard>
  );
};