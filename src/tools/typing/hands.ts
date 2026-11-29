// The finger guide: two drawn hands, one element per finger (data-f="L2" ...). The page styles .hd-p (palm), .hd-f (finger) and .on (the finger to use).
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const W = 320;
/** Left hand: finger number, left edge, top, height (all bottoms at 114). */
const FINGERS: [number, number, number, number][] = [[5, 8, 62, 52], [4, 36, 40, 74], [3, 64, 30, 84], [2, 92, 38, 76]];

function hand(side: 'L' | 'R'): string {
  const m = side === 'R';
  const x = (left: number, w: number) => (m ? W - left - w : left);
  const rect = (cls: string, f: string, left: number, top: number, w: number, h: number, rx: number, turn = '') =>
    `<rect class="${cls}"${f ? ` data-f="${side}${f}"` : ''} x="${x(left, w)}" y="${top}" width="${w}" height="${h}" rx="${rx}"${turn}/>`;
  const turn = ` transform="rotate(${m ? -38 : 38} ${x(100, 24) + 12} 146)"`;
  return [
    ...FINGERS.map(([f, left, top, h]) => rect('hd-f', String(f), left, top, 24, h, 12)),
    rect('hd-f', '1', 100, 102, 24, 46, 12, turn),
    rect('hd-p', '', 8, 90, 108, 56, 20),
  ].join('');
}

export function handsSvg(label: string): string {
  return `<svg class="hd" viewBox="0 0 ${W} 150" role="img" aria-label="${esc(label)}">${hand('L')}${hand('R')}</svg>`;
}
