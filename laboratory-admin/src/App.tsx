import { useState, useEffect } from 'react';
import { Apparatus } from './components/pages/Apparatus';
import { LabSchedule } from './components/pages/LabSchedule';
import { History } from './components/pages/History';
import { Settings } from './components/pages/Settings';
import { Sidebar } from './components/Sidebar';
import type { NavPage } from './types'; 
import { initialEquipment, initialReservations, initialHistory } from './data/mockData';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('apparatus');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Interactive Mock States
  const [equipment, setEquipment] = useState(initialEquipment);
  const [reservations, setReservations] = useState(initialReservations);
  const [history] = useState(initialHistory);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === 'dark') document.documentElement.classList.add('dark');
    }
  }, []);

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
    <div className="flex min-h-screen relative overflow-x-hidden">
      {/* Drifting Ambient Background Glow */}
      <div className="bg-ambient" />

      <Sidebar activePage={activePage} setActivePage={setActivePage} />

      <main className="flex-1 p-8 overflow-y-auto z-10">
        <header className="mb-8 animate-fade-in-up">
          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white capitalize">
            {headerInfo.title}
          </h1>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
            {headerInfo.subtitle}
          </p>
        </header>

        <div className="animate-fade-in-up">
          {activePage === 'apparatus' && <Apparatus equipment={equipment} setEquipment={setEquipment} />}
          {activePage === 'schedule' && <LabSchedule reservations={reservations} setReservations={setReservations} />}
          {activePage === 'history' && <History history={history} />}
          {activePage === 'settings' && <Settings theme={theme} setTheme={setTheme} />}
        </div>
      </main>
    </div>
  );
}

export default App;