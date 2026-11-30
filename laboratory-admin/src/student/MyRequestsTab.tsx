import React, { useState } from 'react';
import { formatClock, formatDayShort, toDateKey } from '../utils/schedule';
import { CANCEL_REASON, cancelRequest } from './cancel';
import { EditRequest } from './EditRequest';
import { SYNC_ENABLED } from './hooks';
import type { StudentRequest } from './types';
import { StatusLabel, TestModeNotice, btnPrimary, btnSecondary, card } from './ui';

const sentFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

interface MyRequestsTabProps {
  requests: StudentRequest[];
  onBorrow: () => void;
  onReserve: () => void;
}

export const MyRequestsTab: React.FC<MyRequestsTabProps> = ({ requests, onBorrow, onReserve }) => {
  const todayKey = toDateKey(new Date());

  const [editId, setEditId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const confirmCancel = async (id: string) => {
    setCancellingId(id);
    setCancelError(null);
    const ok = await cancelRequest(id);
    setCancellingId(null);
    setConfirmId(null);
    if (!ok) {
      setCancelError(
        'That request could not be cancelled. It may have just been answered, so reload the page and check its status.'
      );
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">My requests</h1>
        <p className="text-base text-slate-600 dark:text-slate-400">What you have asked for, newest first.</p>
      </div>

      {!SYNC_ENABLED && <TestModeNotice />}

      {cancelError && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-300">
          {cancelError}
        </p>
      )}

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
            const returnedAt = r.kind === 'borrow' && r.returnedAt ? new Date(r.returnedAt) : null;
            const overdue =
              r.kind === 'borrow' && r.status === 'Approved' && !r.returnedAt && r.neededOn < todayKey;
            const cancelled = r.status === 'Rejected' && r.rejectReason === CANCEL_REASON;
            const confirming = confirmId === r.id;
            const cancelling = cancellingId === r.id;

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
                  {cancelled ? (
                    <span className="shrink-0 text-sm font-medium text-slate-600 dark:text-slate-400">Cancelled</span>
                  ) : (
                    <StatusLabel status={r.status} />
                  )}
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

                {/* Why it was rejected, if the teacher left a reason */}
                {r.status === 'Rejected' && r.rejectReason && !cancelled && (
                  <p role="note" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-500/10 dark:text-red-300">
                    <span className="font-medium">Reason:</span> {r.rejectReason}
                  </p>
                )}

                {cancelled && (
                  <p className="text-sm text-slate-600 dark:text-slate-400">You cancelled this request.</p>
                )}

                {/* Return status for borrowed apparatus */}
                {r.kind === 'borrow' && r.status === 'Approved' && (
                  <>
                    {returnedAt && !Number.isNaN(returnedAt.getTime()) ? (
                      <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                        Returned {sentFmt.format(returnedAt)}
                      </p>
                    ) : overdue ? (
                      <p role="note" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-800 dark:bg-red-500/10 dark:text-red-300">
                        Overdue. Please return the apparatus to the laboratory.
                      </p>
                    ) : (
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Please return the apparatus to the laboratory after you use it.
                      </p>
                    )}
                  </>
                )}

                {/* Students can take back a request the admin hasn't answered yet */}
                {r.status === 'Pending' &&
                  (editId === r.id ? (
                    <EditRequest request={r} onClose={() => setEditId(null)} />
                  ) : confirming ? (
                    <div role="group" aria-label="Confirm cancelling this request" className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Cancel this request?</p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          disabled={cancelling}
                          className={btnSecondary}
                        >
                          Keep it
                        </button>
                        <button
                          type="button"
                          onClick={() => void confirmCancel(r.id)}
                          disabled={cancelling}
                          className={btnPrimary}
                        >
                          {cancelling ? 'Cancelling…' : 'Yes, cancel'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="-ml-3 flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditId(r.id);
                          setCancelError(null);
                        }}
                        className="h-11 rounded-lg px-3 text-base font-medium text-indigo-700 outline-none hover:bg-indigo-50 focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(r.id);
                          setCancelError(null);
                        }}
                        className="h-11 rounded-lg px-3 text-base font-medium text-red-700 outline-none hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500 dark:text-red-400 dark:hover:bg-red-500/10"
                      >
                        Cancel request
                      </button>
                    </div>
                  ))}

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
};