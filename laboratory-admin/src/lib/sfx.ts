import { useSyncExternalStore } from 'react';

// Lahat gawa sa Web Audio, walang audio files. Tutunog lang after ng first tap/keypress (rule ng browsers).

export type SfxName = 'tap' | 'on' | 'off' | 'success' | 'error' | 'notify' | 'soft';
export type SfxVolume = 'low' | 'medium' | 'high';

export interface SfxPrefs {
  enabled: boolean;
  volume: SfxVolume;
}

// gusto mo muted by default? gawing false yung enabled
const DEFAULT_PREFS: SfxPrefs = { enabled: true, volume: 'medium' };

const STORAGE_KEY = 'lab-sfx-v1';
const LOUDNESS: Record<SfxVolume, number> = { low: 0.03, medium: 0.06, high: 0.11 };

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
    // blocked ang storage, gagana pa rin hanggang ma-close yung tab
  }
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useSfxPrefs = () => useSyncExternalStore(subscribe, getSfxPrefs, getSfxPrefs);

let ctx: AudioContext | null = null;
let output: AudioNode | null = null;

// low-pass para walang matinis + kaunting echo para creamy + compressor para di sumabog pag nag-overlap
function buildOutput(c: AudioContext): AudioNode {
  const master = c.createGain();

  const softener = c.createBiquadFilter();
  softener.type = 'lowpass';
  softener.frequency.value = 2400;
  softener.Q.value = 0.4;

  const echo = c.createDelay(0.5);
  echo.delayTime.value = 0.13;
  const echoSend = c.createGain();
  echoSend.gain.value = 0.22;
  const echoFeedback = c.createGain();
  echoFeedback.gain.value = 0.3;

  const limiter = c.createDynamicsCompressor();
  limiter.threshold.value = -24;
  limiter.knee.value = 24;
  limiter.ratio.value = 4;
  limiter.attack.value = 0.005;
  limiter.release.value = 0.2;

  master.connect(softener);
  master.connect(echoSend);
  echoSend.connect(echo);
  echo.connect(echoFeedback);
  echoFeedback.connect(echo);
  echo.connect(softener);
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
  glideTo?: number;
  partial?: number;
  wobble?: { rate: number; depth: number };
}

function note(
  c: AudioContext,
  out: AudioNode,
  freq: number,
  at: number,
  length: number,
  peak: number,
  options: NoteOptions = {},
) {
  const attack = Math.min(0.02, length * 0.4);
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

  if (options.wobble) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = options.wobble.rate;
    depth.gain.value = options.wobble.depth;
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(at);
    lfo.stop(at + length + 0.05);
  }

  if (options.partial) {
    const over = c.createOscillator();
    const overGain = c.createGain();
    over.type = 'sine';
    over.frequency.setValueAtTime(freq * options.partial, at);
    overGain.gain.setValueAtTime(0.0001, at);
    overGain.gain.exponentialRampToValueAtTime(Math.max(level * 0.16, 0.0002), at + attack);
    overGain.gain.exponentialRampToValueAtTime(0.0001, at + length * 0.5);
    over.connect(overGain);
    overGain.connect(out);
    over.start(at);
    over.stop(at + length + 0.05);
  }
}

type Recipe = (c: AudioContext, out: AudioNode, t: number, v: number) => void;

const RECIPES: Record<SfxName, Recipe> = {
  // bubble pop, parang may tumalon na tubig sa screen
  tap: (c, out, t, v) => note(c, out, 300, t, 0.07, v * 0.4, { glideTo: 480 }),

  on: (c, out, t, v) => {
    note(c, out, 466, t, 0.09, v * 0.7, { glideTo: 622 });
    note(c, out, 740, t + 0.07, 0.15, v * 0.7, { partial: 2 });
  },
  off: (c, out, t, v) => {
    note(c, out, 622, t, 0.09, v * 0.7, { glideTo: 466 });
    note(c, out, 392, t + 0.07, 0.15, v * 0.7);
  },

  // level up vibes, sulit ang saved/approved
  success: (c, out, t, v) => {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      note(c, out, f, t + i * 0.075, i === 3 ? 0.45 : 0.2, v * 0.8, { partial: 2 });
    });
  },

  // bonk. di galit, medyo disappointed lang
  error: (c, out, t, v) => {
    note(c, out, 210, t, 0.18, v * 0.9, { glideTo: 150 });
    note(c, out, 170, t + 0.14, 0.3, v * 0.9, { glideTo: 110, wobble: { rate: 6, depth: 6 } });
  },

  // may bagong request, ting ting ting
  notify: (c, out, t, v) => {
    note(c, out, 587.33, t, 0.3, v * 0.85, { partial: 2 });
    note(c, out, 880, t + 0.13, 0.32, v * 0.85, { partial: 2 });
    note(c, out, 1174.66, t + 0.26, 0.55, v * 0.75, { partial: 2 });
  },

  // rejected/cancelled, mahinang sad slide pababa
  soft: (c, out, t, v) => {
    note(c, out, 392, t, 0.2, v * 0.8, { glideTo: 330 });
    note(c, out, 330, t + 0.14, 0.34, v * 0.8, { glideTo: 247 });
  },
};

let lastTap = 0;

export function playSfx(name: SfxName) {
  if (!prefs.enabled) return;
  if (name === 'tap') {
    const now = performance.now();
    if (now - lastTap < 60) return; // anti-spam para di mag-stack yung pops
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

const CLICKABLE =
  'button, a[href], input[type="checkbox"], input[type="radio"], [role="tab"], [role="switch"], [role="menuitem"], [role="menuitemradio"], [role="radio"]';

// tawagin once sa app start; ibabalik nito yung cleanup function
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
      // click muna bago mag-update ang UI, kaya yung kasalukuyang state ang iniiwan
      playSfx(el.getAttribute('aria-checked') === 'true' ? 'off' : 'on');
    } else if (isCheckbox) {
      playSfx(el.checked ? 'on' : 'off'); // flipped na yung checkbox pagdating ng click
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