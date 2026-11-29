// Badge icons: one hand-drawn set, 24 px grid, one stroke, tinted fills. Pure strings, so tests can check every badge has one.
import { badgeInfo } from './progress.ts';

/** Soft tint for the closed shapes: the same colour as the stroke, mostly see-through. */
const T = 'fill="currentColor" fill-opacity=".2"';
const p = (d: string, tint = false) => `<path d="${d}"${tint ? ` ${T}` : ''}/>`;

/** Icons of the course units, in unit order: home row, top row, bottom row, capitals, punctuation, numbers, code, words, text, speed, endurance. */
const UNIT = [
  p('M4 11l8-7 8 7') + p('M6 10v9h12v-9', true) + p('M10 19v-5h4v5'),
  p('M12 20V8') + p('M7 12l5-5 5 5') + p('M6 4h12'),
  p('M12 4v12') + p('M7 12l5 5 5-5') + p('M6 20h12'),
  p('M12 4l7 8h-4v7H9v-7H5z', true),
  p('M6 8h4v5c0 2-1 3-3 3.5', true) + p('M14 8h4v5c0 2-1 3-3 3.5', true),
  p('M9 4L7 20') + p('M17 4l-2 16') + p('M4 9h16') + p('M3.5 15h16'),
  p('M8 8l-4 4 4 4') + p('M16 8l4 4-4 4') + p('M13.5 5l-3 14'),
  p('M4 5h16v11H11l-4 4v-4H4z', true) + p('M8 9.5h8') + p('M8 12.5h5'),
  p('M6 3h9l4 4v14H6z', true) + p('M15 3v4h4') + p('M9 12h7') + p('M9 16h7'),
  p('M13 3L5 13.5h6L10 21l8-10.5h-6z', true),
  p('M3 20l6.5-11 4 6.5L16 12l5 8z', true) + p('M9.5 9V4l4 1.5-4 1.5'),
];

const SPARK = (x: number, y: number) => p(`M${x} ${y - 2.2}v4.4M${x - 2.2} ${y}h4.4`);

/** The inside of the 24 px icon of a badge id. */
function shapes(id: string): string {
  const b = badgeInfo(id);
  if (!b) return p('M12 4v16M4 12h16');
  switch (b.kind) {
    case 'first': return p('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8L3.5 9.7l5.9-.9z', true);
    case 'unit': return UNIT[b.n - 1] ?? p('M12 4v16M4 12h16');
    case 'perfect': return '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>';
    case 'wpm': { // a gauge, the needle leaning further right for every tier
      const needle = { 40: 'M12 19L6.5 12.5', 60: 'M12 19V9.5', 80: 'M12 19l5.5-6.5' }[b.n as 40] ?? 'M12 19V9.5';
      return p('M3 19a9 9 0 0 1 18 0', true) + p(needle) + '<circle cx="12" cy="19" r="1.4" fill="currentColor"/>';
    }
    case 'hours': return b.n >= 10
      ? p('M7 3h10M7 21h10M8 3c0 5 4 6 4 9s-4 4-4 9M16 3c0 5-4 6-4 9s4 4 4 9')
      : '<circle cx="12" cy="12" r="9"' + ` ${T}/>` + p('M12 7v5l3 2');
    case 'weeks': {
      const flame = p('M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .3 1.3 1 2 2 2 0-3-.5-5 1-8z', true);
      return b.n >= 8 ? flame + SPARK(4.5, 6) + SPARK(19.5, 6) : flame;
    }
    case 'bench': return '<circle cx="12" cy="12" r="9"/>' + p('M15.5 8.5l-2 5-5 2 2-5z', true);
  }
}

/** The colour group of a badge: gold for achievements and speed, blue for units, indigo for time and streaks. */
export const badgeHue = (id: string): 'gold' | 'blue' | 'ink' => {
  const k = badgeInfo(id)?.kind;
  return k === 'unit' ? 'blue' : k === 'hours' || k === 'weeks' || k === 'bench' ? 'ink' : 'gold';
};

export const badgeIcon = (id: string): string =>
  `<svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${shapes(id)}</svg>`;
