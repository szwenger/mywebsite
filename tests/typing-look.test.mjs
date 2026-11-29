import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, themeOf, PALETTES, TONES, player } from '../src/tools/typing/look.ts';

// WCAG contrast of two #rrggbb colours
const lum = (h) => {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test('themes: site first, three own palettes, unknown names fall back', () => {
  assert.deepEqual([...THEMES], ['site', 'paper', 'night', 'amber']);
  assert.equal(themeOf('paper'), 'paper');
  assert.equal(themeOf('neon'), 'site');
  assert.equal(themeOf(undefined), 'site');
  assert.deepEqual(Object.keys(PALETTES).sort(), ['amber', 'night', 'paper']);
});

test('every palette is readable: text 7:1, untyped text and errors 4.5:1, cursor 3:1', () => {
  for (const [name, p] of Object.entries(PALETTES)) {
    assert.ok(ratio(p.fg, p.bg) >= 7, `${name} typed text ${ratio(p.fg, p.bg).toFixed(2)}`);
    assert.ok(ratio(p.muted, p.bg) >= 4.5, `${name} untyped text ${ratio(p.muted, p.bg).toFixed(2)}`);
    assert.ok(ratio(p.err, p.bg) >= 4.5, `${name} error ${ratio(p.err, p.bg).toFixed(2)}`);
    assert.ok(ratio(p.accent, p.bg) >= 3, `${name} cursor ${ratio(p.accent, p.bg).toFixed(2)}`);
  }
});

test('tones: typewriter layers, short, audible but not loud; the error is lower and longer', () => {
  const total = (t) => TONES[t].reduce((n, l) => n + l.gain, 0);
  const longest = (t) => Math.max(...TONES[t].map((l) => l.ms));
  for (const t of ['ok', 'bad']) {
    assert.ok(TONES[t].some((l) => l.kind === 'noise'), `${t} has a noise strike`);
    for (const l of TONES[t]) assert.ok(l.ms >= 8 && l.ms <= 200, `${t} layer length`);
    assert.ok(Math.max(...TONES[t].map((l) => l.gain)) >= 0.25, `${t} has a clearly audible layer`);
    assert.ok(total(t) <= 1.2, `${t} total gain ${total(t)}`);
  }
  assert.ok(longest('bad') > longest('ok'));
  const low = (t) => Math.min(...TONES[t].filter((l) => l.kind !== 'noise').map((l) => l.freq));
  assert.ok(low('bad') < low('ok'));
});

// a tiny stand-in for AudioContext that records every source it starts
function fakeCtx(state = 'running') {
  const log = { osc: [], resumed: 0 };
  const ctx = {
    state, currentTime: 1, destination: {}, sampleRate: 44100,
    resume() { log.resumed++; ctx.state = 'running'; return Promise.resolve(); },
    createOscillator() { const o = { type: '', frequency: { value: 0 }, connect() {}, start() { log.osc.push(o); }, stop() {} }; return o; },
    createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; },
    createBuffer(ch, n) { return { getChannelData: () => new Float32Array(n) }; },
    createBufferSource() { const s = { connect() {}, start() { log.osc.push(s); }, stop() {} }; return s; },
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} }; },
  };
  return { ctx, log };
}

test('player: silent until woken, then plays the tone it is asked for', () => {
  const { ctx, log } = fakeCtx();
  let made = 0;
  const p = player(() => { made++; return ctx; });
  p.play('ok');
  assert.equal(log.osc.length, 0, 'no sound before wake');
  assert.equal(made, 0, 'no context before wake');
  p.wake(); p.wake();
  assert.equal(made, 1, 'context made once');
  p.play('bad');
  assert.equal(log.osc.length, TONES.bad.length, 'one source per layer');
});

test('player: a tone asked for while the context is still waking up plays once it runs, not lost', async () => {
  const { ctx, log } = fakeCtx('suspended');
  const p = player(() => ctx);
  p.wake();
  ctx.state = 'suspended'; // resume() in the fake flips it at once; a real one flips a few ms later
  p.play('ok');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(log.osc.length, TONES.ok.length, 'tone played after resume');
});

test('player: resumes a suspended context, survives no audio support', () => {
  const { ctx, log } = fakeCtx('suspended');
  const p = player(() => ctx);
  p.wake();
  assert.equal(log.resumed, 1);
  const none = player(() => null);
  none.wake();
  assert.doesNotThrow(() => none.play('ok'));
  const broken = player(() => { throw new Error('blocked'); });
  assert.doesNotThrow(() => { broken.wake(); broken.play('ok'); });
});
