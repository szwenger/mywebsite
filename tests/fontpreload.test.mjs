import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// The header text jumped on phones when the web fonts swapped in after the first paint.
test('every page preloads the two site fonts', () => {
  for (const f of ['index.html', 'ru/index.html']) {
    const html = readFileSync(new URL(`../dist/${f}`, import.meta.url), 'utf8');
    const pre = html.match(/<link rel="preload" as="font" type="font\/woff2" href="[^"]+\.woff2" crossorigin>/g) ?? [];
    assert.equal(pre.length, 2, f);
  }
});

// The logo mark used to pop in a few frames after the header text because it decoded asynchronously.
test('the header logo decodes synchronously', () => {
  const html = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
  const img = html.match(/<a class="brand"[^>]*><img[^>]*>/)[0];
  assert.match(img, /decoding="sync"/);
  // inlined, so it needs no request of its own
  assert.match(img, /src="data:image\/webp;base64,/);
});

test('phone menu row scrolls to the current tab and the setup chips keep their left margin', () => {
  const nav = readFileSync(new URL('../src/components/Nav.astro', import.meta.url), 'utf8');
  assert.match(nav, /nav\.scrollLeft\s*=/);
  const desk = readFileSync(new URL('../src/components/HardwareDesk.astro', import.meta.url), 'utf8');
  assert.match(desk, /\.parts\s*\{[^}]*scroll-padding-inline/);
});
