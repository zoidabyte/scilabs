import { useState } from 'react';
import { Menu, FlaskConical } from 'lucide-react';
import { Apparatus } from './components/pages/Apparatus';
import { LabSchedule } from './components/pages/LabSchedule';
import { History } from './components/pages/History';
import { Settings } from './components/pages/Settings';
import { Sidebar } from './components/Sidebar';
import type { NavPage } from './types';
import { initialEquipment, initialReservations, initialHistory } from './data/mockData';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('apparatus');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // index.html already applied the saved/system theme before first paint; just read it.
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );

  // Interactive mock state
  const [equipment, setEquipment] = useState(initialEquipment);
  const [reservations, setReservations] = useState(initialReservations);
  const [history] = useState(initialHistory);

  const getHeaderDetails = () => {
    switch (activePage) {
      case 'apparatus':
        return {
          title: 'Apparatus & Equipment',
          subtitle: 'Laboratory equipment inventory and management',
        };
      case 'schedule':
        return {
          title: 'Lab Schedule',
          subtitle: 'Manage laboratory reservations and schedules',
        };
      case 'history':
        return {
          title: 'Activity Logs',
          subtitle: 'Historical record of laboratory apparatus requests and status',
        };
      case 'settings':
        return {
          title: 'Settings',
          subtitle: 'Configure application preferences and themes',
        };
      default:
        return { title: activePage, subtitle: 'Science Department Control Panel' };
    }
  };

  const headerInfo = getHeaderDetails();

  return (
    // overflow-x-clip (not hidden) so the desktop sidebar's `sticky` keeps working
    <div className="flex min-h-screen relative overflow-x-clip">
      <div className="bg-ambient" />

      {/* Mobile drawer backdrop */}
      {isSidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-sm lg:hidden"
          onClick={() => setIsSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <main className="flex-1 min-w-0 z-10">
        {/* Mobile top bar */}
        <div className="lg:hidden sticky top-0 z-20 flex items-center gap-3 px-4 py-3 bg-white/95 dark:bg-slate-950/95 border-b border-slate-200/60 dark:border-slate-800/60">
          <button
            onClick={() => setIsSidebarOpen(true)}
            aria-label="Open menu"
            className="p-2 -ml-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-white text-sm">
            <FlaskConical size={18} className="text-indigo-600 dark:text-indigo-400" />
            Science Laboratories
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          <header className="mb-6 lg:mb-8 animate-fade-in-up">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {headerInfo.title}
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {headerInfo.subtitle}
            </p>
          </header>

          <div key={activePage} className="animate-fade-in-up">
            {activePage === 'apparatus' && <Apparatus equipment={equipment} setEquipment={setEquipment} />}
            {activePage === 'schedule' && <LabSchedule reservations={reservations} setReservations={setReservations} />}
            {activePage === 'history' && <History history={history} />}
            {activePage === 'settings' && <Settings theme={theme} setTheme={setTheme} />}
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;