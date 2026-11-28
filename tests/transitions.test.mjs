import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');
const theme = readFileSync(new URL('../src/scripts/theme.ts', import.meta.url), 'utf8');

// The theme ink blot masks ::view-transition-new(root) to nothing at the start. If that rule applied to page navigations too,
// every new page would be invisible while it fades in.
test('the ink-blot mask only applies while the theme switch runs (html.ink)', () => {
  for (const m of css.matchAll(/([^{}]*)::view-transition-(?:new|old)\(root\)[^{}]*\{[^}]*(mask-image|animation:\s*none)[^}]*\}/g)) {
    assert.match(m[0], /html\.ink::view-transition/, `unscoped rule: ${m[0].trim().slice(0, 80)}`);
  }
  assert.match(theme, /classList\.add\('ink'\)/);
  assert.match(theme, /classList\.remove\('ink'\)/);
});

test('page transitions are opt-in for motion, and the header gets no layer of its own', () => {
  assert.match(css, /prefers-reduced-motion: no-preference\) and \(hover: hover\) and \(pointer: fine\)\s*\{\s*@view-transition\s*\{\s*navigation:\s*auto/);
  // Unequal fade durations make the shared header dip in brightness while both layers are partly transparent.
  assert.match(css, /::view-transition-old\(root\), ::view-transition-new\(root\)\s*\{\s*animation-duration:\s*\.2s/);
  // A separate header layer is captured without its backdrop blur and without the page behind it, so the old page showed through.
  assert.doesNotMatch(css, /view-transition-name:\s*site-head/);
});

// The old page's header is usually scrolled and the new page's is at the top. If the two had different heights the header
// text would jump while the pages cross-fade.
test('the header keeps one height whether scrolled or not', () => {
  const nav = readFileSync(new URL('../src/components/Nav.astro', import.meta.url), 'utf8');
  assert.doesNotMatch(nav, /data-scrolled\][^{]*\{[^}]*(min-height|height|padding)/);
  assert.doesNotMatch(nav, /\.bar\s*\{[^}]*transition:\s*min-height/);
});
