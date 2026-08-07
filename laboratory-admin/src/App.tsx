import { useState, useEffect } from 'react';
import { Apparatus } from './components/pages/Apparatus';
import { LabSchedule } from './components/pages/LabSchedule';
import { History } from './components/pages/History';
import { Settings } from './components/pages/Settings';
import { Sidebar } from './components/Sidebar';import { type NavPage } from './types'; 
import { initialEquipment, initialReservations, initialHistory } from './data/mockData';

export function App() {
  const [activePage, setActivePage] = useState<NavPage>('apparatus');
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Interactive Mock States
  const [equipment, setEquipment] = useState(initialEquipment);
  const [reservations, setReservations] = useState(initialReservations);
  const [history, setHistory] = useState(initialHistory); // <-- ADDED: Created history state

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
      setTheme(savedTheme);
      if (savedTheme === 'dark') document.documentElement.classList.add('dark');
    }
  }, []);

  return (
    <div className="flex min-h-screen">
      <Sidebar activePage={activePage} setActivePage={setActivePage} />

      <main className="flex-1 p-8 overflow-y-auto">
        <header className="mb-8">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white capitalize">
            {activePage === 'apparatus' ? 'Apparatus & Equipment' : activePage}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Pascian TLE-ICT Department Laboratory Control Panel
          </p>
        </header>

        {activePage === 'apparatus' && <Apparatus equipment={equipment} setEquipment={setEquipment} />}
        {activePage === 'schedule' && <LabSchedule reservations={reservations} setReservations={setReservations} />}
        {activePage === 'history' && <History history={history} />}
        {activePage === 'settings' && <Settings theme={theme} setTheme={setTheme} />}
      </main>
    </div>
  );
}

export default App;