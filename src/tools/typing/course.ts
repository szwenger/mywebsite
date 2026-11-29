// Typing course: which finger types which key, the generated lessons in eleven units, unlocking, the placement benchmark and lesson text. No DOM.
import { ROWS, type L } from './words.ts';
import { makeText, lettersText, rng, type Bench, type Kind, type LevelBest } from './logic.ts';

// ---- fingers ----

/** L = left hand, R = right hand; 1 thumb, 2 index, 3 middle, 4 ring, 5 pinky. */
export type Finger = 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';
export interface Step { fingers: Finger[]; shift?: Finger }

/** Finger by column of a ROWS string; rows are lined up for every layout here. */
const COLS: Finger[] = ['L5', 'L4', 'L3', 'L2', 'L2', 'R2', 'R2', 'R3', 'R4', 'R5', 'R5', 'R5'];
/** What Shift+1 ... Shift+0 types, per layout. */
export const SHIFTED: Record<L, string> = { en: '!@#$%^&*()', de: '!"§$%&/()=', ru: '!"№;%:?*()' };
/** Keys outside ROWS: character to [finger, needs Shift]. */
const EXTRA: Record<L, Record<string, [Finger, boolean]>> = {
  en: {
    '-': ['R5', false], '=': ['R5', false], '[': ['R5', false], ']': ['R5', false], '\\': ['R5', false], '`': ['L5', false],
    _: ['R5', true], '+': ['R5', true], '{': ['R5', true], '}': ['R5', true], '|': ['R5', true], '~': ['L5', true],
    '?': ['R5', true], ':': ['R5', true], '"': ['R5', true], '<': ['R3', true], '>': ['R4', true],
  },
  de: {
    '#': ['R5', false], '+': ['R5', false], '<': ['L5', false],
    "'": ['R5', true], '*': ['R5', true], '>': ['L5', true], ';': ['R3', true], ':': ['R4', true], _: ['R5', true], '?': ['R5', true],
  },
  ru: { '-': ['R5', false], '=': ['R5', false], 'ё': ['L5', false], ',': ['R5', true] },
};

const shiftFor = (f: Finger): Finger => (f[0] === 'L' ? 'R5' : 'L5');
function keyFinger(lang: L, ch: string): Finger | undefined {
  for (const row of ROWS[lang]) { const i = row.indexOf(ch); if (i >= 0) return COLS[i]; }
}

/** The finger (and Shift finger) for one character on the layout of `lang`; null when no single key types it. */
export function stepFor(lang: L, ch: string): Step | null {
  if ([...ch].length !== 1) return null;
  if (ch === ' ') return { fingers: ['L1', 'R1'] };
  const plain = keyFinger(lang, ch);
  if (plain) return { fingers: [plain] };
  const d = SHIFTED[lang].indexOf(ch);
  if (d >= 0) { const f = COLS[d]; return { fingers: [f], shift: shiftFor(f) }; }
  const lo = ch.toLowerCase();
  if (lo !== ch) { const f = keyFinger(lang, lo); if (f) return { fingers: [f], shift: shiftFor(f) }; }
  const x = EXTRA[lang][ch];
  if (x) return x[1] ? { fingers: [x[0]], shift: shiftFor(x[0]) } : { fingers: [x[0]] };
  // Latin letters and symbols typed on a German or Russian layout (code lessons): the US layout's fingers.
  return lang !== 'en' && /^[\x21-\x7e]$/.test(ch) ? stepFor('en', ch) : null;
}

// ---- lessons ----

export type LessonType = 'intro' | 'drill' | 'words' | 'text' | 'review' | 'test';
export interface Lesson {
  id: string; idx: number; unit: number; n: number; type: LessonType; kind: Kind;
  /** every character taught so far in this unit's key sequence (letter lessons type only these) */
  pool: string;
  /** the characters this lesson introduces */
  fresh: string;
  /** intro card topic: keys, shiftL, shiftR, punct, quotes, symbols */
  card?: string;
  words: number; secs: number; wpm: number; acc: number;
}

export const UNITS = 11;
const ACC = [85, 90, 90, 92, 92, 92, 94, 94, 94, 96, 96];
const alpha = (s: string) => [...s].filter((c) => /\p{L}/u.test(c)).join('');
const at = (row: string, cols: number[]) => cols.map((i) => row[i] ?? '').join('');

export function buildCourse(lang: L): Lesson[] {
  const out: Lesson[] = [];
  let unit = 0, n = 0;
  const begin = (u: number) => { unit = u; n = 0; };
  const add = (type: LessonType, kind: Kind, words: number, o: { pool?: string; fresh?: string; card?: string; secs?: number } = {}) => {
    const secs = o.secs ?? 0;
    out.push({ id: '', idx: 0, unit, n: ++n, type, kind, pool: o.pool ?? '', fresh: o.fresh ?? '', card: o.card, words: secs ? secs * 4 : words, secs, wpm: 0, acc: 0 });
  };
  const [num, top, home, bottom] = ROWS[lang];

  /** Units that teach one row, a finger group at a time: intro, drill per group, then words, review, test. */
  const keys = (u: number, base: string, groups: number[][], row: string, digits = false) => {
    begin(u);
    let pool = base;
    for (const g of groups) {
      const fresh = at(row, g).split('').filter((c) => (digits ? /\d/ : /\p{L}/u).test(c)).join('');
      pool += fresh;
      add('intro', 'letters', 12, { pool, fresh, card: 'keys' });
      add('drill', 'letters', 20, { pool, fresh });
    }
    const kind: Kind = digits ? 'numbers' : 'letters';
    add('words', kind, 20, { pool }); add('words', kind, 28, { pool });
    add('review', kind, 30, { pool });
    add('test', kind, 0, { pool, secs: 30 });
  };
  const rowGroups = [[3, 4, 5, 6], [2, 7], [1, 8], [0, 9, 10, 11]];
  keys(1, '', [[3, 6], [2, 7], [1, 8], [0, 9, 10, 11], [4, 5]], home);
  const homeKeys = alpha(home);
  keys(2, homeKeys, rowGroups, top);
  keys(3, homeKeys + alpha(top), rowGroups, bottom);

  const capsFresh = (cols: number[]) => alpha(at(home, cols)).toUpperCase();
  begin(4);
  add('intro', 'caps', 12, { card: 'shiftL', fresh: capsFresh([6, 7, 8]) }); add('drill', 'caps', 20);
  add('intro', 'caps', 12, { card: 'shiftR', fresh: capsFresh([1, 2, 3]) }); add('drill', 'caps', 20);
  add('words', 'caps', 25); add('words', 'caps', 35);
  add('text', 'sentences', 40);
  add('review', 'caps', 40);
  add('test', 'sentences', 0, { secs: 60 });

  begin(5);
  add('intro', 'punct', 12, { card: 'punct', fresh: ',.' }); add('drill', 'punct', 20);
  add('intro', 'punct', 12, { card: 'quotes', fresh: '"()' }); add('drill', 'punct', 20);
  add('words', 'punct', 25); add('words', 'punct', 35);
  add('text', 'sentences', 45);
  add('review', 'punct', 40);
  add('test', 'punct', 0, { secs: 60 }); add('test', 'sentences', 0, { secs: 60 });

  keys(6, '', [[3, 4, 5, 6], [2, 7], [1, 8], [0, 9]], num, true);

  begin(7);
  const sym = SHIFTED[lang];
  add('intro', 'code', 12, { card: 'symbols', fresh: sym.slice(0, 5) }); add('drill', 'code', 20);
  add('intro', 'code', 12, { card: 'symbols', fresh: sym.slice(5) }); add('drill', 'code', 20);
  add('text', 'code', 30); add('text', 'code', 40); add('text', 'code', 50);
  add('review', 'code', 50);
  add('test', 'code', 0, { secs: 60 });

  begin(8);
  for (const [k, w] of [['words', 25], ['words', 35], ['words', 45], ['long', 25], ['long', 35], ['long', 45]] as [Kind, number][]) add('words', k, w);
  add('review', 'words', 60);
  add('test', 'words', 0, { secs: 60 }); add('test', 'long', 0, { secs: 60 });

  begin(9);
  for (const w of [40, 53, 67, 80]) add('text', 'sentences', w);
  add('review', 'sentences', 60);
  for (const s of [60, 90, 120]) add('test', 'sentences', 0, { secs: s });

  // Speed and endurance: the goals go on from 40 to 85 wpm.
  begin(10);
  add('words', 'words', 50); add('words', 'long', 40);
  add('test', 'words', 0, { secs: 15 }); add('test', 'words', 0, { secs: 20 });
  add('words', 'words', 80); add('test', 'long', 0, { secs: 25 });
  add('review', 'words', 100);
  add('test', 'words', 0, { secs: 30 }); add('test', 'words', 0, { secs: 45 });

  begin(11);
  add('text', 'sentences', 80); add('text', 'sentences', 100);
  for (const [k, s] of [['sentences', 60], ['words', 90], ['sentences', 120], ['words', 150], ['sentences', 180]] as [Kind, number][]) add('test', k, 0, { secs: s });

  const core = out.filter((l) => l.unit <= 9).length;
  out.forEach((l, i) => {
    l.idx = i;
    l.id = `${lang}.u${l.unit}.${String(l.n).padStart(2, '0')}`;
    l.wpm = i < core ? Math.round(5 + 35 * i / (core - 1)) : Math.round(40 + 45 * (i - core + 1) / (out.length - core));
    l.acc = ACC[l.unit - 1];
  });
  return out;
}

/** The text of a lesson. Letter lessons draw from the taught keys, the new ones weighted up in intro and drill lessons. */
export function lessonText(l: Lesson, lang: L, seed: number): string {
  const r = rng(seed);
  if (l.kind === 'letters') return lettersText(lang, l.pool + l.fresh.repeat(l.type === 'intro' ? 3 : l.type === 'drill' ? 2 : 0), l.words, r);
  return makeText(l.kind, lang, l.words, r).replace(/[—–]/g, '-'); // no key types a long dash
}

// ---- placement benchmark ----

/** What a benchmark part measures: plain words, capitals and punctuation, numbers and symbols. */
export type Area = 'words' | 'text' | 'num';
export const AREAS: Area[] = ['words', 'text', 'num'];
const AREA_OF: Area[] = ['words', 'words', 'words', 'text', 'text', 'num', 'num', 'words', 'text', 'words', 'text'];
export const areaOf = (unit: number): Area => AREA_OF[unit - 1];
export const BENCH_KIND: Kind[] = ['words', 'sentences', 'numbers'];
export const BENCH_SECS = 30;

/** Text for part `i` (0 to 2) of the benchmark, long enough for the countdown. */
export function benchText(i: number, lang: L, seed: number) {
  const kind = BENCH_KIND[i];
  return { kind, secs: BENCH_SECS, text: makeText(kind, lang, BENCH_SECS * 4, rng(seed), 0).replace(/[—–]/g, '-') };
}

/** A lesson the benchmark of its language and area has already shown you can do. */
export function placed(l: Lesson, bench: Record<string, Bench>): boolean {
  const k = `${l.id.split('.', 1)[0]}.${areaOf(l.unit)}`;
  return Object.hasOwn(bench, k) && bench[k].wpm >= l.wpm && bench[k].acc >= l.acc;
}

// ---- progress ----

const starsOf = (course: Record<string, LevelBest>, l: Lesson) => (Object.hasOwn(course, l.id) ? course[l.id].stars : 0);
/** Passed with a star, or placed by the benchmark. */
const cleared = (course: Record<string, LevelBest>, bench: Record<string, Bench>, l: Lesson) => starsOf(course, l) >= 1 || placed(l, bench);

/** Open when it is the first, the one before is cleared, or the benchmark already placed it. */
export const lessonUnlocked = (lessons: Lesson[], idx: number, course: Record<string, LevelBest>, bench: Record<string, Bench>) =>
  idx === 0 || cleared(course, bench, lessons[idx - 1]) || placed(lessons[idx], bench);

/** The first lesson that is not cleared, or the last one when everything is. */
export function continueAt(lessons: Lesson[], course: Record<string, LevelBest>, bench: Record<string, Bench>): number {
  const i = lessons.findIndex((l) => !cleared(course, bench, l));
  return i < 0 ? lessons.length - 1 : i;
}

export function unitStats(lessons: Lesson[], course: Record<string, LevelBest>, unit: number) {
  const ls = lessons.filter((l) => l.unit === unit);
  return { done: ls.filter((l) => starsOf(course, l) >= 1).length, total: ls.length, stars: ls.reduce((a, l) => a + starsOf(course, l), 0) };
}
