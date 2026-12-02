import { useSyncExternalStore } from 'react';

/**
 * Sound effects for the admin panel and the student page.
 *
 * Every sound is made on the spot with the browser's Web Audio API, so there are no audio files to download
 * and nothing to host. Sounds only play after the person has tapped or pressed a key on the page (browsers
 * require that), and the choice to turn them off is remembered on that device.
 */

export type SfxName = 'tap' | 'on' | 'off' | 'success' | 'error' | 'notify' | 'soft';
export type SfxVolume = 'low' | 'medium' | 'high';

export interface SfxPrefs {
  enabled: boolean;
  volume: SfxVolume;
}

/** Change `enabled` to false if you would rather sounds start muted until someone turns them on. */
const DEFAULT_PREFS: SfxPrefs = { enabled: true, volume: 'medium' };

const STORAGE_KEY = 'lab-sfx-v1';
const LOUDNESS: Record<SfxVolume, number> = { low: 0.04, medium: 0.08, high: 0.14 };

/* ---------- Saved choices ---------- */

function loadPrefs(): SfxPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<SfxPrefs>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_PREFS.enabled,
      volume: parsed.volume === 'low' || parsed.volume === 'medium' || parsed.volume === 'high' ? parsed.volume : DEFAULT_PREFS.volume,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

let prefs: SfxPrefs = loadPrefs();
const listeners = new Set<() => void>();

export const getSfxPrefs = () => prefs;

export function setSfxPrefs(patch: Partial<SfxPrefs>) {
  prefs = { ...prefs, ...patch };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Storage blocked: the choice still works until the page is closed.
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** The saved sound settings, kept live so switches on screen update right away. */
export const useSfxPrefs = () => useSyncExternalStore(subscribe, getSfxPrefs, getSfxPrefs);

/* ---------- Sound making ---------- */

let ctx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

/** One soft note: a quick fade in and a smooth fade out, so nothing clicks or pops. */
function note(c: AudioContext, freq: number, at: number, length: number, type: OscillatorType, peak: number) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, at);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain);
  gain.connect(c.destination);
  osc.start(at);
  osc.stop(at + length + 0.03);
}

const RECIPES: Record<SfxName, (c: AudioContext, t: number, v: number) => void> = {
  // A very short, quiet tick for buttons and tabs
  tap: (c, t, v) => note(c, 700, t, 0.05, 'triangle', v * 0.55),
  // Two quick notes, going up for "on" and down for "off"
  on: (c, t, v) => {
    note(c, 520, t, 0.07, 'sine', v * 0.8);
    note(c, 780, t + 0.06, 0.09, 'sine', v * 0.8);
  },
  off: (c, t, v) => {
    note(c, 780, t, 0.07, 'sine', v * 0.8);
    note(c, 520, t + 0.06, 0.09, 'sine', v * 0.8);
  },
  // A bright rising chord: sent, approved, saved
  success: (c, t, v) => {
    note(c, 523.25, t, 0.14, 'sine', v);
    note(c, 659.25, t + 0.09, 0.14, 'sine', v);
    note(c, 783.99, t + 0.18, 0.22, 'sine', v);
  },
  // Two low notes: something needs fixing
  error: (c, t, v) => {
    note(c, 196, t, 0.13, 'triangle', v * 1.1);
    note(c, 155, t + 0.13, 0.2, 'triangle', v * 1.1);
  },
  // A friendly three-note chime: a new request arrived
  notify: (c, t, v) => {
    note(c, 880, t, 0.16, 'sine', v);
    note(c, 1174.66, t + 0.13, 0.16, 'sine', v);
    note(c, 1318.51, t + 0.26, 0.28, 'sine', v);
  },
  // A gentle low note: rejected, cancelled, closed
  soft: (c, t, v) => {
    note(c, 392, t, 0.16, 'triangle', v * 0.9);
    note(c, 330, t + 0.12, 0.2, 'triangle', v * 0.9);
  },
};

let lastTap = 0;

/** Plays a sound. Does nothing when sounds are off, so it is safe to call from anywhere. */
export function playSfx(name: SfxName) {
  if (!prefs.enabled) return;
  if (name === 'tap') {
    const now = performance.now();
    if (now - lastTap < 45) return; // never stack several ticks on top of each other
    lastTap = now;
  }
  const c = getContext();
  if (!c || c.state === 'closed') return;
  try {
    RECIPES[name](c, c.currentTime + 0.01, LOUDNESS[prefs.volume]);
  } catch (err) {
    console.warn('Could not play the sound:', err);
  }
}

/* ---------- Sounds for every button, automatically ---------- */

const CLICKABLE =
  'button, a[href], input[type="checkbox"], input[type="radio"], [role="tab"], [role="switch"], [role="menuitem"], [role="menuitemradio"], [role="radio"]';

/**
 * Call once when the app starts. It does two things:
 *  - wakes the audio up on the first tap or key press (browsers keep it asleep until then)
 *  - plays a soft tick for every button, tab and menu item, and an on/off sound for switches and checkboxes
 * Returns a function that undoes it.
 */
export function installGlobalSfx(): () => void {
  const wake = () => {
    getContext();
  };

  const onClick = (event: MouseEvent) => {
    const el = (event.target as Element | null)?.closest<HTMLElement>(CLICKABLE);
    if (!el) return;
    if (el.matches(':disabled') || el.getAttribute('aria-disabled') === 'true') return;

    const isSwitch = el.getAttribute('role') === 'switch';
    const isCheckbox = el instanceof HTMLInputElement && el.type === 'checkbox';
    if (isSwitch) {
      // The click comes before the screen updates, so the current state is the one being left
      playSfx(el.getAttribute('aria-checked') === 'true' ? 'off' : 'on');
    } else if (isCheckbox) {
      playSfx(el.checked ? 'on' : 'off'); // checkboxes have already flipped by the time the click arrives
    } else {
      playSfx('tap');
    }
  };

  window.addEventListener('pointerdown', wake, { once: true, capture: true });
  window.addEventListener('keydown', wake, { once: true, capture: true });
  document.addEventListener('click', onClick, true);

  return () => {
    window.removeEventListener('pointerdown', wake, { capture: true });
    window.removeEventListener('keydown', wake, { capture: true });
    document.removeEventListener('click', onClick, true);
  };
}