import React, { useEffect } from 'react';
import { LayoutGrid, Calendar, History, Settings, FlaskConical, X } from 'lucide-react';
import type { NavPage } from '../types';

interface SidebarProps {
  activePage: NavPage;
  setActivePage: (page: NavPage) => void;
  isOpen: boolean;
  onClose: () => void;
  /** Number bubbles next to a page, like pending requests. Hidden when 0 or missing. */
  badges?: Partial<Record<NavPage, number>>;
}

const navItems = [
  { id: 'apparatus' as NavPage, label: 'Apparatus', icon: LayoutGrid },
  { id: 'schedule' as NavPage, label: 'Lab Schedule', icon: Calendar },
  { id: 'history' as NavPage, label: 'History', icon: History },
  { id: 'settings' as NavPage, label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({ activePage, setActivePage, isOpen, onClose, badges = {} }) => {
  const activeIndex = navItems.findIndex((item) => item.id === activePage);

  // Escape closes the mobile drawer
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    onClose();
  };

  return (
    <aside
      aria-label="Main navigation"
      className={`fixed inset-y-0 left-0 z-40 w-64 flex flex-col justify-between p-4 border-r border-slate-200/50 dark:border-slate-800/50 bg-white/95 dark:bg-slate-900/95 transition-transform duration-300 ease-smooth lg:sticky lg:top-0 lg:z-20 lg:h-dvh lg:shrink-0 lg:translate-x-0 lg:bg-white/90 dark:lg:bg-slate-900/90 ${
        isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
      }`}
    >
      <div>
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-3 py-4 mb-6 border-b border-slate-200/60 dark:border-slate-800/60">
          <div className="p-2.5 bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-xl shadow-lg shadow-indigo-500/25 ring-1 ring-white/20">
            <FlaskConical size={22} />
          </div>
          <div className="flex-1">
            <h1 className="font-bold text-slate-900 dark:text-white text-base tracking-tight leading-tight">
              Science
            </h1>
            <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 tracking-wide">
              Laboratories
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close menu"
            className="lg:hidden p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 dark:hover:text-slate-200 dark:hover:bg-slate-800/80 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation with sliding active pill */}
        <nav className="relative space-y-1.5">
          <div
            className="absolute left-0 right-0 h-11 bg-indigo-600 rounded-xl shadow-md shadow-indigo-500/25 transition-transform duration-300 ease-smooth pointer-events-none"
            style={{ transform: `translateY(${activeIndex * 50}px)` }} // h-11 (44px) + space-y-1.5 (6px)
          />

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            const count = badges[item.id] ?? 0;
            return (
              <button
                key={item.id}
                onClick={() => handleNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={count > 0 ? `${item.label}, ${count} pending` : undefined}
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
                      isActive ? 'text-white scale-110' : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>

                {count > 0 ? (
                  <span
                    aria-hidden="true"
                    className={`inline-grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[11px] font-semibold leading-none tabular-nums ${
                      isActive ? 'bg-white text-indigo-700' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {count > 99 ? '99+' : count}
                  </span>
                ) : (
                  isActive && <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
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