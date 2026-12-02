import React from 'react';
import { Check, Volume2 } from 'lucide-react';
import { playSfx, setSfxPrefs, useSfxPrefs, type SfxVolume } from '../../lib/sfx';

const VOLUMES: Array<{ value: SfxVolume; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

const chipClass = (on: boolean) =>
  `inline-flex h-10 items-center gap-1.5 rounded-lg px-3.5 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50 ${
    on
      ? 'bg-indigo-600 text-white'
      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
  }`;

/** Sound effects: on/off, volume, and a test button. Saved on this device only. */
export const SoundSection: React.FC = () => {
  const prefs = useSfxPrefs();

  return (
    <section aria-label="Sound effects" className="surface-frame p-6">
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">Sound effects</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Soft sounds for buttons, saved requests and new requests that arrive while you are on this page.
      </p>

      <div className="mt-4 flex items-center justify-between gap-4">
        <span id="sfx-switch-label" className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Play sounds
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={prefs.enabled}
          aria-labelledby="sfx-switch-label"
          onClick={() => setSfxPrefs({ enabled: !prefs.enabled })}
          className={`relative h-6 w-11 shrink-0 rounded-full outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-indigo-500 ${
            prefs.enabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
          }`}
        >
          <span
            className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform duration-150 ${
              prefs.enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <div className="mt-5 space-y-2">
        <p className="text-xs font-medium text-slate-600 dark:text-slate-400">Volume</p>
        <div role="group" aria-label="Volume" className="flex flex-wrap gap-2">
          {VOLUMES.map((v) => {
            const on = prefs.volume === v.value;
            return (
              <button
                key={v.value}
                type="button"
                aria-pressed={on}
                disabled={!prefs.enabled}
                onClick={() => {
                  setSfxPrefs({ volume: v.value });
                  playSfx('success'); // plays at the newly chosen volume
                }}
                className={chipClass(on)}
              >
                {on && <Check size={14} aria-hidden="true" />}
                {v.label}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        disabled={!prefs.enabled}
        onClick={() => playSfx('notify')}
        className="mt-5 inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-medium text-slate-700 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Volume2 size={16} aria-hidden="true" />
        Play a test sound
      </button>

      <p className="mt-4 text-xs text-slate-600 dark:text-slate-400">
        This choice is remembered on this device only. If you hear nothing, check that the device isn’t on silent.
      </p>
    </section>
  );
};