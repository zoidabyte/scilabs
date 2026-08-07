import React, { useState } from 'react';
import { GlassCard } from '../components/GlassCard';
import { StatusBadge } from '../components/StatusBadge';
import { HistoryRecord } from '../types';

interface HistoryProps {
  history: HistoryRecord[];
}

export const History: React.FC<HistoryProps> = ({ history }) => {
  const [filter, setFilter] = useState<'Ongoing' | 'Pending' | 'Already Done'>('Ongoing');

  const filteredHistory = history.filter(h => h.status === filter);

  return (
    <GlassCard className="p-6 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <h2 className="font-bold text-slate-900 dark:text-white text-lg">Activity Logs</h2>
        
        {/* Tabs */}
        <div className="flex gap-2">
          {(['Ongoing', 'Pending', 'Already Done'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                filter === tab
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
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
                <td className="py-3.5 text-slate-600 dark:text-slate-400 font-mono">{item.dateTime}</td>
                <td className="py-3.5">
                  <p className="font-bold text-slate-800 dark:text-slate-200">{item.studentName}</p>
                  <p className="text-[11px] text-slate-400">{item.studentInfo}</p>
                </td>
                <td className="py-3.5 text-slate-700 dark:text-slate-300 font-medium">{item.requestedItems}</td>
                <td className="py-3.5 text-right">
                  <StatusBadge status={item.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </GlassCard>
  );
};