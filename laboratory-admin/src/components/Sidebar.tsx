import React from 'react';
import { LayoutGrid, Calendar, History, Settings, Terminal } from 'lucide-react';
import type { NavPage } from '../types';

interface SidebarProps {
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activePage, setActivePage }) => {
  const navItems = [
    { id: 'apparatus' as NavPage, label: 'Apparatus', icon: LayoutGrid },
    { id: 'schedule' as NavPage, label: 'Lab Schedule', icon: Calendar },
    { id: 'history' as NavPage, label: 'History', icon: History },
    { id: 'settings' as NavPage, label: 'Settings', icon: Settings },
  ];

  return (
    <aside className="w-64 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-r border-slate-200/80 dark:border-slate-800/80 flex flex-col justify-between h-screen sticky top-0 p-4">
      <div>
        {/* Header Section */}
        <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-indigo-500/20 shadow-lg">
            <Terminal size={22} />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 dark:text-white text-sm leading-tight">Pascian TLE-ICT</h1>
            <p className="text-[11px] font-medium tracking-wider text-indigo-600 dark:text-indigo-400 uppercase">System Terminal</p>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
                  isActive
                    ? 'bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon size={18} className={isActive ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400 dark:text-slate-500'} />
                  <span>{item.label}</span>
                </div>
                {isActive && (
                  <span className="w-2 h-2 rounded-full bg-indigo-600 dark:bg-indigo-400 shadow-indigo-500 shadow-sm" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="px-3 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
        <p className="font-semibold text-slate-700 dark:text-slate-300">Lab Admin v1.0</p>
        <p>Pascian Department System</p>
      </div>
    </aside>
  );
};