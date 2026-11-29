import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyStore, sanitize, merge, record } from '../src/tools/typing/logic.ts';
import { buildCourse } from '../src/tools/typing/course.ts';
import { badgeIcon, badgeHue } from '../src/tools/typing/badges.ts';
import { earned, award, weekStreak, todayMinutes, nextWpm, gain, badgeInfo, BADGES } from '../src/tools/typing/progress.ts';

const at = (d, h = 12) => new Date(2026, 10, d, h).getTime(); // Nov 2026: the 23rd is a Monday, the 29th a Sunday
const run = (t, o = {}) => ({ t, lang: 'en', mode: 'quick', kind: 'words', secs: 30, wpm: 30, raw: 32, acc: 95, chars: 100, errors: 2, ms: 60000, ...o });
const withRuns = (...r) => { const s = emptyStore(); s.runs = r; return s; };
const starUnit = (s, lang, unit) => { for (const l of buildCourse(lang).filter((x) => x.unit === unit)) s.course[l.id] = { stars: 1, wpm: 10, acc: 95, tries: 1 }; };

test('typed time: filled from old runs, grows with every run, survives the run cap, merge keeps the larger', () => {
  assert.equal(sanitize({ runs: [run(1, { ms: 1000 }), run(2, { ms: 2000 })] }).typed, 3000);
  assert.equal(sanitize({ runs: [run(1, { ms: 1000 })], typed: 9000 }).typed, 9000);
  assert.equal(sanitize({ typed: 'x' }).typed, 0);
  const s = emptyStore();
  record(s, run(5, { ms: 4000 }), {});
  assert.equal(s.typed, 4000);
  const a = emptyStore(), b = emptyStore();
  a.typed = 5; b.typed = 9;
  merge(a, b);
  assert.equal(a.typed, 9);
});

test('weekStreak: three active days make a week, a rest week breaks it, the week in progress never does', () => {
  const days = (...d) => d.map((x) => run(at(x)));
  // the week of the 23rd (today, Sunday the 29th) has 3 days; the week of the 16th has 3; the 9th has 2
  const s = withRuns(...days(10, 11, 16, 17, 18, 23, 24, 25));
  assert.deepEqual(weekStreak(s.runs, at(29)), { weeks: 2, days: 3 });
  // on Tuesday the 24th the week in progress has only 2 days: the streak is the 1 earlier week, not broken
  assert.deepEqual(weekStreak(withRuns(...days(16, 17, 18, 23, 24)).runs, at(24)), { weeks: 1, days: 2 });
  assert.deepEqual(weekStreak([], at(29)), { weeks: 0, days: 0 });
  // a short run does not make an active day
  assert.equal(weekStreak([run(at(23), { ms: 20000 }), run(at(24), { ms: 20000 }), run(at(25), { ms: 20000 })], at(29)).weeks, 0);
  // two runs on one day are one day
  assert.equal(weekStreak([run(at(23)), run(at(23, 15)), run(at(24))], at(29)).days, 2);
});

test('todayMinutes adds up today only', () => {
  assert.equal(todayMinutes([run(at(28)), run(at(29, 8), { ms: 90000 }), run(at(29, 20), { ms: 30000 })], at(29, 22)), 2);
});

test('nextWpm: the next speed badge, nothing at the top', () => {
  assert.deepEqual([nextWpm(0), nextWpm(39), nextWpm(40), nextWpm(54), nextWpm(79), nextWpm(80), nextWpm(120)], [40, 40, 60, 60, 80, null, null]);
});

test('gain: only ever positive, only with two periods to compare', () => {
  const week = 7 * 86400000, now = at(29);
  assert.equal(gain([], now), null);
  assert.equal(gain([run(now - 1000, { wpm: 40 })], now), null); // nothing earlier to compare with
  assert.equal(gain([run(now - 3 * week, { wpm: 30 }), run(now - 1000, { wpm: 34 })], now), 4);
  assert.equal(gain([run(now - 3 * week, { wpm: 40 }), run(now - 1000, { wpm: 34 })], now), null); // a drop shows nothing
  assert.equal(gain([run(now - 3 * week, { wpm: 30 }), run(now - 1000, { wpm: 30.4 })], now), null); // under 1 wpm is noise
  assert.equal(gain([run(now - 3 * week, { wpm: 30 })], now), null); // nothing this week
});

test('earned: each badge on its own condition', () => {
  const e = (s) => earned(s, at(29)).sort();
  assert.deepEqual(e(emptyStore()), []);
  const s = emptyStore();
  s.course['en.u1.01'] = { stars: 0, wpm: 5, acc: 80, tries: 3 };
  assert.ok(!e(s).includes('first'));
  s.course['en.u1.01'].stars = 1;
  assert.ok(e(s).includes('first'));
  // units
  assert.ok(!e(s).includes('u1'));
  starUnit(s, 'de', 1);
  assert.ok(e(s).includes('u1') && !e(s).includes('u2'));
  // speed counts at 90 % accuracy or better, 100 % accuracy needs 50 characters
  const f = withRuns(run(1, { wpm: 61, acc: 80 }), run(2, { wpm: 45, acc: 92 }));
  assert.deepEqual(e(f), ['w40']);
  assert.deepEqual(e(withRuns(run(1, { wpm: 85, acc: 99 }))), ['w40', 'w60', 'w80']);
  assert.deepEqual(e(withRuns(run(1, { wpm: 85, acc: 99, chars: 29 }))), []); // a short burst proves nothing
  assert.deepEqual(e(withRuns(run(1, { acc: 100, chars: 49 }))), []);
  assert.deepEqual(e(withRuns(run(1, { acc: 100, chars: 50 }))), ['perfect']);
  // typed time
  const h = emptyStore(); h.typed = 3600000;
  assert.deepEqual(e(h), ['h1']);
  h.typed = 36000000;
  assert.deepEqual(e(h), ['h1', 'h10']);
  // weeks in a row
  const w = withRuns(...[2, 3, 4, 9, 10, 11, 16, 17, 18, 23, 24, 25].map((d) => run(at(d))));
  assert.deepEqual(e(w).filter((x) => x.startsWith('wk')), ['wk2']); // four weeks in a row: wk2 yes, wk8 not yet
  // benchmark: all three parts in one language
  const b = emptyStore();
  b.bench['en.words'] = { wpm: 1, acc: 1, t: 1 }; b.bench['en.text'] = { wpm: 1, acc: 1, t: 1 }; b.bench['de.num'] = { wpm: 1, acc: 1, t: 1 };
  assert.ok(!e(b).includes('bench'));
  b.bench['en.num'] = { wpm: 1, acc: 1, t: 1 };
  assert.ok(e(b).includes('bench'));
});

test('award: stamps new badges once and never removes them', () => {
  const s = withRuns(...[2, 3, 4, 9, 10, 11].map((d) => run(at(d), { wpm: 45 })));
  const first = award(s, at(11, 18));
  assert.deepEqual(first.sort(), ['w40', 'wk2']); // the week in progress already has 3 days
  assert.equal(s.badges.w40, at(11, 18));
  assert.deepEqual(award(s, at(12)), []); // idempotent
  assert.equal(s.badges.w40, at(11, 18)); // the stamp stays
  s.runs = [];
  award(s, at(29));
  assert.ok('wk2' in s.badges && 'w40' in s.badges); // runs trimmed away, badges stay
});

test('badge ids parse into a kind and a number; every id is listed once and passes the store filter', () => {
  assert.deepEqual([badgeInfo('first'), badgeInfo('u7'), badgeInfo('w60'), badgeInfo('h10'), badgeInfo('wk8'), badgeInfo('perfect'), badgeInfo('bench')],
    [{ kind: 'first', n: 0 }, { kind: 'unit', n: 7 }, { kind: 'wpm', n: 60 }, { kind: 'hours', n: 10 }, { kind: 'weeks', n: 8 }, { kind: 'perfect', n: 0 }, { kind: 'bench', n: 0 }]);
  assert.equal(new Set(BADGES).size, BADGES.length);
  const s = emptyStore();
  for (const id of BADGES) s.badges[id] = 1;
  assert.equal(Object.keys(sanitize(JSON.parse(JSON.stringify(s))).badges).length, BADGES.length);
  assert.equal(badgeInfo('nonsense'), null);
});

test('every badge has its own icon and a colour group', () => {
  const icons = BADGES.map(badgeIcon);
  for (const i of icons) assert.ok(i.startsWith('<svg') && i.endsWith('</svg>') && i.includes('aria-hidden="true"') && !/<script|http/.test(i));
  assert.equal(new Set(icons).size, BADGES.length, 'two badges share one icon');
  for (const id of BADGES) assert.ok(['gold', 'blue', 'ink'].includes(badgeHue(id)), id);
});
