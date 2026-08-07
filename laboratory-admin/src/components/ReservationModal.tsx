import React from 'react';
import { X, CheckCircle, XCircle, AlertCircle } from 'lucide-react';
import { EquipmentItem, Reservation } from '../types';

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
  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {type === 'equipment' ? 'Equipment Management' : 'Reservation Details'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">ID: {item.id}</p>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        {type === 'equipment' ? (
          <div className="space-y-4 text-sm">
            {/* Equipment Info */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
              <div>
                <p className="text-xs text-slate-400">Name</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{(item as EquipmentItem).name}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Category</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{(item as EquipmentItem).category}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Stock (Available / Total)</p>
                <p className="font-semibold text-slate-800 dark:text-slate-200">{(item as EquipmentItem).available} / {(item as EquipmentItem).total}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Condition</p>
                <p className="font-semibold text-indigo-600 dark:text-indigo-400">{(item as EquipmentItem).condition}</p>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2 pt-2">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Stock Actions</p>
              <div className="flex gap-2">
                <button 
                  onClick={() => onUpdateStock?.(item.id, 1)}
                  className="flex-1 py-2 px-3 bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 font-semibold rounded-xl text-xs hover:bg-indigo-100 transition"
                >
                  + Add Stock
                </button>
                <button 
                  onClick={() => onUpdateStock?.(item.id, -1)}
                  className="flex-1 py-2 px-3 bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-300 font-semibold rounded-xl text-xs hover:bg-rose-100 transition"
                >
                  - Deduct Stock
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 text-sm">
            {/* Reservation Info */}
            <div className="space-y-2 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
              <div className="flex justify-between">
                <span className="text-slate-400 text-xs">Student</span>
                <span className="font-semibold text-slate-800 dark:text-slate-200">{(item as Reservation).studentName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 text-xs">Grade & Section</span>
                <span className="text-slate-700 dark:text-slate-300">{(item as Reservation).grade} - {(item as Reservation).section}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 text-xs">Laboratory</span>
                <span className="text-slate-700 dark:text-slate-300">{(item as Reservation).lab}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 text-xs">Time</span>
                <span className="text-slate-700 dark:text-slate-300">{(item as Reservation).date} ({(item as Reservation).timeSlot})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 text-xs">Requested Items</span>
                <span className="font-semibold text-indigo-600 dark:text-indigo-400">{(item as Reservation).requestedApparatus}</span>
              </div>
            </div>

            {/* Admin Decision Actions */}
            <div className="flex gap-3 pt-2">
              <button 
                onClick={() => { onUpdateStatus?.(item.id, 'Approved'); onClose(); }}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <CheckCircle size={16} /> Approve
              </button>
              <button 
                onClick={() => { onUpdateStatus?.(item.id, 'Rejected'); onClose(); }}
                className="flex-1 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 transition shadow-sm"
              >
                <XCircle size={16} /> Reject
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};