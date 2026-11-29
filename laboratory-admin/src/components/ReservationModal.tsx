import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, XCircle, Plus, Minus, FlaskConical, CalendarCheck } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { usePresence } from '../hooks/usePresence';
import type { EquipmentItem, Reservation } from '../types';

interface ReservationModalProps {
  item: EquipmentItem | Reservation | null;
  type: 'equipment' | 'reservation';
  onClose: () => void;
  /** `reason` is only sent when rejecting, and only if the admin typed one. */
  onUpdateStatus?: (id: string, newStatus: 'Approved' | 'Rejected', reason?: string) => void;
  onUpdateStock?: (id: string, amount: number) => void;
}

const EXIT_MS = 300;
const MAX_REASON = 200;

const sentFmt = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const rowClass = 'bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl';
const labelClass = 'text-slate-400 text-xs font-semibold';

/** One label + value line, for short values. */
const InfoRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className={`flex justify-between items-center gap-4 ${rowClass}`}>
    <span className={labelClass}>{label}</span>
    <span className="font-semibold text-slate-700 dark:text-slate-300 text-right break-words min-w-0">{children}</span>
  </div>
);

/** Label on top, content below, for longer values and lists. */
const InfoBlock: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className={`space-y-1.5 ${rowClass}`}>
    <span className={`block ${labelClass}`}>{label}</span>
    <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 break-words">{children}</div>
  </div>
);

export const ReservationModal: React.FC<ReservationModalProps> = ({
  item,
  type,
  onClose,
  onUpdateStatus,
  onUpdateStock,
}) => {
  const isOpen = item !== null;
  const { mounted, visible } = usePresence(isOpen, EXIT_MS);

  // Remember the last item so the modal keeps its content while fading out
  const lastItemRef = useRef<EquipmentItem | Reservation | null>(null);
  if (item) lastItemRef.current = item;
  const displayed = item ?? lastItemRef.current;

  // Reject flow: first click on "Reject" asks for an optional reason
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  // Start fresh whenever a different request opens, or the modal closes
  const displayedId = displayed?.id;
  useEffect(() => {
    setRejecting(false);
    setReason('');
  }, [displayedId, isOpen]);

  // Lock page scroll + close on Escape while open
  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!mounted || !displayed) return null;

  const equipment = type === 'equipment' ? (displayed as EquipmentItem) : null;
  const reservation = type === 'reservation' ? (displayed as Reservation) : null;

  const sentAt = reservation?.createdAt ? new Date(reservation.createdAt) : null;
  const hasSentAt = sentAt !== null && !Number.isNaN(sentAt.getTime());

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={type === 'equipment' ? 'Equipment manager' : 'Reservation request'}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/50 dark:bg-slate-950/70 transition-opacity duration-300 ease-smooth ${
        visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Click-away backdrop */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal panel */}
      <div
        className={`relative w-full max-w-lg max-h-[90vh] overflow-x-hidden overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-indigo-500/10 transition-all duration-300 ease-smooth ${
          visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-3 scale-95'
        }`}
      >
        {/* Subtle background glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/20 rounded-full blur-[40px] pointer-events-none" />

        {/* Header */}
        <div className="relative flex items-start justify-between gap-3 border-b border-slate-200/50 dark:border-slate-800/50 pb-5 mb-6">
          <div className="flex items-center gap-4 min-w-0">
            <div className="p-3 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-2xl shrink-0">
              {type === 'equipment' ? <FlaskConical size={24} /> : <CalendarCheck size={24} />}
            </div>
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {type === 'equipment' ? 'Equipment Manager' : 'Reservation Request'}
              </h2>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 font-mono tracking-wider mt-1 uppercase truncate">
                ID: {displayed.id}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 dark:hover:text-slate-200 dark:hover:bg-slate-800/80 active:scale-90 transition-all duration-200 shrink-0"
          >
            <X size={20} />
          </button>
        </div>

        {/* EQUIPMENT VIEW */}
        {equipment && (
          <div className="relative space-y-6">
            <div className="grid grid-cols-2 gap-3 bg-slate-50/50 dark:bg-slate-800/30 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50">
              <div className="col-span-2 bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Name</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 break-words">{equipment.name}</p>
              </div>
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Category</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{equipment.category}</p>
              </div>
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Stock</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  <span className="text-indigo-600 dark:text-indigo-400">{equipment.available}</span> / {equipment.total}
                </p>
              </div>
              <div className="col-span-2 bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Condition</p>
                <StatusBadge status={equipment.condition} />
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">Modify Stock Level</p>
              <div className="flex gap-3">
                <button
                  onClick={() => onUpdateStock?.(equipment.id, 1)}
                  disabled={equipment.available >= equipment.total}
                  className="flex-1 py-3 px-4 bg-indigo-50 hover:bg-indigo-600 dark:bg-indigo-500/10 dark:hover:bg-indigo-600 text-indigo-600 hover:text-white dark:text-indigo-400 dark:hover:text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/25 active:translate-y-0 active:scale-[0.97] border border-transparent hover:border-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:hover:bg-indigo-50 disabled:hover:text-indigo-600 disabled:active:scale-100"
                >
                  <Plus size={16} /> Add Stock
                </button>
                <button
                  onClick={() => onUpdateStock?.(equipment.id, -1)}
                  disabled={equipment.available <= 0}
                  className="flex-1 py-3 px-4 bg-rose-50 hover:bg-rose-600 dark:bg-rose-500/10 dark:hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/25 active:translate-y-0 active:scale-[0.97] border border-transparent hover:border-rose-500 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:shadow-none disabled:hover:bg-rose-50 disabled:hover:text-rose-600 disabled:active:scale-100"
                >
                  <Minus size={16} /> Deduct Stock
                </button>
              </div>
            </div>
          </div>
        )}

        {/* RESERVATION VIEW */}
        {reservation && (
          <div className="relative space-y-6">
            <div className="space-y-1 bg-slate-50/50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/50 dark:border-slate-800/50">
              <div className={`flex justify-between items-center gap-4 ${rowClass}`}>
                <span className={labelClass}>Status</span>
                <StatusBadge status={reservation.status} />
              </div>

              {reservation.status === 'Rejected' && reservation.rejectReason && (
                <InfoBlock label="Reason for rejection">{reservation.rejectReason}</InfoBlock>
              )}

              <InfoRow label="Student">
                <span className="font-bold text-slate-800 dark:text-slate-200">{reservation.studentName}</span>
              </InfoRow>
              <InfoRow label="Grade & Section">
                {reservation.grade} - {reservation.section}
              </InfoRow>
              <InfoRow label="Laboratory">{reservation.lab}</InfoRow>
              <InfoRow label="Schedule">
                {reservation.date} ({reservation.timeSlot})
              </InfoRow>

              {reservation.purpose && <InfoBlock label="Purpose">{reservation.purpose}</InfoBlock>}

              {reservation.researchCodename && (
                <InfoRow label="Research">{reservation.researchCodename}</InfoRow>
              )}

              {reservation.additionalStudents && reservation.additionalStudents.length > 0 && (
                <InfoBlock label={`Other students (${reservation.additionalStudents.length})`}>
                  <ul className="space-y-1">
                    {reservation.additionalStudents.map((s, i) => (
                      <li key={`${s.name}-${i}`} className="flex justify-between gap-3">
                        <span className="min-w-0">{s.name}</span>
                        <span className="shrink-0 font-medium text-slate-500 dark:text-slate-400">
                          {s.grade} - {s.section}
                        </span>
                      </li>
                    ))}
                  </ul>
                </InfoBlock>
              )}

              <div className="space-y-1.5 bg-indigo-50/50 dark:bg-indigo-500/10 px-4 py-3 rounded-xl border border-indigo-100 dark:border-indigo-500/20">
                <span className="block text-indigo-500 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider">
                  Requested Items
                </span>
                {reservation.items && reservation.items.length > 0 ? (
                  <ul className="space-y-1 text-sm font-bold text-indigo-700 dark:text-indigo-300">
                    {reservation.items.map((it, i) => (
                      <li key={`${it.name}-${i}`} className="flex justify-between gap-3">
                        <span className="min-w-0 break-words">{it.name}</span>
                        <span className="shrink-0 tabular-nums">× {it.qty}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm font-bold text-indigo-700 dark:text-indigo-300 break-words">
                    {reservation.requestedApparatus}
                  </p>
                )}
              </div>

              {hasSentAt && sentAt && <InfoRow label="Sent">{sentFmt.format(sentAt)}</InfoRow>}
            </div>

            {rejecting ? (
              /* Step 2 of rejecting: optional reason the student will see */
              <div className="space-y-3 pt-2">
                <label
                  htmlFor="reject-reason"
                  className="block text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1"
                >
                  Reason (optional, the student will see this)
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  maxLength={MAX_REASON}
                  autoFocus
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. The laboratory is being cleaned that day"
                  className="w-full resize-none rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                />
                <p className="text-right text-xs tabular-nums text-slate-400">
                  {reason.length}/{MAX_REASON}
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setRejecting(false)}
                    className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs transition-all duration-300 ease-smooth active:scale-[0.97]"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateStatus?.(reservation.id, 'Rejected', reason.trim() || undefined);
                      onClose();
                    }}
                    className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-rose-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/30 active:translate-y-0 active:scale-[0.97]"
                  >
                    <XCircle size={18} /> Confirm Reject
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    onUpdateStatus?.(reservation.id, 'Approved');
                    onClose();
                  }}
                  disabled={reservation.status === 'Approved'}
                  className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-emerald-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-500/30 active:translate-y-0 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100"
                >
                  <CheckCircle size={18} /> Approve Request
                </button>
                <button
                  onClick={() => setRejecting(true)}
                  disabled={reservation.status === 'Rejected'}
                  className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-rose-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/30 active:translate-y-0 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100"
                >
                  <XCircle size={18} /> Reject Request
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};