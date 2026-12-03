import { useEffect, useRef, useState } from 'react';
import { Menu } from 'lucide-react';
import type { User } from 'firebase/auth';
import { Apparatus } from './components/pages/Apparatus';
import { LabSchedule } from './components/pages/LabSchedule';
import { History } from './components/pages/History';
import { Settings } from './components/pages/Settings';
import { Sidebar } from './components/Sidebar';
import { AuthGate, SetupNotice } from './components/AuthGate';
import { SeedPrompt } from './components/SeedPrompt';
import {
  LoadingBadge,
  MobileTopBarSkeleton,
  PageHeaderSkeleton,
  PageSkeleton,
  SidebarSkeleton,
  useMinimumLoading,
} from './components/LoadingUI';
import { isPermissionDenied } from './lib/errors';
import { firebaseReady, missingFirebaseEnv } from './lib/firebase.ts';
import { installGlobalSfx, playSfx } from './lib/sfx';
import { signOutUser } from './hooks/useAdminSession';
import { useLabData } from './hooks/useLabData';
import type { NavPage } from './types';
import { Analytics } from "@vercel/analytics/react";

function AdminApp({ user }: { user: User }) {
  const [activePage, setActivePage] = useState<NavPage>('apparatus');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // index.html already applied the saved/system theme before first paint; just read it.
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light'
  );

  // Live data from the Realtime Database. The setters work like useState setters,
  // but write the changes to the database instead of local state.
  const {
    equipment,
    setEquipment,
    reservations,
    setReservations,
    history,
    blocks,
    addBlock,
    removeBlock,
    updateBorrowStatus,
    markReturned,
    recordReplacement,
    resolveReplacement,
    loading,
    error,
    writeError,
    clearWriteError,
  } = useLabData();

  // Keeps the skeleton visible for at least 2 seconds, so it doesn't just flash
  const showLoading = useMinimumLoading(loading);

  // Soft sounds for buttons, tabs and switches (turn them off under Settings)
  useEffect(() => installGlobalSfx(), []);

  // A chime when a new request arrives while this page is open
  const pendingCount = history.filter((h) => h.status === 'Pending').length;
  const lastPending = useRef<number | null>(null);
  useEffect(() => {
    if (loading) return;
    if (lastPending.current !== null && pendingCount > lastPending.current) playSfx('notify');
    lastPending.current = pendingCount;
  }, [pendingCount, loading]);

  // A low sound when something couldn't be saved
  useEffect(() => {
    if (writeError) playSfx('error');
  }, [writeError]);

  // Number bubbles in the sidebar: requests waiting for an answer
  const badges: Partial<Record<NavPage, number>> = {
    schedule: reservations.filter((r) => r.status === 'Pending').length,
    history: history.filter((h) => h.status === 'Pending').length,
  };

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
          subtitle: 'Configure application preferences and your account',
        };
      default:
        return { title: activePage, subtitle: 'Science Department Control Panel' };
    }
  };

  const headerInfo = getHeaderDetails();

  const renderBody = () => {
    // Settings never needs the lab data, so it always works (even to sign out of a broken state).
    if (activePage === 'settings') {
      return <Settings theme={theme} setTheme={setTheme} userEmail={user.email} onSignOut={() => void signOutUser()} />;
    }

    if (error) {
      const denied = isPermissionDenied(error);
      return (
        <section role="alert" className="surface-frame mx-auto max-w-lg p-6 sm:p-8">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            We couldn’t load the lab data
          </h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            {denied
              ? 'Your account isn’t allowed to read the database. Check that the rules are published and that your user ID is listed under admins.'
              : 'Check your connection and reload the page.'}
          </p>
        </section>
      );
    }

    if (equipment.length === 0) return <SeedPrompt />;

    return (
      <>
        {activePage === 'apparatus' && <Apparatus equipment={equipment} setEquipment={setEquipment} />}
        {activePage === 'schedule' && (
          <LabSchedule
            reservations={reservations}
            setReservations={setReservations}
            blocks={blocks}
            onAddBlock={addBlock}
            onRemoveBlock={removeBlock}
          />
        )}
        {activePage === 'history' && (
          <History
            history={history}
            onBorrowStatus={updateBorrowStatus}
            onReturned={markReturned}
            onRecordReplacement={recordReplacement}
            onResolveReplacement={resolveReplacement}
          />
        )}
      </>
    );
  };

  // While the first load is going on, the WHOLE screen is skeletons:
  // sidebar, top bar, page title and content. (If loading fails, the normal screen shows the error.)
  if (showLoading && !error) {
    return (
      <div className="flex min-h-screen relative overflow-x-clip">
        <div className="bg-ambient" />
        <SidebarSkeleton />
        <main className="flex-1 min-w-0 z-10">
          <MobileTopBarSkeleton />
          <div className="p-4 sm:p-6 lg:p-8">
            <PageHeaderSkeleton />
            <PageSkeleton page={activePage} />
          </div>
        </main>
        <LoadingBadge show label="Syncing lab data…" />
      </div>
    );
  }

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
        badges={badges}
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
            <img src="/pascilogo.png" alt="" width={28} height={28} className="h-7 w-7 object-contain" />
            Pascian Laboratories
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          {writeError && (
            <div
              role="alert"
              className="mb-4 flex items-start justify-between gap-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-900 ring-1 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-200 dark:ring-rose-400/30"
            >
              <p>{writeError}</p>
              <button
                type="button"
                onClick={clearWriteError}
                className="-my-2 min-h-11 shrink-0 rounded-md px-3 font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-rose-500"
              >
                Dismiss
              </button>
            </div>
          )}

          <header className="mb-6 lg:mb-8 animate-fade-in-up">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {headerInfo.title}
            </h1>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
              {headerInfo.subtitle}
            </p>
          </header>

          <div key={activePage} className="animate-fade-in-up">
            {renderBody()}
          </div>
        </div>
      </main>
    </div>
  );
}

export function App() {
  if (!firebaseReady) return <SetupNotice missing={missingFirebaseEnv} />;
  return <AuthGate>{(user) => <AdminApp user={user} />}</AuthGate>;
}

export default App;