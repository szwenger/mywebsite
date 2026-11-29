// Typing trainer UI: tabs, the typing stage, the course benchmark, statistics. Rules and maths are in logic.ts, drawing in charts.ts.
import {
  Engine, KINDS, emptyStore, keyRows, makeText, record, recordBench, rng, sanitize, exportJson, parseImport, merge, recordLesson, slowKeys, starsFor, summarize, totals, weakKeys, calendar, backupAdvice,
  type Kind, type Run, type Store,
} from './logic';
import { decodeSync, encodeSync, syncHash, syncPayloadOf, syncSupported } from './sync';
import { canWrite, fileBackupSupported, forgetHandle, loadHandle, pickBackupFile, saveHandle, writeBackup, type BackupHandle } from './filebackup';
import { download, slideIn } from '../dom';
import { calChart, histChart, keyboard, runChart, trendChart, type Labels } from './charts';
import { ROWS, type L } from './words';
import { AREAS, benchText, buildCourse, lessonText, placed, type Lesson } from './course';
import { award, badgeName, BADGES } from './progress';
import { badgeHue, badgeIcon } from './badges';
import { applyTheme, player, themeOf } from './look';

const root = document.querySelector<HTMLElement>('[data-typing]');
if (root) init(root);

function init(root: HTMLElement) {
  const s = JSON.parse(root.dataset.s!) as Labels;
  const pageLang = root.dataset.lang as L;
  const $ = <T extends HTMLElement>(sel: string) => root.querySelector<T>(sel)!;
  const $$ = <T extends HTMLElement>(sel: string) => [...root.querySelectorAll<T>(sel)];
  const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));

  // ---- storage (localStorage only; every access may throw) ----
  const SKEY = 'galuin-typing', PKEY = 'galuin-typing-prefs';
  let storable = true;
  const read = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null'); } catch { storable = false; return null; } };
  const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { storable = false; $('[data-nostore]').hidden = false; } };
  const store: Store = sanitize(read(SKEY));
  const saved = (read(PKEY) ?? {}) as Partial<{ lang: L; limit: string; kind: Kind; keys: boolean; hands: boolean; goal: number; theme: string; sound: boolean }>;
  const prefs = {
    lang: (['en', 'de', 'ru'].includes(saved.lang as string) ? saved.lang : pageLang) as L,
    limit: saved.limit ?? '30s',
    kind: (KINDS.includes(saved.kind as Kind) ? saved.kind : 'words') as Kind,
    keys: saved.keys !== false,
    /** the finger guide in course lessons; unset = on in the first three units */
    hands: typeof saved.hands === 'boolean' ? saved.hands : undefined,
    /** minutes a day the Course strip measures against */
    goal: [5, 10, 15, 20, 30].includes(saved.goal as number) ? (saved.goal as number) : 10,
    /** colours of the typing box; "site" follows the light/dark toggle */
    theme: themeOf(saved.theme),
    /** key click and error tone; off until the visitor turns it on */
    sound: saved.sound === true,
  };
  const snd = player(() => { const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; return C ? new C() : null; });
  if (!storable) $('[data-nostore]').hidden = false;
  const savePrefs = () => write(PKEY, prefs);

  // Every change to the progress goes through save(): store it, ask the browser not to evict it (once), and refresh the backup file.
  let persisted = false;
  const persistOnce = () => {
    if (persisted || !storable) return;
    persisted = true;
    try { Promise.resolve(navigator.storage?.persist?.()).catch(() => {}); } catch { /* not available */ }
  };
  function save() {
    write(SKEY, store);
    persistOnce();
    scheduleFile();
  }
  /** Progress just left the browser (export, backup file, sync link): the nudge starts counting from now. */
  function touchBackup(now = Date.now()) {
    store.lastBackup = now;
    write(SKEY, store);
    updateNudge();
  }
  const status = $('[data-backup-status]');
  const rtf = new Intl.RelativeTimeFormat(pageLang, { numeric: 'auto' });
  function ago(t: number) {
    const min = Math.round((Date.now() - t) / 60000);
    if (min < 1) return rtf.format(0, 'second');
    if (min < 60) return rtf.format(-min, 'minute');
    const h = Math.round(min / 60);
    return h < 24 ? rtf.format(-h, 'hour') : rtf.format(-Math.round(h / 24), 'day');
  }
  function updateNudge() {
    const a = backupAdvice(store, Date.now());
    status.dataset.state = !store.lastBackup ? 'none' : a.stale ? 'stale' : 'fresh';
    status.lastElementChild!.textContent = store.lastBackup ? fill(s.stLast, { when: ago(store.lastBackup) }) : s.stNever;
    for (const el of $$('[data-nudge]')) {
      el.hidden = !(storable && a.stale);
      if (!el.hidden) el.textContent = fill(s.nudge, { n: a.runsSince });
    }
  }

  // ---- tabs ----
  type View = 'quick' | 'course' | 'stats' | 'play';
  let view: View = 'quick', origin: View = 'quick';
  const ORDER: View[] = ['quick', 'course', 'stats', 'play'];
  function show(v: View) {
    const dir = ORDER.indexOf(v) > ORDER.indexOf(view) ? 1 : -1, was = view;
    if (v !== 'play') { stop(); origin = v; }
    view = v;
    for (const el of $$('[data-view]')) el.hidden = el.dataset.view !== v;
    if (v !== was) slideIn($(`[data-view="${v}"]`), dir); // the next step arrives from the side you are heading to
    for (const b of $$<HTMLButtonElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === v || (v === 'play' && b.dataset.tab === origin)));
    if (v === 'course') showCourse();
    if (v === 'stats') renderStats();
  }
  for (const b of $$<HTMLButtonElement>('[data-tab]')) b.addEventListener('click', () => show(b.dataset.tab as View));

  // ---- language and quick-start options ----
  const langSel = $<HTMLSelectElement>('[name="lang"]');
  const kindSel = $<HTMLSelectElement>('[name="kind"]');
  const limitSel = $<HTMLSelectElement>('[name="limit"]');
  langSel.value = prefs.lang; kindSel.value = prefs.kind; limitSel.value = prefs.limit;
  if (limitSel.value !== prefs.limit) limitSel.value = '30s';
  langSel.addEventListener('change', () => { prefs.lang = langSel.value as L; savePrefs(); if (view === 'stats') renderStats(); if (view === 'course') cu?.render(); });
  kindSel.addEventListener('change', () => { prefs.kind = kindSel.value as Kind; savePrefs(); });
  limitSel.addEventListener('change', () => { prefs.limit = limitSel.value; savePrefs(); });
  $('[data-start]').addEventListener('click', () => startQuick());

  const limitOf = (v: string) => (v.endsWith('s') ? { secs: parseInt(v), words: parseInt(v) * 4 } : { secs: 0, words: parseInt(v) });
  const kindName = (k: Kind) => s[`kind_${k}`];

  const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);
  const goal = (lv: { wpm: number; acc: number }) => fill(s.goal, { wpm: lv.wpm, acc: lv.acc });

  // ---- course (the map and the finger guide live in course-ui.ts, loaded on first use) ----
  type CourseUi = ReturnType<typeof import('./course-ui').mountCourse>;
  let cu: CourseUi | null = null, cuLoad: Promise<void> | null = null;
  function showCourse() {
    if (cu) return cu.render();
    cuLoad ??= import('./course-ui').then((m) => {
      cu = m.mountCourse({ host: $('[data-view="course"]'), hands: $('[data-hands]'), s, lang: () => prefs.lang, store, start: startLesson, goal: () => prefs.goal, setGoal: (n) => { prefs.goal = n; savePrefs(); } });
      if (view === 'course') cu.render();
    }).catch(() => { cuLoad = null; $('[data-course-fail]').hidden = false; });
  }
  /** A lesson starts straight away; one that teaches new keys opens its intro card first. */
  function startLesson(l: Lesson) {
    const go = () => begin({ mode: 'course', kind: l.kind, lang: l.id.split('.')[0] as L, words: l.words, secs: l.secs, lesson: l });
    if (l.type === 'intro' && cu) { show('course'); cu.intro(l, go); } else go();
  }

  // ---- stage ----
  const box = $('[data-text]');
  const inner = $('[data-text-inner]');
  const input = $<HTMLInputElement>('.tt-in');
  const hint = $('[data-hint]');
  const kbEl = $('[data-kb]');
  const result = $('[data-result]');
  const live = { time: $('[data-live="time"]'), wpm: $('[data-live="wpm"]'), acc: $('[data-live="acc"]') };
  let engine: Engine | null = null;
  let spans: HTMLElement[] = [];
  let cfg: { mode: 'quick' | 'course' | 'bench'; lesson?: Lesson; /** part 0 to 2 of the Find my level benchmark */ bench?: number; kind: Kind; lang: L; words: number; secs: number } | null = null;
  let t0 = 0, timer = 0, ended = false;

  function stop() { clearInterval(timer); timer = 0; t0 = 0; }

  function startQuick() {
    const { secs, words } = limitOf(prefs.limit);
    begin({ mode: 'quick', kind: prefs.kind, lang: prefs.lang, words, secs });
  }
  function startBench(i: number) { const b = benchText(i, prefs.lang, 1); begin({ mode: 'bench', bench: i, kind: b.kind, lang: prefs.lang, words: b.secs * 4, secs: b.secs }); }

  function begin(c: NonNullable<typeof cfg>) {
    stop();
    cfg = c;
    ended = false;
    const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
    const text = c.bench !== undefined ? benchText(c.bench, c.lang, seed).text : c.lesson ? lessonText(c.lesson, c.lang, seed) : makeText(c.kind, c.lang, c.words, rng(seed), 0);
    engine = new Engine(text);
    inner.replaceChildren(...[...text].map((ch) => Object.assign(document.createElement('span'), { className: 'c', textContent: ch })));
    spans = [...inner.children] as HTMLElement[];
    inner.style.transform = '';
    result.hidden = true;
    box.hidden = false;
    $('[data-live-row]').hidden = false;
    $('[data-title]').textContent = c.lesson ? `${fill(s.unitN, { n: c.lesson.unit })} · ${fill(s.lessonN, { n: c.lesson.n })} · ${s[`type_${c.lesson.type}`]}` : c.bench !== undefined ? `${fill(s.benchTitle, { n: c.bench + 1 })} · ${kindName(c.kind)}` : `${s.tabQuick} · ${c.secs ? fill(s.secondsN, { n: c.secs }) : fill(s.wordsN, { n: c.words })} · ${kindName(c.kind)}`;
    $('[data-goal]').textContent = c.lesson ? goal(c.lesson) : '';
    $('[data-hands]').hidden = !c.lesson;
    if (c.lesson) cu?.guide.show(prefs.hands ?? c.lesson.unit <= 3);
    live.time.textContent = c.secs ? String(c.secs) : '0';
    live.wpm.textContent = '0'; live.acc.textContent = '100%';
    buildKeyboard(c.lang);
    $<HTMLInputElement>('[name="keys"]').checked = prefs.keys;
    kbEl.hidden = !prefs.keys;
    $('[data-keys-label]').hidden = false;
    mark();
    show('play');
    focusInput();
    hint.hidden = document.activeElement === input;
  }

  const focusInput = () => input.focus({ preventScroll: true });
  box.addEventListener('pointerdown', () => setTimeout(focusInput));
  input.addEventListener('focus', () => { hint.hidden = true; });
  input.addEventListener('blur', () => { if (view === 'play' && !ended) hint.hidden = false; });
  hint.addEventListener('click', focusInput);

  function mark() {
    if (!engine) return;
    const i = engine.typed.length;
    spans.forEach((sp, k) => { sp.classList.toggle('cur', k === i); });
    const cur = spans[Math.min(i, spans.length - 1)];
    const lh = parseFloat(getComputedStyle(inner).lineHeight) || 40;
    inner.style.transform = `translateY(${-Math.max(0, cur.offsetTop - lh)}px)`;
    const next = engine.text[i];
    for (const k of kbEl.querySelectorAll('.on')) k.classList.remove('on');
    if (cfg?.lesson) cu?.guide.set(next, cfg.lang);
    if (next) kbEl.querySelector(`[data-k="${CSS.escape(next === ' ' ? 'space' : next.toLowerCase())}"]`)?.classList.add('on');
  }

  function press(ch: string) {
    if (!engine || ended) return;
    if (!t0) { t0 = performance.now(); timer = window.setInterval(tick, 100); }
    const i = engine.typed.length;
    if (i >= spans.length) return;
    engine.type(ch, performance.now() - t0);
    const ok = engine.ev[engine.ev.length - 1].ok;
    spans[i].classList.add(ok ? 'ok' : 'bad');
    if (prefs.sound) { snd.wake(); snd.play(ok ? 'ok' : 'bad'); }
    mark();
    if (engine.done) finish(performance.now() - t0);
  }
  function back() {
    if (!engine || ended || !engine.typed.length) return;
    engine.back();
    spans[engine.typed.length].classList.remove('ok', 'bad');
    mark();
  }

  input.addEventListener('beforeinput', (e) => {
    e.preventDefault();
    if (e.inputType === 'insertText' && e.data) for (const ch of e.data) press(ch);
    else if (e.inputType === 'deleteContentBackward') back();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); if (cfg) begin(cfg); }
    else if (e.key === 'Enter' && ended) { e.preventDefault(); $<HTMLButtonElement>('[data-next]:not([hidden])')?.click() ?? $('[data-retry]').click(); }
  });

  function tick() {
    if (!engine || !t0) return;
    const ms = performance.now() - t0;
    if (cfg!.secs && ms >= cfg!.secs * 1000) return finish(cfg!.secs * 1000);
    live.time.textContent = cfg!.secs ? String(Math.max(0, Math.ceil(cfg!.secs - ms / 1000))) : String(Math.floor(ms / 1000));
    const sum = summarize(engine, ms);
    live.wpm.textContent = String(Math.round(sum.wpm));
    live.acc.textContent = `${Math.round(sum.acc)}%`;
  }

  function finish(ms: number) {
    if (!engine || !cfg || ended) return;
    ended = true;
    stop();
    const c = cfg;
    const sum = summarize(engine, Math.max(ms, 1));
    const before = store.runs.reduce((m, r) => Math.max(m, r.wpm), 0);
    const real = sum.chars >= 10;
    let fresh: string[] = [];
    if (real) {
      const run: Run = {
        t: Date.now(), lang: c.lang, mode: c.mode, lesson: c.lesson?.id, kind: c.kind, secs: c.secs, wpm: sum.wpm, raw: sum.raw, acc: sum.acc,
        chars: sum.chars, errors: sum.errors, ms: Math.round(sum.ms), net: sum.net, rawSeries: sum.rawSeries, errSeries: sum.errSeries,
      };
      record(store, run, sum.keys);
      if (c.lesson) recordLesson(store, c.lesson.id, c.lesson, sum.wpm, sum.acc);
      if (c.bench !== undefined) recordBench(store, c.lang, AREAS[c.bench], sum.wpm, sum.acc, run.t);
      fresh = award(store, run.t);
      save();
    }
    updateNudge();
    box.hidden = true; hint.hidden = true; kbEl.hidden = true;
    $('[data-keys-label]').hidden = true;
    $('[data-live-row]').hidden = true;
    $('[data-hands]').hidden = true;
    result.hidden = false;
    $('[data-r="wpm"]').textContent = String(Math.round(sum.wpm));
    $('[data-r="raw"]').textContent = String(Math.round(sum.raw));
    $('[data-r="acc"]').textContent = `${sum.acc}%`;
    $('[data-r="err"]').textContent = String(sum.errors);
    $('[data-r="time"]').textContent = `${Math.round(sum.ms / 100) / 10} s`;
    const verdict = $('[data-verdict]');
    const nextBtn = $<HTMLButtonElement>('[data-next]');
    nextBtn.hidden = true;
    nextBtn.textContent = c.lesson ? s.nextLesson : s.benchNext;
    if (c.bench !== undefined && real) {
      const last = c.bench === AREAS.length - 1, open = buildCourse(c.lang).filter((l) => placed(l, store.bench)).length;
      verdict.className = 'note good';
      verdict.textContent = last ? (open ? fill(s.benchDone, { n: open }) : s.benchNone) : fill(s.benchPart, { n: c.bench + 1, wpm: sum.wpm, acc: sum.acc });
      verdict.hidden = false;
      nextBtn.hidden = last;
    } else if (c.lesson && real) {
      const got = starsFor(c.lesson, sum.wpm, sum.acc);
      verdict.className = `note ${got ? 'good' : 'bad'}`;
      verdict.textContent = got ? `${stars(got)} ${s.passedLesson}` : fill(s.failed, { wpm: c.lesson.wpm, acc: c.lesson.acc });
      verdict.hidden = false;
      nextBtn.hidden = !(got && c.lesson.idx < buildCourse(c.lang).length - 1);
    } else if (!real) { verdict.className = 'note'; verdict.textContent = s.tooShort; verdict.hidden = false; }
    else if (sum.wpm > before && before > 0) { verdict.className = 'note good'; verdict.textContent = s.newBest; verdict.hidden = false; }
    else verdict.hidden = true;
    const badge = $('[data-badge]');
    badge.hidden = !fresh.length;
    if (fresh.length) badge.textContent = fill(s.newBadge, { name: fresh.map((id) => badgeName(s, id)).join(' · ') });
    $('[data-run-chart]').innerHTML = runChart(sum.net, sum.rawSeries, sum.errSeries, s);
    (nextBtn.hidden ? $('[data-retry]') : nextBtn).focus({ preventScroll: true });
    root.scrollIntoView({ block: 'nearest' });
  }
  $('[data-retry]').addEventListener('click', () => cfg && begin(cfg));
  $('[data-next]').addEventListener('click', () => {
    if (cfg?.lesson) { const nx = buildCourse(cfg.lang)[cfg.lesson.idx + 1]; if (nx) startLesson(nx); return; }
    if (cfg?.bench !== undefined && cfg.bench < AREAS.length - 1) startBench(cfg.bench + 1);
  });
  $('[data-bench]').addEventListener('click', () => startBench(0));
  $('[data-back]').addEventListener('click', () => show(origin));
  $<HTMLInputElement>('[name="hands"]').addEventListener('change', (e) => { prefs.hands = (e.target as HTMLInputElement).checked; savePrefs(); cu?.guide.show(prefs.hands); mark(); });
  $('[data-restart]').addEventListener('click', () => cfg && begin(cfg));
  const themeSel = $<HTMLSelectElement>('[name="theme"]'), soundBox = $<HTMLInputElement>('[name="sound"]');
  themeSel.value = prefs.theme; soundBox.checked = prefs.sound;
  applyTheme(box, prefs.theme);
  themeSel.addEventListener('change', () => { prefs.theme = themeOf(themeSel.value); applyTheme(box, prefs.theme); savePrefs(); focusInput(); });
  soundBox.addEventListener('change', () => { prefs.sound = soundBox.checked; if (prefs.sound) { snd.wake(); snd.play('ok'); } savePrefs(); focusInput(); });
  $<HTMLInputElement>('[name="keys"]').addEventListener('change', (e) => { prefs.keys = (e.target as HTMLInputElement).checked; savePrefs(); kbEl.hidden = !prefs.keys || ended; });

  function buildKeyboard(lang: L) {
    const rows = ROWS[lang].map((r, i) => `<div class="kr" style="--off:${i * 0.5}">${[...r].map((c) => `<span class="key" data-k="${c}">${c.toUpperCase()}</span>`).join('')}</div>`).join('');
    kbEl.innerHTML = `${rows}<div class="kr"><span class="key space" data-k="space"></span></div>`;
  }

  // ---- statistics ----
  let metric: 'speed' | 'errors' = 'speed';
  function renderStats() {
    const runs = store.runs;
    $('[data-empty]').hidden = runs.length > 0;
    $('[data-stats]').hidden = runs.length === 0;
    updateNudge();
    $('[data-stat-lang]').textContent = ({ en: 'English', de: 'Deutsch', ru: 'Русский' })[prefs.lang];
    if (!runs.length) return;
    const t = totals(runs);
    $('[data-tiles]').innerHTML = [
      [s.runsT, t.runs], [s.bestT, `${t.best} ${s.wpm}`], [s.avgT, `${t.avg10} ${s.wpm}`], [s.accT, `${t.acc10}%`], [s.timeT, `${t.minutes} ${s.unitMin}`],
    ].map(([k, v]) => `<div class="tile"><small>${k}</small><b>${v}</b></div>`).join('');
    $('[data-trend]').innerHTML = trendChart(runs.slice(-100), s);
    $('[data-hist]').innerHTML = histChart(runs, s);
    $('[data-cal]').innerHTML = calChart(calendar(runs, 12, Date.now()), s);
    $('[data-kbmap]').innerHTML = keyboard(prefs.lang, store.keys[prefs.lang], metric, s);
    for (const b of $$<HTMLButtonElement>('[data-metric]')) b.setAttribute('aria-pressed', String(b.dataset.metric === metric));
    const rows = keyRows(store.keys[prefs.lang]);
    const list = (el: string, items: { ch: string; label: string; p: number }[]) => {
      $(el).innerHTML = items.length ? items.map((i) => `<li><kbd>${i.ch === ' ' ? '␣' : i.ch.toUpperCase()}</kbd><span class="bar"><i style="width:${Math.max(4, Math.round(i.p * 100))}%"></i></span><em>${i.label}</em></li>`).join('') : `<li class="none">${s.needMore}</li>`;
    };
    const weak = weakKeys(rows).slice(0, 8), slow = slowKeys(rows).slice(0, 8);
    $('[data-weak]').classList.add('err');
    list('[data-weak]', weak.map((r) => ({ ch: r.ch, label: `${Math.round(r.errRate * 1000) / 10}%`, p: r.errRate / (weak[0]?.errRate || 1) })));
    list('[data-slow]', slow.map((r) => ({ ch: r.ch, label: `${Math.round(12000 / r.ms)} ${s.wpm}`, p: r.ms / (slow[0]?.ms || 1) })));
    const dateOf = (t: number, year: boolean) => new Date(t).toLocaleDateString(pageLang, year ? { day: 'numeric', month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });
    const thisYear = new Date().getFullYear(), esc = (x: string) => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    $('[data-badges]').innerHTML = BADGES.map((id) => {
      const t = store.badges[id], name = esc(badgeName(s, id));
      return t
        ? `<li class="on ${badgeHue(id)}" aria-label="${name}, ${dateOf(t, true)}"><span class="medal">${badgeIcon(id)}</span><b>${name}</b><em>${dateOf(t, new Date(t).getFullYear() !== thisYear)}</em></li>`
        : `<li class="off ${badgeHue(id)}" aria-label="${name}, ${esc(s.badgeLocked)}"><span class="medal">${badgeIcon(id)}</span><b>${name}</b></li>`;
    }).join('');
    $('[data-badge-count]').textContent = fill(s.badgeCount, { n: BADGES.filter((id) => store.badges[id]).length, total: BADGES.length });
    const lessons = buildCourse(prefs.lang), got = lessons.map((l) => store.course[l.id]?.stars ?? 0);
    $('[data-lvsum]').textContent = fill(s.lessonsSum, { done: got.filter((n) => n > 0).length, total: lessons.length, stars: got.reduce((a, b) => a + b, 0) });
  }
  for (const b of $$<HTMLButtonElement>('[data-metric]')) b.addEventListener('click', () => { metric = b.dataset.metric as typeof metric; renderStats(); });
  const wipe = $<HTMLButtonElement>('[data-wipe]');
  let armed = 0;
  wipe.addEventListener('click', () => {
    if (!armed) { wipe.textContent = s.clearSure; armed = window.setTimeout(() => { armed = 0; wipe.textContent = s.clear; }, 4000); return; }
    clearTimeout(armed); armed = 0; wipe.textContent = s.clear;
    Object.assign(store, emptyStore());
    try { localStorage.removeItem(SKEY); } catch { /* nothing stored */ }
    renderStats(); cu?.render();
  });

  // ---- backup ----
  const msg = $('[data-backup-msg]');
  const say = (text: string, good: boolean) => { msg.textContent = text; msg.className = `note ${good ? 'good' : 'bad'}`; msg.hidden = false; };
  $('[data-export]').addEventListener('click', () => {
    if (!store.runs.length && !Object.keys(store.course).length && !Object.keys(store.levels).length) return say(s.exportEmpty, false);
    const now = Date.now();
    download(exportJson({ ...store, lastBackup: now }, now), `galuin-typing-${new Date(now).toISOString().slice(0, 10)}.json`, 'application/json');
    touchBackup(now);
  });
  const file = $<HTMLInputElement>('[data-import-file]');
  $('[data-import]').addEventListener('click', () => file.click());
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    const parsed = f.size < 20e6 ? parseImport(await f.text()) : null;
    if (!parsed) return say(s.importBad, false);
    const added = merge(store, parsed);
    save();
    say(fill(s.imported, { n: added }), true);
    renderStats(); cu?.render();
  });

  // ---- backup file (File System Access, Chrome and Edge on desktop) ----
  // The in-browser store stays the source of truth: a failed write only changes the state line.
  let handle: BackupHandle | null = null;
  let needsClick = false, fileTimer = 0;
  const fileState = $('[data-file-state]');
  const fileBtn = { on: $<HTMLButtonElement>('[data-file-on]'), reconnect: $<HTMLButtonElement>('[data-file-reconnect]'), off: $<HTMLButtonElement>('[data-file-off]') };
  function fileUi(mode: 'off' | 'on' | 'needs' | 'fail') {
    fileBtn.on.hidden = mode !== 'off';
    fileBtn.reconnect.hidden = mode !== 'needs' && mode !== 'fail';
    fileBtn.off.hidden = mode === 'off';
    fileState.hidden = mode === 'off' || !handle;
    fileState.textContent = mode === 'needs' ? fill(s.fileNeeds, { name: handle?.name ?? '' }) : mode === 'fail' ? s.fileFail : fill(s.fileState, { name: handle?.name ?? '' });
  }
  async function flushFile(): Promise<boolean> {
    if (!handle || needsClick) return false;
    const now = Date.now();
    const ok = await writeBackup(handle, exportJson({ ...store, lastBackup: now }, now));
    if (ok) { touchBackup(now); fileUi('on'); } else fileUi('fail');
    return ok;
  }
  function scheduleFile() {
    if (!handle || needsClick) return;
    clearTimeout(fileTimer);
    fileTimer = window.setTimeout(flushFile, 800);
  }
  if (fileBackupSupported()) {
    $('[data-file-group]').hidden = false;
    fileUi('off');
    loadHandle().then(async (h) => {
      if (!h) return;
      handle = h;
      needsClick = !(await canWrite(h, false));
      fileUi(needsClick ? 'needs' : 'on');
    });
    fileBtn.on.addEventListener('click', async () => {
      const h = await pickBackupFile();
      if (!h) return;
      handle = h; needsClick = false;
      await saveHandle(h);
      await flushFile();
    });
    fileBtn.reconnect.addEventListener('click', async () => {
      if (!handle) return;
      needsClick = !(await canWrite(handle, true));
      if (needsClick) return fileUi('needs');
      await flushFile();
    });
    fileBtn.off.addEventListener('click', async () => {
      clearTimeout(fileTimer);
      await forgetHandle();
      handle = null; needsClick = false;
      fileUi('off');
    });
  }

  // ---- sync link ----
  const syncMsg = $('[data-sync-msg]');
  const syncOut = $('[data-sync-out]');
  const syncNote = (text: string, good: boolean) => { syncMsg.textContent = text; syncMsg.className = `note ${good ? 'good' : 'bad'}`; syncMsg.hidden = false; };
  const linkFor = async (runs: number) => location.origin + location.pathname + syncHash(await encodeSync(store, runs));
  if (syncSupported()) {
    $('[data-sync-group]').hidden = false;
    $('[data-sync-copy]').addEventListener('click', async () => {
      syncOut.hidden = true;
      const url = await linkFor(200);
      try {
        await navigator.clipboard.writeText(url);
        touchBackup();
        syncNote(s.syncCopied, true);
      } catch {
        syncNote(s.syncCopyFail, false);
        const box = Object.assign(document.createElement('input'), { type: 'text', readOnly: true, value: url, className: 'tt-link mono' });
        box.setAttribute('aria-label', s.syncH);
        syncMsg.after(box);
        box.addEventListener('blur', () => box.remove());
        box.select();
      }
    });
    $('[data-sync-qr]').addEventListener('click', async () => {
      syncMsg.hidden = true;
      const QR = (await import('qrcode')).default;
      for (const runs of [200, 50, 0]) {
        try {
          const svg = await QR.toString(await linkFor(runs), { type: 'svg', margin: 2, errorCorrectionLevel: 'L' });
          const box = $('[data-sync-qr-box]');
          box.innerHTML = svg;
          box.setAttribute('role', 'img');
          box.setAttribute('aria-label', s.syncQr);
          syncOut.hidden = false;
          if (runs >= store.runs.length) touchBackup();
          return;
        } catch { /* too much data for a QR code, try with fewer runs */ }
      }
      syncOut.hidden = true;
      syncNote(s.syncQrBig, false);
    });
  }

  // Opening a page with #sync=... offers to merge it; nothing changes until the visitor says yes.
  const offer = $('[data-sync-offer]');
  const offerText = $('[data-sync-text]');
  const offerButtons = $('[data-sync-yes]').parentElement!;
  const clearHash = () => history.replaceState(null, '', location.pathname + location.search);
  let incoming: Store | null = null;
  const showOffer = (text: string, kind: 'ask' | 'good' | 'bad') => {
    offerText.textContent = text;
    offerButtons.hidden = kind !== 'ask';
    offer.classList.toggle('good', kind === 'good');
    offer.classList.toggle('bad', kind === 'bad');
    offer.hidden = false;
  };
  async function receive() {
    const payload = syncPayloadOf(location.hash);
    if (!payload) return;
    incoming = await decodeSync(payload);
    if (!incoming) { clearHash(); return showOffer(s.syncBad, 'bad'); }
    showOffer(fill(s.syncOffer, { runs: incoming.runs.length, levels: Object.keys(incoming.course).length }), 'ask');
  }
  $('[data-sync-yes]').addEventListener('click', () => {
    if (!incoming) return;
    const added = merge(store, incoming);
    incoming = null;
    save();
    clearHash();
    showOffer(fill(s.syncMerged, { n: added }), 'good');
    renderStats(); cu?.render();
  });
  $('[data-sync-no]').addEventListener('click', () => { incoming = null; clearHash(); offer.hidden = true; });
  window.addEventListener('hashchange', receive);
  receive();

  // ---- one tooltip for every [data-tip] ----
  const tip = $('[data-tip-box]');
  root.addEventListener('pointerover', (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]');
    if (!el) { tip.hidden = true; return; }
    tip.textContent = el.dataset.tip!;
    tip.hidden = false;
    place(e);
  });
  root.addEventListener('pointermove', (e) => { if (!tip.hidden) place(e); });
  root.addEventListener('pointerleave', () => { tip.hidden = true; });
  function place(e: PointerEvent) {
    const r = root.getBoundingClientRect();
    const x = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 4);
    tip.style.left = `${Math.max(4, x)}px`;
    tip.style.top = `${e.clientY - r.top - tip.offsetHeight - 14 < 0 ? e.clientY - r.top + 18 : e.clientY - r.top - tip.offsetHeight - 14}px`;
  }

  show('quick');
}
