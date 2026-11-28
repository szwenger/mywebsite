// Pointer effects shared by the whole site: a light that follows the cursor on linked cards, a small lean towards the pointer,
// a header that settles once you scroll, and one sliding marker under the nav links. Fine pointers only, never with reduced motion.

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Lean for a pointer at (px, py) inside a w x h box: up to `max` degrees, towards the pointer. */
export function tilt(px: number, py: number, w: number, h: number, max: number): { rx: number; ry: number } {
  if (!w || !h) return { rx: 0, ry: 0 };
  const nx = clamp(px / w - 0.5, -0.5, 0.5) * 2, ny = clamp(py / h - 0.5, -0.5, 0.5) * 2;
  return { rx: -ny * max || 0, ry: nx * max || 0 };
}

/** Pointer position inside a box, in px from its top-left corner, clamped to the box. */
export function spot(cx: number, cy: number, r: { left: number; top: number; width: number; height: number }): { x: number; y: number } {
  return { x: clamp(cx - r.left, 0, r.width), y: clamp(cy - r.top, 0, r.height) };
}

const CARD = 'a.card, .card-link';

function initCards(): void {
  let raf = 0, el: HTMLElement | null = null, ev: PointerEvent | null = null;
  const apply = () => {
    raf = 0;
    if (!el || !ev) return;
    const r = el.getBoundingClientRect(), s = spot(ev.clientX, ev.clientY, r);
    const lean = tilt(s.x, s.y, r.width, r.height, r.width > 520 ? 0.8 : 1.6);
    el.style.setProperty('--mx', s.x.toFixed(0) + 'px');
    el.style.setProperty('--my', s.y.toFixed(0) + 'px');
    el.style.setProperty('--rx', lean.rx.toFixed(2) + 'deg');
    el.style.setProperty('--ry', lean.ry.toFixed(2) + 'deg');
  };
  document.addEventListener('pointermove', (e) => {
    const c = (e.target as Element).closest<HTMLElement>(CARD);
    if (c !== el) { rest(el); el = c; }
    if (!c) return;
    ev = e;
    if (!raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { rest(el); el = null; });
  function rest(c: HTMLElement | null) {
    if (!c) return;
    c.style.setProperty('--rx', '0deg');
    c.style.setProperty('--ry', '0deg');
  }
}

function initHeader(): void {
  const head = document.querySelector<HTMLElement>('.site-head');
  if (!head) return;
  const set = () => head.toggleAttribute('data-scrolled', scrollY > 8);
  addEventListener('scroll', set, { passive: true });
  set();
}

/** One marker slides to the hovered or focused nav link and goes back to the current page when the pointer leaves. */
function initNavMarker(): void {
  const nav = document.querySelector<HTMLElement>('.site-head nav');
  const list = nav?.querySelector('ul');
  if (!nav || !list) return;
  const mark = document.createElement('span');
  mark.className = 'nav-mark';
  mark.setAttribute('aria-hidden', 'true');
  list.append(mark);
  const links = [...list.querySelectorAll<HTMLElement>('a')];
  const current = links.find((a) => a.getAttribute('aria-current') === 'page') ?? null;
  const to = (a: HTMLElement | null) => {
    if (!a) { mark.style.opacity = '0'; return; }
    mark.style.opacity = '1';
    mark.style.translate = `${a.offsetLeft}px 0`;
    mark.style.width = `${a.offsetWidth}px`;
  };
  const home = () => to(current);
  links.forEach((a) => {
    a.addEventListener('pointerenter', () => to(a));
    a.addEventListener('focus', () => to(a));
  });
  list.addEventListener('pointerleave', home);
  list.addEventListener('focusout', home);
  // first placement without sliding in from the left
  mark.style.transition = 'none';
  home();
  requestAnimationFrame(() => requestAnimationFrame(() => { mark.style.transition = ''; }));
  addEventListener('resize', home);
}

export function initFx(): void {
  initHeader();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) { initCards(); initNavMarker(); }
}
