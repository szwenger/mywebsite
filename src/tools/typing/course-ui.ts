// Course tab: the lesson map, the intro card for new keys and the finger guide on the typing stage. Loaded when the Course tab is first opened.
import { AREAS, BENCH_KIND, buildCourse, continueAt, lessonUnlocked, placed, stepFor, unitStats, UNITS, type Lesson, type Step } from './course';
import { handsSvg } from './hands';
import { bestWpm, gain, nextWpm, todayMinutes, weekStreak } from './progress';
import type { Labels } from './charts';
import type { Store } from './logic';
import type { L } from './words';

export interface CourseHost {
  /** the Course view */
  host: HTMLElement;
  /** the hand guide block of the typing stage */
  hands: HTMLElement;
  s: Labels;
  lang: () => L;
  store: Store;
  start: (l: Lesson) => void;
  /** the daily goal in minutes, kept in the page's preferences */
  goal: () => number;
  setGoal: (n: number) => void;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LOCK = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

export function mountCourse(h: CourseHost) {
  const { host, hands, s, store } = h;
  const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ''));
  const q = <T extends HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
  const main = q('[data-course-main]'), map = q('[data-course-map]'), intro = q('[data-course-intro]'), body = q('[data-intro-body]');
  const goBtn = q<HTMLButtonElement>('[data-course-go]'), backBtn = q<HTMLButtonElement>('[data-course-back]');
  const benchSum = q('[data-bench-sum]');
  const prog = q('[data-prog]'), goalSel = q<HTMLSelectElement>('[name="goal"]'), goalBar = q<HTMLProgressElement>('[data-goal-bar]');
  goalSel.addEventListener('change', () => { h.setGoal(+goalSel.value); progress(); });

  /** The quiet strip under Continue: week streak, today against the goal, the next speed badge, the gain. Nothing here ever gets worse when you skip a day. */
  function progress() {
    const runs = store.runs, now = Date.now();
    prog.hidden = !runs.length;
    if (!runs.length) return;
    const wk = weekStreak(runs, now), goal = h.goal(), done = Math.round(todayMinutes(runs, now) * 10) / 10;
    q('[data-prog-week]').textContent = fill(s.weekLine, { weeks: wk.weeks, days: Math.min(wk.days, 3) });
    goalSel.value = String(goal);
    goalBar.max = goal; goalBar.value = Math.min(done, goal);
    q('[data-goal-txt]').textContent = fill(s.goalLine, { done: Math.round(done), goal });
    const best = Math.round(bestWpm(runs)), next = nextWpm(best), g = gain(runs, now);
    const nx = q('[data-prog-next]'), gn = q('[data-prog-gain]');
    nx.hidden = next === null || best === 0;
    if (!nx.hidden) nx.textContent = fill(s.nextBadge, { n: next ?? '', best });
    gn.hidden = g === null;
    if (g !== null) gn.textContent = fill(s.gainLine, { n: g });
  }

  let lang = h.lang(), lessons = buildCourse(lang);
  const current = () => { const l = h.lang(); if (l !== lang) { lang = l; lessons = buildCourse(l); } return lessons; };
  const finger = (f: string) => s[`fn_${f}`];

  function render() {
    closeIntro();
    progress();
    const ls = current();
    const got = AREAS.map((a) => store.bench[`${lang}.${a}`]);
    benchSum.hidden = !got.some(Boolean);
    benchSum.textContent = fill(s.benchSum, { parts: got.map((r, i) => (r ? `${s[`kind_${BENCH_KIND[i]}`]} ${r.wpm} ${s.wpm}` : '')).filter(Boolean).join(' · ') });
    const done = ls.every((l) => (store.course[l.id]?.stars ?? 0) >= 1);
    const frag: Node[] = [];
    if (done) frag.push(Object.assign(document.createElement('p'), { className: 'note good', textContent: s.courseDone }));
    for (let u = 1; u <= UNITS; u++) {
      const st = unitStats(ls, store.course, u);
      const sec = document.createElement('section');
      sec.className = 'tt-unit';
      sec.innerHTML = `<h2>${esc(fill(s.unitN, { n: u }))} · ${esc(s[`cu${u}`])}</h2><p class="meta">${esc(s[`cd${u}`])}</p><p class="sum">${esc(fill(s.lessonsSum, st))}</p>`;
      const grid = document.createElement('div');
      grid.className = 'tt-grid';
      grid.append(...ls.filter((l) => l.unit === u).map((l) => node(ls, l)));
      sec.append(grid);
      frag.push(sec);
    }
    map.replaceChildren(...frag);
  }

  function node(ls: Lesson[], l: Lesson) {
    const best = store.course[l.id];
    const open = lessonUnlocked(ls, l.idx, store.course, store.bench), pre = !best?.stars && placed(l, store.bench);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `lv${best?.stars ? ' got' : ''}${pre ? ' pre' : ''}`;
    b.disabled = !open;
    b.dataset.lesson = l.id;
    const name = `${fill(s.lessonN, { n: l.n })} · ${s[`type_${l.type}`]}`;
    const prev = ls[l.idx - 1];
    const goal = fill(s.goal, { wpm: l.wpm, acc: l.acc });
    b.dataset.tip = open ? `${name}\n${goal}${pre ? `\n${s.placedLesson}` : ''}${best ? `\n${fill(s.bestOf, { wpm: best.wpm, acc: best.acc })}` : ''}` : fill(s.lockedLesson, { n: prev ? (prev.unit === l.unit ? prev.n : `${prev.unit}.${prev.n}`) : '' });
    b.setAttribute('aria-label', `${name}, ${best?.stars ?? 0} / 3`);
    b.innerHTML = `<b>${l.n}</b><span class="st" aria-hidden="true">${stars(best?.stars ?? 0)}</span><small>${open ? `${best ? best.wpm : l.wpm} ${esc(s.wpm)}` : LOCK}</small><span class="ty">${esc(s[`type_${l.type}`])}</span>`;
    b.addEventListener('click', () => h.start(l));
    return b;
  }

  q('[data-course-continue]').addEventListener('click', () => {
    const ls = current(), l = ls[continueAt(ls, store.course, store.bench)];
    if (lessonUnlocked(ls, l.idx, store.course, store.bench)) h.start(l);
  });

  // ---- hands ----
  const figure = hands.querySelector<HTMLElement>('[data-hands-fig]')!;
  const handsBox = hands.querySelector<HTMLInputElement>('[name="hands"]')!;
  let svg: SVGElement | null = null, cap: HTMLElement | null = null;
  function ensureFigure() {
    if (svg) return;
    figure.innerHTML = `${handsSvg(s.handsLabel)}<p class="cap" aria-hidden="true"></p>`;
    svg = figure.querySelector('svg');
    cap = figure.querySelector('.cap');
  }
  /** Lights the fingers of a step on a hands drawing. */
  function light(root: ParentNode, steps: (Step | null)[]) {
    for (const el of root.querySelectorAll('.on, .sh')) el.classList.remove('on', 'sh');
    for (const st of steps) {
      if (!st) continue;
      for (const f of st.fingers) root.querySelector(`[data-f="${f}"]`)?.classList.add('on');
      if (st.shift) root.querySelector(`[data-f="${st.shift}"]`)?.classList.add('sh');
    }
  }
  const guide = {
    /** Shows or hides the drawing (the block itself belongs to the typing stage). */
    show(on: boolean) {
      handsBox.checked = on;
      figure.hidden = !on;
      if (on) ensureFigure();
    },
    /** Lights the finger for the next character; nothing for a character without a key. */
    set(ch: string | undefined, forLang: L) {
      if (!svg || figure.hidden) return;
      const st = ch ? stepFor(forLang, ch) : null;
      light(svg, [st]);
      if (!st || !ch) { cap!.textContent = ''; return; }
      const names = ch === ' ' ? `${finger('L1')} / ${finger('R1')}` : finger(st.fingers[0]);
      cap!.textContent = fill(s.useFinger, { key: ch === ' ' ? '␣' : ch, finger: names }) + (st.shift ? ` · ${fill(s.shiftWith, { finger: finger(st.shift) })}` : '');
    },
  };

  // ---- intro card ----
  function closeIntro() { intro.hidden = true; main.hidden = false; }
  function openIntro(l: Lesson, go: () => void) {
    const steps = [...l.fresh].map((ch) => ({ ch, st: stepFor(lang, ch) }));
    const keys = steps.map(({ ch, st }) => {
      const label = l.card === 'keys' ? ch.toUpperCase() : ch;
      const who = st ? `${esc(finger(st.fingers[0]))}${st.shift ? `<br>${esc(fill(s.shiftWith, { finger: finger(st.shift) }))}` : ''}` : '';
      return `<figure><span class="key" aria-hidden="true">${esc(label)}</span><figcaption><span class="sr-only">${esc(label)}: </span>${who}</figcaption></figure>`;
    }).join('');
    body.innerHTML = `<div><h2>${esc(fill(s.unitN, { n: l.unit }))} · ${esc(s[`cu${l.unit}`])}</h2><p class="meta">${esc(fill(s.lessonN, { n: l.n }))} · ${esc(s.newKeys)}</p></div>`
      + `<div class="tt-newkeys">${keys}</div><p>${esc(s[`adv_${l.card}`] ?? '')}</p><div class="tt-hands">${handsSvg(s.handsLabel)}</div>`;
    light(body, steps.map((x) => x.st));
    goBtn.onclick = () => { closeIntro(); go(); };
    backBtn.onclick = () => closeIntro();
    main.hidden = true;
    intro.hidden = false;
    goBtn.focus({ preventScroll: true });
  }

  return { render, intro: openIntro, guide };
}
