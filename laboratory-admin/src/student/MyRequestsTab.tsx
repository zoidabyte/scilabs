import React from 'react';
import { formatClock, formatDayShort } from '../utils/schedule';
import { SYNC_ENABLED } from './hooks';
import type { StudentRequest } from './types';
import { StatusLabel, TestModeNotice, btnPrimary, btnSecondary, card } from './ui';

const sentFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

interface MyRequestsTabProps {
  requests: StudentRequest[];
  onBorrow: () => void;
  onReserve: () => void;
}

export const MyRequestsTab: React.FC<MyRequestsTabProps> = ({ requests, onBorrow, onReserve }) => (
  <div className="space-y-4">
    <div className="space-y-1">
      <h1 className="text-xl font-semibold tracking-tight">My requests</h1>
      <p className="text-base text-slate-600 dark:text-slate-400">What you have asked for, newest first.</p>
    </div>

    {!SYNC_ENABLED && <TestModeNotice />}

    {requests.length === 0 ? (
      <section className={`${card} space-y-4 py-8 text-center`}>
        <div className="space-y-1">
          <p className="text-base font-medium text-slate-900 dark:text-slate-100">No requests yet</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            When you borrow apparatus or reserve a laboratory, it shows up here.
          </p>
        </div>
        <div className="grid gap-3">
          <button type="button" onClick={onBorrow} className={btnPrimary}>
            Borrow apparatus
          </button>
          <button type="button" onClick={onReserve} className={btnSecondary}>
            Reserve a laboratory
          </button>
        </div>
      </section>
    ) : (
      <ul className="space-y-3">
        {requests.map((r) => {
          const sent = new Date(r.createdAt);
          return (
            <li key={r.id} className={`${card} space-y-3`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                    {r.kind === 'lab' ? r.lab : 'Borrowed apparatus'}
                  </p>
                  <p className="text-sm tabular-nums text-slate-600 dark:text-slate-400">
                    {r.kind === 'lab'
                      ? `${formatDayShort(r.date)} · ${formatClock(r.start)} – ${formatClock(r.end)}`
                      : `Needed ${formatDayShort(r.neededOn)}`}
                  </p>
                </div>
                <StatusLabel status={r.status} />
              </div>

              {r.items.length > 0 && (
                <ul className="space-y-1">
                  {r.items.map((i) => (
                    <li key={i.id} className="flex justify-between gap-3 text-sm text-slate-800 dark:text-slate-200">
                      <span className="min-w-0">{i.name}</span>
                      <span className="shrink-0 tabular-nums text-slate-600 dark:text-slate-400">× {i.qty}</span>
                    </li>
                  ))}
                </ul>
              )}

              <p className="text-sm text-slate-700 dark:text-slate-300">{r.purpose}</p>
              <p className="text-xs tabular-nums text-slate-600 dark:text-slate-400">
                Reference {r.id} · Sent {sentFmt.format(sent)}
              </p>
            </li>
          );
        })}
      </ul>
    )}
  </div>
);