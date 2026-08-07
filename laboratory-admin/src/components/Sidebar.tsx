import React from 'react';
import { LayoutGrid, Calendar, History, Settings, FlaskConical } from 'lucide-react';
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

  const activeIndex = navItems.findIndex((item) => item.id === activePage);

  return (
    <aside className="w-64 glass border-r border-slate-200/50 dark:border-slate-800/50 flex flex-col justify-between h-screen sticky top-0 p-4 z-20">
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="p-2.5 bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <FlaskConical size={22} />
          </div>
          <div>
            <h1 className="font-bold text-slate-900 dark:text-white text-base tracking-tight leading-tight">
              Science
            </h1>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tracking-wide">
              Laboratories
            </p>
          </div>
        </div>

        {/* Navigation Items with Sliding Active Pill Animation */}
        <nav className="relative space-y-1.5">
          {/* Animated Vertical Sliding Active Pill */}
          <div
            className="absolute left-0 right-0 h-11 bg-indigo-600 rounded-xl shadow-md shadow-indigo-500/25 transition-transform duration-300 ease-smooth pointer-events-none"
            style={{
              transform: `translateY(${activeIndex * 50}px)`, // 44px (h-11) + 6px (space-y-1.5) = 50px
            }}
          />

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActivePage(item.id)}
                className={`relative z-10 w-full h-11 flex items-center justify-between px-3.5 rounded-xl font-medium text-sm transition-colors duration-200 ${
                  isActive
                    ? 'text-white font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    size={18}
                    className={`transition-transform duration-200 ${
                      isActive
                        ? 'text-white scale-110'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer */}
      <div className="px-3.5 py-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-slate-200/50 dark:border-slate-800/60 backdrop-blur-sm text-xs">
        <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Developed by
        </p>
        <a
          href="https://github.com/zoidabyte"
          target="_blank"
          rel="noopener noreferrer"
          className="font-bold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors duration-200 block mt-0.5 tracking-tight"
        >
          @zoidabyte
        </a>
      </div>
    </aside>
  );
};