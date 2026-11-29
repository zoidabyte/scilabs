import React, { useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { GlassCard } from '../GlassCard';
import { StatusBadge } from '../StatusBadge';
import type { HistoryRecord } from '../../types';

interface HistoryProps {
  history: HistoryRecord[];
}

type HistoryFilter = HistoryRecord['status'];
const tabs: HistoryFilter[] = ['Scheduled', 'Ongoing', 'Pending', 'Already Done'];

// "2026-08-07 08:30 AM" -> timestamp, so sorting works across AM/PM
const toTime = (s: string): number => {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 0;
  let hours = Number(m[4]) % 12;
  if (m[6].toUpperCase() === 'PM') hours += 12;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), hours, Number(m[5])).getTime();
};

/** Open on what needs attention: Pending first, otherwise the first tab that has records. */
const pickStartTab = (history: HistoryRecord[]): HistoryFilter => {
  if (history.some((h) => h.status === 'Pending')) return 'Pending';
  return tabs.find((tab) => history.some((h) => h.status === tab)) ?? 'Scheduled';
};

export const History: React.FC<HistoryProps> = ({ history }) => {
  const [filter, setFilter] = useState<HistoryFilter>(() => pickStartTab(history));

  const filteredHistory = history
    .filter((h) => h.status === filter)
    .sort((a, b) => toTime(b.dateTime) - toTime(a.dateTime)); // newest first

  return (
    <GlassCard className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <h2 className="font-bold text-slate-900 dark:text-white text-lg">Activity Logs</h2>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const count = history.filter((h) => h.status === tab).length;
            return (
              <button
                key={tab}
                onClick={() => setFilter(tab)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                  filter === tab
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                {tab} <span className="opacity-70">({count})</span>
              </button>
            );
          })}
        </div>
      </div>

      {filteredHistory.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400">
                <th className="pb-3 font-semibold">DATE / TIME</th>
                <th className="pb-3 font-semibold">STUDENT INFO</th>
                <th className="pb-3 font-semibold">REQUESTED ITEMS</th>
                <th className="pb-3 font-semibold text-right">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.map((item) => (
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
                  </td>
                  <td className="py-3.5 text-right">
                    <StatusBadge status={item.status} />
                  </td>
                </tr>
              ))}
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
    </GlassCard>
  );
};