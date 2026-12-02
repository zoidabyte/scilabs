import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList, Calendar, Package, Volume2, VolumeX } from 'lucide-react';
import { LoadingBadge, StudentSkeleton, useMinimumLoading } from '../components/LoadingUI';
import { installGlobalSfx, setSfxPrefs, useSfxPrefs } from '../lib/sfx';
import { BorrowTab } from './BorrowTab';
import { MyRequestsTab } from './MyRequestsTab';
import { ReserveTab } from './ReserveTab';
import { useBasket, useStudentData } from './hooks';
import { loadProfile, saveProfile } from './storage';
import type { RequestedItem, StudentProfile, StudentRequest } from './types';

type Tab = 'borrow' | 'reserve' | 'requests';

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const TABS: Array<{ id: Tab; label: string; icon: typeof Package }> = [
  { id: 'borrow', label: 'Borrow', icon: Package },
  { id: 'reserve', label: 'Reserve', icon: Calendar },
  { id: 'requests', label: 'Requests', icon: ClipboardList },
];

/** The page students reach from the QR code at /student. No sign-in, built for phones. */
export default function StudentApp() {
  const data = useStudentData();
  const basket = useBasket();
  const [tab, setTab] = useState<Tab>('borrow');
  const [profile, setProfile] = useState<StudentProfile>(loadProfile);
  const sound = useSfxPrefs();

  // True while the equipment list / requests are still coming in from the database
  const loading = useMinimumLoading(data.loading);

  useEffect(() => {
    document.title = 'Student · Pascian Laboratories';
  }, []);

  // Soft sounds for buttons and tabs (can be turned off with the speaker button in the header)
  useEffect(() => installGlobalSfx(), []);

  // Remember name, grade and section on this phone
  useEffect(() => {
    saveProfile(profile);
  }, [profile]);

  const switchTab = (next: Tab) => {
    setTab(next);
    window.scrollTo({ top: 0 });
  };

  const basketItems: RequestedItem[] = useMemo(
    () =>
      Object.entries(basket.qtyById)
        .flatMap(([id, qty]) => {
          const item = data.equipment.find((e) => e.id === id);
          return item ? [{ id, name: item.name, qty }] : [];
        })
        .sort((a, b) => collator.compare(a.name, b.name)),
    [basket.qtyById, data.equipment]
  );

  const handleSubmit = (request: StudentRequest, student: StudentProfile) => {
    data.submit(request);
    setProfile(student);
    basket.clear();
  };

  const handleProfileChange = (patch: Partial<StudentProfile>) => setProfile((p) => ({ ...p, ...patch }));

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-4 dark:border-slate-800 dark:bg-slate-950/95">
        <img
          src="/pascilogo.png"
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 object-contain"
        />
        <p className="min-w-0 flex-1 truncate text-base font-semibold text-slate-900 dark:text-white">
          Pascian Laboratories
        </p>
        <button
          type="button"
          aria-pressed={sound.enabled}
          aria-label={sound.enabled ? 'Sound effects on. Tap to mute' : 'Sound effects off. Tap to turn on'}
          onClick={() => setSfxPrefs({ enabled: !sound.enabled })}
          className="-mr-2 grid size-11 shrink-0 place-items-center rounded-xl text-slate-600 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          {sound.enabled ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}
        </button>
      </header>

      {/* All three screens stay mounted, so switching tabs never loses what you typed.
          While loading they are just hidden, and a skeleton shows in their place. */}
      <main className="px-4 pb-28 pt-5">
        {loading && <StudentSkeleton />}

        <section hidden={loading || tab !== 'borrow'} aria-label="Borrow apparatus">
          <BorrowTab
            equipment={data.equipment}
            basket={basket}
            basketItems={basketItems}
            profile={profile}
            onProfileChange={handleProfileChange}
            onSubmit={handleSubmit}
            onViewRequests={() => switchTab('requests')}
          />
        </section>

        <section hidden={loading || tab !== 'reserve'} aria-label="Reserve a laboratory">
          <ReserveTab
            getBusy={data.getBusy}
            basketItems={basketItems}
            profile={profile}
            onProfileChange={handleProfileChange}
            onSubmit={handleSubmit}
            onViewRequests={() => switchTab('requests')}
            onGoBorrow={() => switchTab('borrow')}
          />
        </section>

        <section hidden={loading || tab !== 'requests'} aria-label="My requests">
          <MyRequestsTab
            requests={data.requests}
            onBorrow={() => switchTab('borrow')}
            onReserve={() => switchTab('reserve')}
          />
        </section>
      </main>

      {/* Sits above the bottom nav bar */}
      <LoadingBadge show={loading} label="Loading…" bottomClass="bottom-20" />

      <nav
        aria-label="Student pages"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom,0px)] dark:border-slate-800 dark:bg-slate-950"
      >
        <div className="mx-auto grid h-16 max-w-md grid-cols-3">
          {TABS.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            const count = id === 'requests' ? data.requests.length : id === 'borrow' ? basket.count : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => switchTab(id)}
                aria-current={active ? 'page' : undefined}
                aria-label={count > 0 ? `${label}, ${count}` : label}
                className={`relative flex flex-col items-center justify-center gap-1 text-xs font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-500 ${
                  active
                    ? 'text-indigo-700 dark:text-indigo-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <span className="relative">
                  <Icon size={22} aria-hidden="true" />
                  {count > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -right-3.5 -top-2 min-w-5 rounded-full bg-indigo-600 px-1 text-center text-xs font-medium leading-5 tabular-nums text-white"
                    >
                      {count}
                    </span>
                  )}
                </span>
                {label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}