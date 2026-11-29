import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ROWS } from '../src/tools/typing/words.ts';
import { stepFor, buildCourse, lessonText, lessonUnlocked, continueAt, unitStats, UNITS, AREAS, areaOf, placed, benchText } from '../src/tools/typing/course.ts';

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
    assert.ok(ls.length >= 105 && ls.length <= 130, `${lang} ${ls.length}`);
    assert.equal(UNITS, 11);
    assert.equal(ls[94].wpm, 40, 'the first nine units keep their goals');
    assert.equal(ls[94].unit, 9);
    assert.equal(ls.at(-1).wpm, 85);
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
  assert.equal(lessonUnlocked(ls, 0, {}, {}), true);
  assert.equal(lessonUnlocked(ls, 1, {}, {}), false);
  assert.equal(lessonUnlocked(ls, 1, { [ls[0].id]: star() }, {}), true);
  const junk = { junk: star(), 'en.u9.99': star() };
  assert.equal(lessonUnlocked(ls, 1, junk, {}), false);
  assert.equal(continueAt(ls, {}, {}), 0);
  assert.equal(continueAt(ls, junk, {}), 0);
  const first5 = Object.fromEntries(ls.slice(0, 5).map((l) => [l.id, star()]));
  assert.equal(continueAt(ls, first5, {}), 5);
  const all = Object.fromEntries(ls.map((l) => [l.id, star(0, 3)]));
  assert.equal(continueAt(ls, all, {}), ls.length - 1);
  const u1 = ls.filter((l) => l.unit === 1);
  assert.deepEqual(unitStats(ls, { [ls[0].id]: star(0, 2), [ls[1].id]: star(0, 1), [ls[2].id]: { stars: 0, wpm: 1, acc: 1, tries: 3 } }, 1), { done: 2, total: u1.length, stars: 3 });
});

test('placement: a lesson is open without stars when the benchmark of its area meets its goal', () => {
  assert.deepEqual(AREAS, ['words', 'text', 'num']);
  const ls = buildCourse('en');
  for (const l of ls) assert.ok(AREAS.includes(areaOf(l.unit)), `unit ${l.unit}`);
  assert.deepEqual([1, 4, 6, 7, 9, 11].map(areaOf), ['words', 'text', 'num', 'num', 'text', 'text']);
  const fast = { 'en.words': { wpm: 60, acc: 97, t: 1 } };
  const open = ls.filter((l) => placed(l, fast));
  assert.ok(open.length > 20);
  assert.ok(open.every((l) => areaOf(l.unit) === 'words' && l.wpm <= 60 && l.acc <= 97));
  assert.ok(!placed(ls[0], {}) && !placed(ls[0], { 'de.words': fast['en.words'] }), 'other language and no result place nothing');
  assert.ok(!placed(ls[0], { 'en.words': { wpm: 60, acc: 70, t: 1 } }), 'sloppy typing places nothing');
  // open lessons are a prefix inside the area, and the first lesson after them unlocks without a star
  const idx = open.map((l) => l.idx);
  assert.ok(ls.filter((l) => areaOf(l.unit) === 'words' && l.idx <= idx.at(-1)).every((l) => placed(l, fast)));
  assert.equal(lessonUnlocked(ls, 5, {}, fast), true);
  assert.equal(lessonUnlocked(ls, ls.find((l) => areaOf(l.unit) === 'text').idx, {}, {}), false);
  // continue picks the first lesson that is neither starred nor placed
  const all = { 'en.words': { wpm: 90, acc: 100, t: 1 }, 'en.text': { wpm: 90, acc: 100, t: 1 }, 'en.num': { wpm: 90, acc: 100, t: 1 } };
  assert.equal(continueAt(ls, {}, all), ls.length - 1);
  const stepped = continueAt(ls, {}, fast);
  assert.ok(!placed(ls[stepped], fast) && ls.slice(0, stepped).every((l) => placed(l, fast)));
  assert.equal(lessonUnlocked(ls, stepped, {}, fast), true);
  // another language is separate
  assert.equal(placed(buildCourse('de')[0], fast), false);
});

test('benchmark text: three 30 second parts with text for the whole countdown', () => {
  for (const lang of LANGS) for (const [i, area] of AREAS.entries()) {
    const { kind, secs, text } = benchText(i, lang, 1);
    assert.equal(secs, 30);
    assert.ok(text.split(' ').length >= secs * 4, `${lang} ${area}`);
    if (area === 'text') assert.ok(/[A-ZА-ЯÄÖÜ]/.test(text) && /[.,]/.test(text), `${lang} text has capitals and punctuation`);
    if (area === 'num') assert.ok(/\d/.test(text), `${lang} num has digits`);
    assert.ok(kind);
  }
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
  'newKeys', 'useFinger', 'shiftWith', 'lockedLesson', 'placedLesson', 'benchBtn', 'benchHint', 'benchTitle', 'benchNext', 'benchPart', 'benchDone', 'benchSum', 'benchNone',
  'themeLabel', 'theme_site', 'theme_paper', 'theme_night', 'theme_amber', 'soundLabel',
  'weekLine', 'goalLabel', 'goalLine', 'nextBadge', 'gainLine', 'newBadge', 'badgesH', 'badgeCount', 'badgeLocked', 'bFirst', 'bUnit', 'bPerfect', 'bWpm', 'bHours', 'bWeeks', 'bBench',
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((n) => [`cu${n}`, `cd${n}`]),
  ...['intro', 'drill', 'words', 'text', 'review', 'test'].map((t) => `type_${t}`),
  ...['L', 'R'].flatMap((h) => [1, 2, 3, 4, 5].map((n) => `fn_${h}${n}`)),
  ...['keys', 'shiftL', 'shiftR', 'punct', 'quotes', 'symbols'].map((a) => `adv_${a}`),
];
const HOOKS = ['data-tab="course"', 'data-view="course"', 'data-course-map', 'data-course-continue', 'data-course-intro', 'data-course-go', 'data-course-back', 'data-hands', 'name="hands"', 'data-bench', 'data-prog', 'name="goal"', 'data-goal-bar', 'data-badge', 'data-badges', 'name="theme"', 'name="sound"'];
test('built page: course hooks and strings in en, de, ru', () => {
  const pages = {};
  for (const [lang, dir] of [['en', ''], ['de', 'de/'], ['ru', 'ru/']]) {
    const p = `dist/${dir}tools/typing/index.html`;
    assert.ok(existsSync(p), `${p} missing, build first`);
    const html = readFileSync(p, 'utf8');
    for (const h of HOOKS) assert.ok(html.includes(h), `${lang}: ${h}`);
    for (const h of ['data-view="levels"', 'data-tab="levels"', 'name="all"', 'name="call"']) assert.ok(!html.includes(h), `${lang}: ${h} should be gone`);
    const data = JSON.parse(/data-s="([^"]*)"/.exec(html)[1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    for (const k of KEYS) assert.ok(typeof data[k] === 'string' && data[k] && data[k] !== 'undefined', `${lang}: string ${k}`);
    pages[lang] = data;
  }
  for (const lang of ['de', 'ru']) for (const k of ['tabCourse', 'continue', 'introStart', 'weekLine', 'goalLabel', 'bFirst', 'themeLabel', 'soundLabel', 'theme_paper']) assert.notEqual(pages[lang][k], pages.en[k], `${lang} ${k} still English`);
  for (const lang of ['en', 'de', 'ru']) {
    const d = pages[lang];
    for (const [k, ph] of [['weekLine', ['weeks', 'days']], ['goalLine', ['done', 'goal']], ['nextBadge', ['n', 'best']], ['gainLine', ['n']], ['newBadge', ['name']], ['bUnit', ['n']], ['bWpm', ['n']], ['bHours', ['n']], ['bWeeks', ['n']]])
      for (const x of ph) assert.ok(d[k].includes(`{${x}}`), `${lang}: ${k} lacks {${x}}`);
  }
});
