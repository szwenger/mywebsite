// Quiet rewards: badges, the week streak, the daily minutes, the next goal. Pure, so it can be tested; the page only draws what these return.
import { AREAS, buildCourse, UNITS } from './course.ts';
import { ymd, type Run, type Store } from './logic.ts';
import type { L } from './words.ts';

const DAY = 86400000, LANGS: L[] = ['en', 'de', 'ru'];
const WPM_BADGES = [40, 60, 80];
const r1 = (n: number) => Math.round(n * 10) / 10;

export const BADGES = [
  'first', ...Array.from({ length: UNITS }, (_, i) => `u${i + 1}`), 'perfect', ...WPM_BADGES.map((n) => `w${n}`), 'h1', 'h10', 'wk2', 'wk8', 'bench',
];

export type BadgeKind = 'first' | 'unit' | 'perfect' | 'wpm' | 'hours' | 'weeks' | 'bench';
/** What a badge id means: its kind, and the number in it (unit, wpm, hours, weeks). */
export function badgeInfo(id: string): { kind: BadgeKind; n: number } | null {
  if (id === 'first' || id === 'perfect' || id === 'bench') return { kind: id, n: 0 };
  const m = /^(u|wk|w|h)(\d+)$/.exec(id);
  if (!m) return null;
  return { kind: ({ u: 'unit', wk: 'weeks', w: 'wpm', h: 'hours' } as const)[m[1] as 'u'], n: +m[2] };
}

/** The name of a badge in the page's language; the id itself when unknown. */
export function badgeName(s: Record<string, string>, id: string): string {
  const b = badgeInfo(id);
  if (!b) return id;
  const t = s[({ first: 'bFirst', unit: 'bUnit', perfect: 'bPerfect', wpm: 'bWpm', hours: 'bHours', weeks: 'bWeeks', bench: 'bBench' } as const)[b.kind]] ?? id;
  return t.replace('{n}', String(b.n));
}

/** Days of at least a minute of typing count as practice days; a week (Monday first) with 3 of them keeps the streak going. */
const ACTIVE_MS = 60000, WEEK_DAYS = 3;
function practiceDays(runs: Run[]): Set<string> {
  const ms: Record<string, number> = {};
  for (const r of runs) { const k = ymd(new Date(r.t)); ms[k] = (ms[k] ?? 0) + r.ms; }
  return new Set(Object.keys(ms).filter((k) => ms[k] >= ACTIVE_MS));
}
const mondayOf = (t: number) => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); };

/** Consecutive weeks with 3 practice days, up to now. The week in progress adds to the count once it has 3 days and never breaks it before. `days` is its count so far. */
export function weekStreak(runs: Run[], now: number): { weeks: number; days: number } {
  const per: Record<string, number> = {};
  for (const k of practiceDays(runs)) { const [y, m, d] = k.split('-').map(Number); const w = ymd(mondayOf(new Date(y, m - 1, d).getTime())); per[w] = (per[w] ?? 0) + 1; }
  let m = mondayOf(now), weeks = 0;
  const days = per[ymd(m)] ?? 0;
  if (days >= WEEK_DAYS) weeks++;
  for (m = new Date(m.getFullYear(), m.getMonth(), m.getDate() - 7); (per[ymd(m)] ?? 0) >= WEEK_DAYS; m = new Date(m.getFullYear(), m.getMonth(), m.getDate() - 7)) weeks++;
  return { weeks, days };
}

/** Minutes typed on the day of `now`. */
export function todayMinutes(runs: Run[], now: number): number {
  const k = ymd(new Date(now));
  return runs.filter((r) => ymd(new Date(r.t)) === k).reduce((p, r) => p + r.ms, 0) / 60000;
}

/** The fastest run with 90 % accuracy or better and at least 30 characters: a run full of mistakes or a short burst earns nothing. */
export const bestWpm = (runs: Run[]) => runs.reduce((m, r) => (r.acc >= 90 && r.chars >= 30 ? Math.max(m, r.wpm) : m), 0);
/** The next speed badge above `best`, or null once all are earned. */
export const nextWpm = (best: number): number | null => WPM_BADGES.find((n) => n > best) ?? null;

/** Average speed of the last 7 days minus the average of up to 20 runs before them. Null unless it is at least 1 wpm up: a dip is never shown. */
export function gain(runs: Run[], now: number): number | null {
  const cut = now - 7 * DAY;
  const recent = runs.filter((r) => r.t > cut), before = runs.filter((r) => r.t <= cut).slice(-20);
  if (!recent.length || !before.length) return null;
  const avg = (a: Run[]) => a.reduce((p, r) => p + r.wpm, 0) / a.length;
  const d = r1(avg(recent) - avg(before));
  return d >= 1 ? d : null;
}

const courses: Partial<Record<L, ReturnType<typeof buildCourse>>> = {};
const unitDone = (st: Store, unit: number) => LANGS.some((lang) => {
  const ls = (courses[lang] ??= buildCourse(lang)).filter((l) => l.unit === unit);
  return ls.length > 0 && ls.every((l) => (st.course[l.id]?.stars ?? 0) >= 1);
});

/** Every badge the progress deserves right now. */
export function earned(st: Store, now: number): string[] {
  const out: string[] = [];
  if (Object.values(st.course).some((b) => b.stars >= 1)) out.push('first');
  for (let u = 1; u <= UNITS; u++) if (unitDone(st, u)) out.push(`u${u}`);
  if (st.runs.some((r) => r.acc === 100 && r.chars >= 50)) out.push('perfect');
  const best = bestWpm(st.runs);
  for (const n of WPM_BADGES) if (best >= n) out.push(`w${n}`);
  if (st.typed >= 3600000) out.push('h1');
  if (st.typed >= 36000000) out.push('h10');
  const weeks = weekStreak(st.runs, now).weeks;
  if (weeks >= 2) out.push('wk2');
  if (weeks >= 8) out.push('wk8');
  if (LANGS.some((lang) => AREAS.every((a) => st.bench[`${lang}.${a}`]))) out.push('bench');
  return out;
}

/** Stamps the badges not yet earned with `now` and returns them. Badges are never taken back: runs are capped, the badge stays. */
export function award(st: Store, now: number): string[] {
  const fresh = earned(st, now).filter((id) => !(id in st.badges));
  for (const id of fresh) st.badges[id] = now;
  return fresh;
}
