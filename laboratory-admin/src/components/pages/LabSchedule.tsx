import React, { useState, useEffect, useRef } from 'react';
import { GlassCard } from '../GlassCard';
import { StatusBadge } from '../StatusBadge';
import { ReservationModal } from '../ReservationModal';
import { usePresence } from '../../hooks/usePresence';
import type { Reservation, LabName, ScheduleStatusFilter } from '../../types';
import { ChevronDown, Check, Calendar, Clock, FlaskConical, SlidersHorizontal } from 'lucide-react';

interface LabScheduleProps {
  reservations: Reservation[];
  setReservations: React.Dispatch<React.SetStateAction<Reservation[]>>;
}

const labs: LabName[] = ['Biology Laboratory', 'Chemistry Laboratory', 'Physics Laboratory'];

const statusOptions: ScheduleStatusFilter[] = ['All', 'Approved', 'Pending', 'Rejected'];

export const LabSchedule: React.FC<LabScheduleProps> = ({ reservations, setReservations }) => {
  const [selectedLab, setSelectedLab] = useState<LabName>('Biology Laboratory');
  const [statusFilter, setStatusFilter] = useState<ScheduleStatusFilter>('All');

  // Store only the id; read the live reservation so the modal is never stale
  const [selectedResId, setSelectedResId] = useState<string | null>(null);
  const selectedRes = reservations.find((r) => r.id === selectedResId) ?? null;

  const [isLabDropdownOpen, setIsLabDropdownOpen] = useState(false);
  const labMenu = usePresence(isLabDropdownOpen, 200);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsLabDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredReservations = reservations.filter((res) => {
    const matchesLab = res.lab === selectedLab;
    const matchesStatus = statusFilter === 'All' ? true : res.status === statusFilter;
    return matchesLab && matchesStatus;
  });

  const handleUpdateStatus = (id: string, newStatus: 'Approved' | 'Rejected') => {
    setReservations((prev) => prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Left Control Panel */}
      <GlassCard className="relative z-20 p-6 space-y-6 lg:col-span-1 h-fit border border-white/60 dark:border-slate-800/80 shadow-xl">
        <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200/50 dark:border-slate-800/50">
          <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <SlidersHorizontal size={18} />
          </div>
          <h2 className="font-bold text-slate-900 dark:text-white text-base">Schedule Controls</h2>
        </div>

        {/* Lab Dropdown */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Select Laboratory
          </label>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setIsLabDropdownOpen(!isLabDropdownOpen)}
              aria-haspopup="listbox"
              aria-expanded={isLabDropdownOpen}
              className="w-full flex items-center justify-between p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-indigo-500/50 active:scale-[0.98] transition-all duration-200 focus:outline-none"
            >
              <div className="flex items-center gap-2.5 truncate">
                <FlaskConical size={16} className="text-indigo-500 shrink-0" />
                <span className="truncate">{selectedLab}</span>
              </div>
              <ChevronDown
                size={16}
                className={`text-slate-400 shrink-0 transition-transform duration-300 ease-smooth ${
                  isLabDropdownOpen ? 'rotate-180' : 'rotate-0'
                }`}
              />
            </button>

            {labMenu.mounted && (
              <div
                className={`absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-900 rounded-2xl p-1.5 z-50 border border-slate-200 dark:border-slate-700 shadow-xl origin-top transition-all duration-200 ease-smooth ${
                  labMenu.visible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 -translate-y-1 scale-95 pointer-events-none'
                }`}
              >
                {labs.map((lab) => (
                  <button
                    key={lab}
                    onClick={() => {
                      setSelectedLab(lab);
                      setIsLabDropdownOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-xs font-semibold transition-colors duration-150 ${
                      selectedLab === lab
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/25'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{lab}</span>
                    {selectedLab === lab && <Check size={14} className="shrink-0" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Status Filter */}
        <div className="space-y-2 pt-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Filter Status
          </label>

          <div className="p-1 bg-slate-100/70 dark:bg-slate-800/60 rounded-xl grid grid-cols-2 gap-1">
            {statusOptions.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`py-2 rounded-lg text-xs font-bold active:scale-95 transition-all duration-300 ease-smooth ${
                  statusFilter === s
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </GlassCard>

      {/* Right Schedule Canvas */}
      <GlassCard className="relative z-10 p-6 lg:col-span-3 space-y-5 border border-white/60 dark:border-slate-800/80 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200/50 dark:border-slate-800/50">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white text-lg tracking-tight">{selectedLab}</h2>
            <p className="text-xs font-medium text-slate-400">Scheduled Sessions & Reservations</p>
          </div>
          <span className="text-xs font-semibold px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 w-fit">
            {filteredReservations.length} {filteredReservations.length === 1 ? 'Session' : 'Sessions'}
          </span>
        </div>

        <div className="space-y-3">
          {filteredReservations.length > 0 ? (
            filteredReservations.map((res, index) => (
              <div
                key={res.id}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedResId(res.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedResId(res.id);
                  }
                }}
                style={{ animationDelay: `${Math.min(index, 12) * 50}ms` }}
                className="animate-fade-in-up group p-4 rounded-2xl bg-white/50 dark:bg-slate-900/40 border border-slate-200/60 dark:border-slate-800/80 hover:border-indigo-500/40 dark:hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.995] cursor-pointer transition-all duration-300 ease-smooth flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-800 dark:text-slate-100 text-sm group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                      {res.studentName}
                    </span>
                    <span className="text-xs font-medium text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                      {res.grade} - {res.section}
                    </span>
                  </div>

                  <p className="text-xs text-indigo-600 dark:text-indigo-400 font-semibold flex items-center gap-1.5">
                    <FlaskConical size={13} className="shrink-0" />
                    <span className="break-words">{res.purpose}</span>
                  </p>

                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 text-[11px] font-medium text-slate-400 dark:text-slate-500 pt-0.5">
                    <span className="flex items-center gap-1">
                      <Calendar size={12} />
                      {res.date}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock size={12} />
                      {res.timeSlot}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 self-start sm:self-center">
                  <StatusBadge status={res.status} />
                </div>
              </div>
            ))
          ) : (
            <div className="py-16 flex flex-col items-center justify-center text-center animate-fade-in-up">
              <div className="w-14 h-14 bg-slate-100 dark:bg-slate-800/50 rounded-2xl flex items-center justify-center mb-3 text-slate-400">
                <Calendar size={24} />
              </div>
              <p className="text-slate-800 dark:text-slate-200 font-bold text-sm">No reservations found</p>
              <p className="text-slate-400 text-xs mt-1">There are no schedule entries matching this filter criteria.</p>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Modal: always rendered so it can animate out */}
      <ReservationModal
        item={selectedRes}
        type="reservation"
        onClose={() => setSelectedResId(null)}
        onUpdateStatus={handleUpdateStatus}
      />
    </div>
  );
};