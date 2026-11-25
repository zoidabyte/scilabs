import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, CheckCircle, XCircle, Plus, Minus, FlaskConical, CalendarCheck } from 'lucide-react';
import { StatusBadge } from './StatusBadge';
import { usePresence } from '../hooks/usePresence';
import type { EquipmentItem, Reservation } from '../types';

interface ReservationModalProps {
  item: EquipmentItem | Reservation | null;
  type: 'equipment' | 'reservation';
  onClose: () => void;
  onUpdateStatus?: (id: string, newStatus: 'Approved' | 'Rejected') => void;
  onUpdateStock?: (id: string, amount: number) => void;
}

const EXIT_MS = 300;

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
              <div className="flex justify-between items-center gap-4 bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Status</span>
                <StatusBadge status={reservation.status} />
              </div>
              <div className="flex justify-between items-center gap-4 bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Student</span>
                <span className="font-bold text-slate-800 dark:text-slate-200 text-right">{reservation.studentName}</span>
              </div>
              <div className="flex justify-between items-center gap-4 bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Grade & Section</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">
                  {reservation.grade} - {reservation.section}
                </span>
              </div>
              <div className="flex justify-between items-center gap-4 bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Laboratory</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">{reservation.lab}</span>
              </div>
              <div className="flex justify-between items-center gap-4 bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Schedule</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300 text-right">
                  {reservation.date} ({reservation.timeSlot})
                </span>
              </div>
              <div className="flex justify-between items-center gap-4 bg-indigo-50/50 dark:bg-indigo-500/10 px-4 py-3 rounded-xl border border-indigo-100 dark:border-indigo-500/20">
                <span className="text-indigo-500 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider">
                  Requested Items
                </span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300 text-right">
                  {reservation.requestedApparatus}
                </span>
              </div>
            </div>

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
                onClick={() => {
                  onUpdateStatus?.(reservation.id, 'Rejected');
                  onClose();
                }}
                disabled={reservation.status === 'Rejected'}
                className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-rose-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/30 active:translate-y-0 active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:active:scale-100"
              >
                <XCircle size={18} /> Reject Request
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};