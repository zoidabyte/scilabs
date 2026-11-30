import React, { useState } from 'react';
import { get, ref, update } from 'firebase/database';
import { formatClock, toDateKey } from '../utils/schedule';
import { db } from './firebase';
import { notifyStudentUpdate } from './notify';
import type { StudentRequest } from './types';
import { btnPrimary, btnSecondary, inputClass } from './ui';

const OPEN_MIN = 7 * 60; // 7:00 AM
const CLOSE_MIN = 18 * 60; // 6:00 PM

const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const toMinutes = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
};

interface EditRequestProps {
  request: StudentRequest;
  onClose: () => void;
}

/** Lets a student change the purpose and the day (and time, for a laboratory) of a request that is still Pending. */
export const EditRequest: React.FC<EditRequestProps> = ({ request, onClose }) => {
  const todayKey = toDateKey(new Date());
  const [purpose, setPurpose] = useState(request.purpose);
  const [date, setDate] = useState(request.kind === 'lab' ? request.date : request.neededOn);
  const [start, setStart] = useState(request.kind === 'lab' ? toTime(request.start) : '');
  const [end, setEnd] = useState(request.kind === 'lab' ? toTime(request.end) : '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fail = (message: string) => {
    setError(message);
    setSaving(false);
  };

  const save = async () => {
    setError(null);
    if (purpose.trim().length < 3) return fail('Tell us briefly what this is for.');
    if (!date || date < todayKey) return fail('Pick today or a later day.');

    const changes: Record<string, string | number> = { purpose: purpose.trim().slice(0, 300) };
    setSaving(true);

    if (request.kind === 'lab') {
      const s = toMinutes(start);
      const e = toMinutes(end);
      if (!start || !end || Number.isNaN(s) || Number.isNaN(e)) return fail('Enter a start and end time.');
      if (s < OPEN_MIN || e > CLOSE_MIN) {
        return fail(`Times must be between ${formatClock(OPEN_MIN)} and ${formatClock(CLOSE_MIN)}.`);
      }
      if (e <= s) return fail('End time must be after the start time.');
      const now = new Date();
      if (date === todayKey && s <= now.getHours() * 60 + now.getMinutes()) {
        return fail('That start time has already passed.');
      }

      // Same rule as booking: the admin's closed times can't be picked
      try {
        const snap = await get(ref(db, `busy/${request.lab}/${date}`));
        const closed = Object.entries((snap.val() ?? {}) as Record<string, { start: number; end: number }>)
          .filter(([key]) => !key.startsWith('REQ-'))
          .some(([, b]) => s < b.end && e > b.start);
        if (closed) return fail('The laboratory is closed during this time.');
      } catch (err) {
        console.error('Could not check closed times:', err);
        return fail('Could not check the laboratory times. Check your connection and try again.');
      }

      changes.date = date;
      changes.start = s;
      changes.end = e;
    } else {
      changes.neededOn = date;
    }

    try {
      const updates: Record<string, string | number> = {};
      for (const [key, value] of Object.entries(changes)) updates[`requests/${request.id}/${key}`] = value;
      await update(ref(db), updates);
      void notifyStudentUpdate(request.id, 'edited');
      onClose();
    } catch (err) {
      console.error('Could not save the changes:', err);
      fail('Your changes could not be saved. The request may have just been answered, so reload the page and check it.');
    }
  };

  return (
    <div role="group" aria-label="Edit this request" className="space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">Edit this request</p>

      <div className="space-y-1">
        <label htmlFor={`edit-date-${request.id}`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          {request.kind === 'lab' ? 'Day' : 'Needed on'}
        </label>
        <input
          id={`edit-date-${request.id}`}
          type="date"
          min={todayKey}
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={inputClass}
        />
      </div>

      {request.kind === 'lab' && (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label htmlFor={`edit-start-${request.id}`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Start time
            </label>
            <input id={`edit-start-${request.id}`} type="time" value={start} onChange={(e) => setStart(e.target.value)} className={inputClass} />
          </div>
          <div className="space-y-1">
            <label htmlFor={`edit-end-${request.id}`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              End time
            </label>
            <input id={`edit-end-${request.id}`} type="time" value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor={`edit-purpose-${request.id}`} className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          Purpose
        </label>
        <input
          id={`edit-purpose-${request.id}`}
          type="text"
          maxLength={300}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          className={inputClass}
        />
      </div>

      <p className="text-sm text-slate-600 dark:text-slate-400">
        To change the apparatus, cancel this request and send a new one.
      </p>

      {error && (
        <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} disabled={saving} className={btnSecondary}>
          Discard
        </button>
        <button type="button" onClick={() => void save()} disabled={saving} className={btnPrimary}>
          {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </div>
  );
};