import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROWS } from '../src/tools/typing/words.ts';
import { stepFor, buildCourse, lessonText, lessonUnlocked, continueAt, unitStats, UNITS } from '../src/tools/typing/course.ts';

const LANGS = ['en', 'de', 'ru'];

test('every key of every layout has exactly one finger and no shift; spot checks', () => {
  for (const lang of LANGS) for (const row of ROWS[lang]) for (const ch of row) {
    const s = stepFor(lang, ch);
    assert.ok(s && s.fingers.length === 1 && !s.shift, `${lang} ${ch}`);
  }
  const f = (l, c) => stepFor(l, c)?.fingers[0];
  assert.deepEqual([f('en', 'f'), f('en', 'j'), f('en', 'a'), f('en', ';'), f('en', '5')], ['L2', 'R2', 'L5', 'R5', 'L2']);
  assert.equal(f('de', 'ö'), 'R5');
  assert.deepEqual([f('ru', 'а'), f('ru', 'о')], ['L2', 'R2']);
  assert.deepEqual(stepFor('en', 'A'), { fingers: ['L5'], shift: 'R5' });
  assert.equal(stepFor('en', 'J').shift, 'L5');
  assert.deepEqual(stepFor('en', ' '), { fingers: ['L1', 'R1'] });
  assert.equal(stepFor('en', '€'), null);
  assert.equal(stepFor('en', ''), null);
  assert.deepEqual(stepFor('ru', ','), { fingers: ['R5'], shift: 'L5' });
  assert.deepEqual(stepFor('de', '='), { fingers: ['R5'], shift: 'L5' });
});

test('coverage: every character of every lesson text has a finger step', () => {
  for (const lang of LANGS) {
    const missing = new Set();
    for (const l of buildCourse(lang)) for (let seed = 1; seed <= 5; seed++) {
      for (const ch of lessonText(l, lang, seed)) if (!/\s/.test(ch) && !stepFor(lang, ch)) missing.add(ch);
    }
    assert.deepEqual([...missing], [], `${lang}: no finger for ${[...missing].join(' ')}`);
  }
});

test('no leakage: letter lessons only use keys taught so far, intro lessons show the new keys', () => {
  for (const lang of LANGS) {
    const lessons = buildCourse(lang);
    for (const l of lessons.filter((x) => x.kind === 'letters')) for (let seed = 1; seed <= 5; seed++) {
      const t = lessonText(l, lang, seed);
      for (const ch of t.replace(/ /g, '')) assert.ok(l.pool.includes(ch), `${l.id} seed ${seed}: ${ch} not in ${l.pool}`);
      if (l.type === 'intro') assert.ok([...l.fresh].some((c) => t.includes(c)), `${l.id} shows none of ${l.fresh}`);
    }
  }
  assert.equal(buildCourse('en')[0].fresh, 'fj');
  assert.equal(buildCourse('ru')[0].fresh, 'ао');
});

test('shape: count, ids, units, goals, timed lessons', () => {
  for (const lang of LANGS) {
    const ls = buildCourse(lang);
    assert.ok(ls.length >= 90 && ls.length <= 130, `${lang} ${ls.length}`);
    assert.equal(new Set(ls.map((l) => l.id)).size, ls.length);
    ls.forEach((l, i) => {
      assert.ok(l.id.startsWith(`${lang}.u`) && /^[\w.-]{1,40}$/.test(l.id), l.id);
      assert.equal(l.idx, i);
      if (i) assert.ok(l.wpm >= ls[i - 1].wpm, `${l.id} wpm`);
      if (l.secs) assert.ok(l.words >= l.secs * 4, `${l.id} words`);
      assert.ok(l.words > 0 && l.acc > 0);
    });
    for (let u = 1; u <= UNITS; u++) {
      const ns = ls.filter((l) => l.unit === u).map((l) => l.n);
      assert.ok(ns.length > 0, `${lang} unit ${u}`);
      assert.deepEqual(ns, ns.map((_, i) => i + 1));
    }
    assert.ok(ls[0].acc < ls.at(-1).acc);
  }
});

test('unlock, continue and unit stats', () => {
  const ls = buildCourse('en');
  const star = (n, stars = 1) => ({ stars, wpm: 20, acc: 95, tries: 1 });
  assert.equal(lessonUnlocked(ls, 0, {}, false), true);
  assert.equal(lessonUnlocked(ls, 1, {}, false), false);
  assert.equal(lessonUnlocked(ls, 1, { [ls[0].id]: star() }, false), true);
  assert.equal(lessonUnlocked(ls, 1, {}, true), true);
  const junk = { junk: star(), 'en.u9.99': star() };
  assert.equal(lessonUnlocked(ls, 1, junk, false), false);
  assert.equal(continueAt(ls, {}, false), 0);
  assert.equal(continueAt(ls, junk, false), 0);
  const first5 = Object.fromEntries(ls.slice(0, 5).map((l) => [l.id, star()]));
  assert.equal(continueAt(ls, first5, false), 5);
  assert.equal(continueAt(ls, { [ls[0].id]: star(), [ls[2].id]: star() }, true), 1);
  const all = Object.fromEntries(ls.map((l) => [l.id, star(0, 3)]));
  assert.equal(continueAt(ls, all, false), ls.length - 1);
  const u1 = ls.filter((l) => l.unit === 1);
  assert.deepEqual(unitStats(ls, { [ls[0].id]: star(0, 2), [ls[1].id]: star(0, 1), [ls[2].id]: { stars: 0, wpm: 1, acc: 1, tries: 3 } }, 1), { done: 2, total: u1.length, stars: 3 });
});

test('the hand guide draws ten fingers once each, escapes its label and loads nothing', async () => {
  const { handsSvg } = await import('../src/tools/typing/hands.ts');
  const svg = handsSvg('a "b" <c>');
  const fs = [...svg.matchAll(/data-f="([LR][1-5])"/g)].map((m) => m[1]).sort();
  assert.deepEqual(fs, ['L1', 'L2', 'L3', 'L4', 'L5', 'R1', 'R2', 'R3', 'R4', 'R5']);
  assert.ok(svg.startsWith('<svg') && svg.includes('role="img"'));
  assert.ok(svg.includes('aria-label="a &quot;b&quot; &lt;c&gt;"'));
  assert.ok(!/<script|http|xlink:href/.test(svg));
});

import { readFileSync, existsSync } from 'node:fs';
const KEYS = [
  'tabCourse', 'courseHint', 'courseFail', 'courseDone', 'continue', 'unitN', 'lessonN', 'lessonsSum', 'introStart', 'introBack', 'handsLabel', 'nextLesson', 'passedLesson',
  'newKeys', 'useFinger', 'shiftWith', 'lockedLesson', 'unlockAllC', 'unlockAll',
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [`cu${n}`, `cd${n}`]),
  ...['intro', 'drill', 'words', 'text', 'review', 'test'].map((t) => `type_${t}`),
  ...['L', 'R'].flatMap((h) => [1, 2, 3, 4, 5].map((n) => `fn_${h}${n}`)),
  ...['keys', 'shiftL', 'shiftR', 'punct', 'quotes', 'symbols'].map((a) => `adv_${a}`),
];
const HOOKS = ['data-tab="course"', 'data-view="course"', 'data-course-map', 'data-course-continue', 'data-course-intro', 'data-course-go', 'data-course-back', 'data-hands', 'name="hands"', 'name="call"'];
test('built page: course hooks and strings in en, de, ru', () => {
  const pages = {};
  for (const [lang, dir] of [['en', ''], ['de', 'de/'], ['ru', 'ru/']]) {
    const p = `dist/${dir}tools/typing/index.html`;
    assert.ok(existsSync(p), `${p} missing, build first`);
    const html = readFileSync(p, 'utf8');
    for (const h of HOOKS) assert.ok(html.includes(h), `${lang}: ${h}`);
    const data = JSON.parse(/data-s="([^"]*)"/.exec(html)[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    for (const k of KEYS) assert.ok(typeof data[k] === 'string' && data[k] && data[k] !== 'undefined', `${lang}: string ${k}`);
    pages[lang] = data;
  }
  for (const lang of ['de', 'ru']) for (const k of ['tabCourse', 'continue', 'introStart']) assert.notEqual(pages[lang][k], pages.en[k], `${lang} ${k} still English`);
});
