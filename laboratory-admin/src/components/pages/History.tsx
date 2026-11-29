import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ClipboardList, Undo2, X } from 'lucide-react';
import { GlassCard } from '../GlassCard';
import { StatusBadge } from '../StatusBadge';
import type { HistoryRecord } from '../../types';

interface HistoryProps {
  history: HistoryRecord[];
  /** Approve or reject a student's borrow request. A rejection can carry a reason. */
  onBorrowStatus: (id: string, status: 'Approved' | 'Rejected', reason?: string) => Promise<void>;
  /** The borrowed apparatus was handed back. */
  onReturned: (id: string) => Promise<void>;
}

type HistoryFilter = HistoryRecord['status'];
const tabs: HistoryFilter[] = ['Overdue', 'Scheduled', 'Ongoing', 'Pending', 'Already Done'];

const MAX_REASON = 200;

// "2026-08-07 08:30 AM" -> timestamp, so sorting works across AM/PM
const toTime = (s: string): number => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 0;
  let hours = Number(m[4]) % 12;
  if (m[6].toUpperCase() === 'PM') hours += 12;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hours, Number(m[5])).getTime();
};

/** Open on what needs attention: Overdue, then Pending, otherwise the first tab that has records. */
const pickStartTab = (history: HistoryRecord[]): HistoryFilter => {
  if (history.some((h) => h.status === 'Overdue')) return 'Overdue';
  if (history.some((h) => h.status === 'Pending')) return 'Pending';
  return tabs.find((tab) => history.some((h) => h.status === tab)) ?? 'Scheduled';
};

const smallBtn =
  'inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold outline-none transition-[background-color,transform,opacity] duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50';

/* ---------- Reject with an optional reason ---------- */

interface RejectDialogProps {
  record: HistoryRecord;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

const RejectDialog: React.FC<RejectDialogProps> = ({ record, onCancel, onConfirm }) => {
  const [reason, setReason] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Reject request"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 dark:bg-slate-950/70 sm:p-6"
    >
      <div className="absolute inset-0" onClick={onCancel} />
      <div className="relative w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl shadow-indigo-500/10 dark:border-slate-700 dark:bg-slate-900">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Reject this request?</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {record.studentName} · {record.requestedItems}
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="history-reject-reason" className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Reason <span className="font-normal">(optional, the student will see this)</span>
          </label>
          <textarea
            id="history-reject-reason"
            rows={3}
            maxLength={MAX_REASON}
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. That apparatus is under maintenance"
            className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
          />
          <p className="text-right text-xs tabular-nums text-slate-400">
            {reason.length}/{MAX_REASON}
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="h-11 flex-1 rounded-xl bg-slate-100 text-sm font-bold text-slate-700 transition hover:bg-slate-200 active:scale-[0.98] dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(reason.trim())}
            className="h-11 flex-1 rounded-xl bg-rose-500 text-sm font-bold text-white shadow-md shadow-rose-500/20 transition hover:bg-rose-600 active:scale-[0.98]"
          >
            Confirm reject
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

/* ---------- Page ---------- */

export const History: React.FC<HistoryProps> = ({ history, onBorrowStatus, onReturned }) => {
  const [filter, setFilter] = useState<HistoryFilter>(() => pickStartTab(history));
  const [rejecting, setRejecting] = useState<HistoryRecord | null>(null);
  const [confirmReturnId, setConfirmReturnId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const counts = Object.fromEntries(tabs.map((t) => [t, history.filter((h) => h.status === t).length])) as Record<
    HistoryFilter,
    number
  >;

  // The Overdue tab only appears when something is overdue (or you're looking at it)
  const visibleTabs = tabs.filter((t) => t !== 'Overdue' || counts.Overdue > 0 || filter === 'Overdue');

  const filteredHistory = history
    .filter((h) => h.status === filter)
    .sort((a, b) => toTime(b.dateTime) - toTime(a.dateTime)); // newest first

  const run = async (id: string, task: () => Promise<void>) => {
    setBusyId(id);
    try {
      await task();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <GlassCard className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <h2 className="font-bold text-slate-900 dark:text-white text-lg">Activity Logs</h2>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {visibleTabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                filter === tab
                  ? tab === 'Overdue'
                    ? 'bg-rose-600 text-white'
                    : 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              {tab} <span className="opacity-70">({counts[tab]})</span>
            </button>
          ))}
        </div>
      </div>

      {filteredHistory.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                <th className="pb-3 font-semibold">DATE / TIME</th>
                <th className="pb-3 font-semibold">STUDENT INFO</th>
                <th className="pb-3 font-semibold">REQUESTED ITEMS</th>
                <th className="pb-3 font-semibold text-right">STATUS</th>
                <th className="pb-3 font-semibold text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.map((item) => {
                const isBorrow = item.source === 'borrow';
                const busy = busyId === item.id;
                return (
                  <tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                    <td className="py-3.5 pr-4 text-slate-600 dark:text-slate-400 font-mono whitespace-nowrap">
                      {item.dateTime}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-bold text-slate-800 dark:text-slate-200">{item.studentName}</p>
                      <p className="text-[11px] text-slate-400">{item.studentInfo}</p>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-700 dark:text-slate-300 font-medium">
                      {item.requestedItems}
                      {item.note && (
                        <p
                          className={`mt-1 text-[11px] font-normal ${
                            item.status === 'Overdue'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {item.note}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-right">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="py-3.5 text-right">
                      {/* Only student borrow requests can be handled here; lab requests are handled in Lab Schedule */}
                      {isBorrow && item.requestStatus === 'Pending' && (
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => run(item.id, () => onBorrowStatus(item.id, 'Approved'))}
                            className={`${smallBtn} bg-emerald-500 text-white hover:bg-emerald-600`}
                          >
                            <Check size={14} aria-hidden="true" /> {busy ? 'Saving…' : 'Approve'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRejecting(item)}
                            className={`${smallBtn} bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:hover:bg-rose-500/20`}
                          >
                            <X size={14} aria-hidden="true" /> Reject
                          </button>
                        </div>
                      )}

                      {isBorrow && item.requestStatus === 'Approved' && !item.returned && (
                        <>
                          {confirmReturnId === item.id ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                All items back?
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  run(item.id, async () => {
                                    await onReturned(item.id);
                                    setConfirmReturnId(null);
                                  })
                                }
                                className={`${smallBtn} bg-indigo-600 text-white hover:bg-indigo-700`}
                              >
                                {busy ? 'Saving…' : 'Yes'}
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => setConfirmReturnId(null)}
                                className={`${smallBtn} bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700`}
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmReturnId(item.id)}
                              className={`${smallBtn} bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:hover:bg-indigo-500/20`}
                            >
                              <Undo2 size={14} aria-hidden="true" /> Mark returned
                            </button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="py-14 flex flex-col items-center justify-center text-center">
          <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center mb-3 text-slate-400">
            <ClipboardList size={24} />
          </div>
          <p className="text-slate-800 dark:text-slate-200 font-bold text-sm">No records here yet</p>
          <p className="text-slate-400 text-xs mt-1">Nothing is marked "{filter}" right now.</p>
        </div>
      )}

      {rejecting && (
        <RejectDialog
          record={rejecting}
          onCancel={() => setRejecting(null)}
          onConfirm={(reason) => {
            const target = rejecting;
            setRejecting(null);
            void run(target.id, () => onBorrowStatus(target.id, 'Rejected', reason || undefined));
          }}
        />
      )}
    </GlassCard>
  );
};