// How the typing stage looks and sounds. Pure: the page applies the palettes and owns the pref, tests check contrast and the sound player with a fake context.

export const THEMES = ['site', 'paper', 'night', 'amber'] as const;
export type Theme = (typeof THEMES)[number];
export const themeOf = (x: unknown): Theme => (THEMES as readonly unknown[]).includes(x) ? (x as Theme) : 'site';

/** Colours of the typing box. "site" has none: it keeps following the light/dark toggle. */
export interface Palette { bg: string; fg: string; muted: string; line: string; accent: string; err: string }
export const PALETTES: Record<Exclude<Theme, 'site'>, Palette> = {
  paper: { bg: '#f7f3ea', fg: '#11141d', muted: '#585d70', line: '#d9d3c4', accent: '#3e4bab', err: '#b3261e' },
  night: { bg: '#080a12', fg: '#eef0f8', muted: '#98a0b8', line: '#222840', accent: '#a9b2f4', err: '#ff8a8a' },
  amber: { bg: '#14100a', fg: '#e9b872', muted: '#a88c5f', line: '#3a2e1c', accent: '#fff3d6', err: '#ff8f7d' },
};

/** The page variables each palette colour replaces inside the typing box. */
export const VARS: Record<keyof Palette, string> = { bg: '--surface-2', fg: '--fg', muted: '--muted', line: '--line', accent: '--accent', err: '--tt-err' };

export function applyTheme(el: HTMLElement, theme: Theme) {
  const p = theme === 'site' ? null : PALETTES[theme];
  for (const k of Object.keys(VARS) as (keyof Palette)[]) {
    if (p) el.style.setProperty(VARS[k], p[k]); else el.style.removeProperty(VARS[k]);
  }
}

export type Tone = 'ok' | 'bad';
/** One part of a sound: filtered noise (the strike) or a plain oscillator (body, metal). */
export interface Layer { kind: 'noise' | OscillatorType; freq: number; ms: number; gain: number; q?: number }
/** A typewriter: a right key is a clack (noise burst, low thump, a tiny metal tick), a wrong key a dull, lower clunk. */
export const TONES: Record<Tone, Layer[]> = {
  ok: [
    { kind: 'noise', freq: 2600, q: 0.8, ms: 30, gain: 0.4 },
    { kind: 'sine', freq: 150, ms: 60, gain: 0.2 },
    { kind: 'square', freq: 3400, ms: 9, gain: 0.03 },
  ],
  bad: [
    { kind: 'noise', freq: 800, q: 0.7, ms: 80, gain: 0.4 },
    { kind: 'sine', freq: 90, ms: 180, gain: 0.28 },
  ],
};

const noises = new WeakMap<object, AudioBuffer>();
/** Play one tone on a context. Every layer is nudged a few percent at random, so repeated keys do not sound like a machine. */
export function strike(c: BaseAudioContext, tone: Tone) {
  let noise = noises.get(c);
  if (!noise) {
    noise = c.createBuffer(1, Math.round(c.sampleRate * 0.75), c.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noises.set(c, noise);
  }
  const now = c.currentTime, jit = () => 1 + (Math.random() - 0.5) * 0.12;
  for (const L of TONES[tone]) {
    const end = now + L.ms / 1000, g = c.createGain();
    g.gain.setValueAtTime(L.gain * jit(), now);
    g.gain.exponentialRampToValueAtTime(0.0001, end);
    g.connect(c.destination);
    let src: AudioScheduledSourceNode;
    if (L.kind === 'noise') {
      const s = c.createBufferSource(), f = c.createBiquadFilter();
      s.buffer = noise; f.type = 'bandpass'; f.frequency.value = L.freq * jit(); f.Q.value = L.q ?? 1;
      s.connect(f); f.connect(g);
      s.start(now, Math.random() * 0.5);
      src = s;
    } else {
      const o = c.createOscillator();
      o.type = L.kind; o.frequency.value = L.freq * jit();
      o.connect(g);
      o.start(now);
      src = o;
    }
    src.stop(end);
  }
}

/** Lazy sound: nothing exists until wake() runs from a user action. Never throws, so a blocked or missing AudioContext is just silence. */
export function player(make: () => AudioContext | null) {
  let ctx: AudioContext | null = null;
  return {
    wake() {
      try {
        ctx ??= make();
        if (ctx?.state === 'suspended') void ctx.resume();
      } catch { ctx = null; }
    },
    play(tone: Tone) {
      const c = ctx;
      if (!c || c.state === 'closed') return;
      const go = () => { try { strike(c, tone); } catch { /* silence */ } };
      // A new context needs a few ms to start running. Wait for that rather than drop the first keys (a frozen clock would play them late, all at once).
      if (c.state === 'running') go();
      else void c.resume().then(() => { if (c.state === 'running') go(); }, () => {});
    },
  };
}
