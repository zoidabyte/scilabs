import React, { useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { ReservationModal } from '../components/ReservationModal';
import { Reservation, LabName, ScheduleStatusFilter } from '../types';

interface LabScheduleProps {
  reservations: Reservation[];
  setReservations: React.Dispatch<React.SetStateAction<Reservation[]>>;
}

export const LabSchedule: React.FC<LabScheduleProps> = ({ reservations, setReservations }) => {
  const [selectedLab, setSelectedLab] = useState<LabName>('Biology Laboratory');
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>('All');
  const [selectedRes, setSelectedRes] = useState<Reservation | null>(null);

  const labs: LabName[] = [
    'Biology Laboratory',
    'Chemistry Laboratory',
    'Physics Laboratory',
    'Computer Laboratory',
    'Research Laboratory'
  ];

  const filteredReservations = reservations.filter((res) => {
    const matchesLab = res.lab === selectedLab;
    const matchesStatus = statusFilter === 'All' ? true : res.status === statusFilter;
    return matchesLab && matchesStatus;
  });

  const handleUpdateStatus = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setReservations(prev => prev.map(r => r.id === id ? { ...r, status: newStatus } : r));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Left Control Panel */}
      <GlassCard className="p-5 space-y-5 lg:col-span-1 h-fit">
        <h2 className="font-bold text-slate-900 dark:text-white text-base">Controls</h2>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-500">Laboratory</label>
          <select
            value={selectedLab}
            onChange={(e) => setSelectedLab(e.target.value as LabName)}
            className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-medium focus:outline-none"
          >
            {labs.map(l => <option key={l} value={l}>{l}</option>)}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-500">Filter Status</label>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'Approved', 'Pending', 'Rejected'] as const).map(s => (
              <button
                key={s}
                onClick={() => setStatusFilter(s as any)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                  statusFilter === s
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Right Schedule Canvas */}
      <GlassCard className="p-6 lg:col-span-3 space-y-4">
        <h2 className="font-bold text-slate-900 dark:text-white text-lg">{selectedLab} Timetable</h2>

        <div className="space-y-3">
          {filteredReservations.length > 0 ? (
            filteredReservations.map((res) => (
              <div
                key={res.id}
                onClick={() => setSelectedRes(res)}
                className="p-4 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-700/60 hover:border-indigo-400 cursor-pointer transition flex items-center justify-between"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">{res.studentName}</span>
                    <span className="text-xs text-slate-400">({res.grade} - {res.section})</span>
                  </div>
                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-medium mt-0.5">{res.purpose}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{res.date} • {res.timeSlot}</p>
                </div>
                <StatusBadge status={res.status} />
              </div>
            ))
          ) : (
            <p className="text-slate-400 text-xs py-8 text-center">No reservations found for this lab.</p>
          )}
        </div>
      </GlassCard>

      <ReservationModal
        item={selectedRes}
        type="reservation"
        onClose={() => setSelectedRes(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </div>
  );
};