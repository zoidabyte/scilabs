import React, { useEffect } from 'react';
import { X, CheckCircle, XCircle, Plus, Minus, FlaskConical, CalendarCheck } from 'lucide-react';
import type { EquipmentItem, Reservation } from '../types';

interface ReservationModalProps {
  item: EquipmentItem | Reservation | null;
  type: 'equipment' | 'reservation';
  onClose: () => void;
  onUpdateStatus?: (id: string, newStatus: any) => void;
  onUpdateStock?: (id: string, amount: number) => void;
}

export const ReservationModal: React.FC<ReservationModalProps> = ({
  item,
  type,
  onClose,
  onUpdateStatus,
  onUpdateStock,
}) => {
  // Prevent body scrolling when modal is open
  useEffect(() => {
    if (item) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [item]);

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/40 dark:bg-slate-950/60 backdrop-blur-sm transition-all duration-300">
      
      {/* Click-away backdrop */}
      <div className="absolute inset-0" onClick={onClose} />

      {/* Modal Content */}
      <div className="relative w-full max-w-lg glass border border-white/60 dark:border-slate-700/60 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-indigo-500/10 animate-fade-in-up overflow-hidden">
        
        {/* Subtle background glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/20 rounded-full blur-[40px] pointer-events-none" />
        
        {/* Header */}
        <div className="relative flex items-start justify-between border-b border-slate-200/50 dark:border-slate-800/50 pb-5 mb-6">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 rounded-2xl">
              {type === 'equipment' ? <FlaskConical size={24} /> : <CalendarCheck size={24} />}
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {type === 'equipment' ? 'Equipment Manager' : 'Reservation Request'}
              </h2>
              <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 font-mono tracking-wider mt-1 uppercase">
                ID: {item.id}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100/80 dark:hover:text-slate-200 dark:hover:bg-slate-800/80 transition-all duration-200"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        {type === 'equipment' ? (
          <div className="relative space-y-6">
            {/* Equipment Info Grid */}
            <div className="grid grid-cols-2 gap-3 bg-slate-50/50 dark:bg-slate-800/30 p-1.5 rounded-2xl border border-slate-200/50 dark:border-slate-800/50">
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Name</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200 truncate">{(item as EquipmentItem).name}</p>
              </div>
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Category</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{(item as EquipmentItem).category}</p>
              </div>
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Stock</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  <span className="text-indigo-600 dark:text-indigo-400">{(item as EquipmentItem).available}</span> / {(item as EquipmentItem).total}
                </p>
              </div>
              <div className="bg-white/60 dark:bg-slate-900/60 p-4 rounded-xl">
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Condition</p>
                <p className="font-semibold text-indigo-600 dark:text-indigo-400">{(item as EquipmentItem).condition}</p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="space-y-3 pt-2">
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">Modify Stock Level</p>
              <div className="flex gap-3">
                <button 
                  onClick={() => onUpdateStock?.(item.id, 1)}
                  className="flex-1 py-3 px-4 bg-indigo-50 hover:bg-indigo-600 dark:bg-indigo-500/10 dark:hover:bg-indigo-600 text-indigo-600 hover:text-white dark:text-indigo-400 dark:hover:text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-lg hover:shadow-indigo-500/25 border border-transparent hover:border-indigo-500"
                >
                  <Plus size={16} /> Add Stock
                </button>
                <button 
                  onClick={() => onUpdateStock?.(item.id, -1)}
                  className="flex-1 py-3 px-4 bg-rose-50 hover:bg-rose-600 dark:bg-rose-500/10 dark:hover:bg-rose-600 text-rose-600 hover:text-white dark:text-rose-400 dark:hover:text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/25 border border-transparent hover:border-rose-500"
                >
                  <Minus size={16} /> Deduct Stock
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="relative space-y-6">
            {/* Reservation Info */}
            <div className="space-y-1 bg-slate-50/50 dark:bg-slate-800/30 p-2 rounded-2xl border border-slate-200/50 dark:border-slate-800/50">
              <div className="flex justify-between items-center bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Student</span>
                <span className="font-bold text-slate-800 dark:text-slate-200">{(item as Reservation).studentName}</span>
              </div>
              <div className="flex justify-between items-center bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Grade & Section</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">{(item as Reservation).grade} - {(item as Reservation).section}</span>
              </div>
              <div className="flex justify-between items-center bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Laboratory</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">{(item as Reservation).lab}</span>
              </div>
              <div className="flex justify-between items-center bg-white/60 dark:bg-slate-900/60 px-4 py-3 rounded-xl">
                <span className="text-slate-400 text-xs font-semibold">Schedule</span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">{(item as Reservation).date} ({(item as Reservation).timeSlot})</span>
              </div>
              <div className="flex justify-between items-center bg-indigo-50/50 dark:bg-indigo-500/10 px-4 py-3 rounded-xl border border-indigo-100 dark:border-indigo-500/20">
                <span className="text-indigo-500 dark:text-indigo-400 text-xs font-bold uppercase tracking-wider">Requested Items</span>
                <span className="font-bold text-indigo-700 dark:text-indigo-300">{(item as Reservation).requestedApparatus}</span>
              </div>
            </div>

            {/* Admin Decision Actions */}
            <div className="flex gap-3 pt-2">
              <button 
                onClick={() => { onUpdateStatus?.(item.id, 'Approved'); onClose(); }}
                className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-emerald-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-emerald-500/30"
              >
                <CheckCircle size={18} /> Approve Request
              </button>
              <button 
                onClick={() => { onUpdateStatus?.(item.id, 'Rejected'); onClose(); }}
                className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-300 ease-smooth shadow-md shadow-rose-500/20 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-rose-500/30"
              >
                <XCircle size={18} /> Reject Request
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};