import { useSyncExternalStore } from 'react';

/**
 * Sound effects for the admin panel and the student page.
 *
 * Every sound is made on the spot with the browser's Web Audio API, so there are no audio files to download
 * and nothing to host. Sounds only play after the person has tapped or pressed a key on the page (browsers
 * require that), and the choice to turn them off is remembered on that device.
 *
 * The sounds are kept easy on the ears: pure sine tones in a low, warm range, a soft fade-in, a long gentle
 * fade-out, and a low-pass filter plus a light compressor on the whole output so nothing is ever sharp or loud.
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
const LOUDNESS: Record<SfxVolume, number> = { low: 0.03, medium: 0.06, high: 0.11 };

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
let output: AudioNode | null = null;

/**
 * Everything is played through one shared output: a low-pass filter that rounds off any sharp highs,
 * then a gentle compressor that keeps overlapping notes from getting loud.
 */
function buildOutput(c: AudioContext): AudioNode {
  const master = c.createGain();
  master.gain.value = 1;

  const softener = c.createBiquadFilter();
  softener.type = 'lowpass';
  softener.frequency.value = 2200;
  softener.Q.value = 0.4;

  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -24;
  limiter.knee.value = 24;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.2;

  master.connect(softener);
  softener.connect(limiter);
  limiter.connect(c.destination);
  return master;
}

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      output = buildOutput(ctx);
    } catch {
      ctx = null;
      output = null;
      return null;
    }
  }
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

interface NoteOptions {
  /** Slide to this pitch over the length of the note (gives a soft "thock" or a gentle lean). */
  glideTo?: number;
  /** Adds a faint, quickly fading overtone one octave up, so chimes sound like a soft bell. */
  shimmer?: boolean;
}

/** One soft note: a gentle fade in and a long smooth fade out, so nothing clicks, pops or stings. */
function note(
  c: AudioContext,
  out: AudioNode,
  freq: number,
  at: number,
  length: number,
  peak: number,
  options: NoteOptions = {},
) {
  const attack = Math.min(0.022, length * 0.4);
  const level = Math.max(peak, 0.0002);

  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, at);
  if (options.glideTo) osc.frequency.exponentialRampToValueAtTime(options.glideTo, at + length);

  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);

  osc.connect(gain);
  gain.connect(out);
  osc.start(at);
  osc.stop(at + length + 0.05);

  if (options.shimmer) {
    const over = c.createOscillator();
    const overGain = c.createGain();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * 2, at);
    overGain.gain.setValueAtTime(0.0001, at);
    overGain.gain.exponentialRampToValueAtTime(Math.max(level * 0.16, 0.0002), at + attack);
    overGain.gain.exponentialRampToValueAtTime(0.0001, at + length * 0.55);
    over.connect(overGain);
    overGain.connect(out);
    over.start(at);
    over.stop(at + length + 0.05);
  }
}

type Recipe = (c: AudioContext, out: AudioNode, t: number, v: number) => void;

const RECIPES: Record<SfxName, Recipe> = {
  // A very quiet, low "tick" that dips slightly in pitch, like a soft key press
  tap: (c, out, t, v) => note(c, out, 320, t, 0.07, v * 0.45, { glideTo: 230 }),
  // Two soft notes going up for "on" and down for "off"
  on: (c, out, t, v) => {
    note(c, out, 392, t, 0.12, v * 0.7);
    note(c, out, 523.25, t + 0.07, 0.16, v * 0.7);
  },
  off: (c, out, t, v) => {
    note(c, out, 523.25, t, 0.12, v * 0.7);
    note(c, out, 392, t + 0.07, 0.16, v * 0.7);
  },
  // A warm rising chord: sent, approved, saved
  success: (c, out, t, v) => {
    note(c, out, 392, t, 0.28, v * 0.85, { shimmer: true });
    note(c, out, 493.88, t + 0.1, 0.28, v * 0.85, { shimmer: true });
    note(c, out, 587.33, t + 0.2, 0.42, v * 0.85, { shimmer: true });
  },
  // Two low, rounded notes: something needs fixing (no buzz, just a gentle "uh-oh")
  error: (c, out, t, v) => {
    note(c, out, 220, t, 0.2, v * 0.9);
    note(c, out, 164.81, t + 0.15, 0.32, v * 0.9);
  },
  // A friendly, soft bell-like chime: a new request arrived
  notify: (c, out, t, v) => {
    note(c, out, 587.33, t, 0.3, v * 0.85, { shimmer: true });
    note(c, out, 783.99, t + 0.16, 0.34, v * 0.85, { shimmer: true });
    note(c, out, 987.77, t + 0.32, 0.55, v * 0.75, { shimmer: true });
  },
  // A gentle falling note: rejected, cancelled, closed
  soft: (c, out, t, v) => {
    note(c, out, 349.23, t, 0.2, v * 0.8);
    note(c, out, 293.66, t + 0.13, 0.3, v * 0.8);
  },
};

let lastTap = 0;

/** Plays a sound. Does nothing when sounds are off, so it is safe to call from anywhere. */
export function playSfx(name: SfxName) {
  if (!prefs.enabled) return;
  if (name === 'tap') {
    const now = performance.now();
    if (now - lastTap < 60) return; // never stack several ticks on top of each other
    lastTap = now;
  }
  const c = getContext();
  if (!c || !output || c.state === 'closed') return;
  try {
    RECIPES[name](c, output, c.currentTime + 0.01, LOUDNESS[prefs.volume]);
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