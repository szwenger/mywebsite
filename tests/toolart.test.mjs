import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tools } from '../src/data/tools.ts';

const featured = tools.filter((x) => x.featured).map((x) => x.slug);

test('every featured tool has a drawn scene in ToolArt', () => {
  const art = readFileSync(new URL('../src/components/ToolArt.astro', import.meta.url), 'utf8');
  for (const slug of featured) assert.ok(art.includes(`slug === '${slug}'`), `no scene for ${slug}`);
});

test('every featured tool sits once, as an art card, in its own category group, in every language', () => {
  for (const dir of ['', 'de/', 'ru/']) {
    const html = readFileSync(`dist/${dir}tools/index.html`, 'utf8');
    assert.doesNotMatch(html, /data-shelf/, `${dir} no separate start row`);
    assert.equal((html.match(/class="[^"]*\bfeat\b/g) ?? []).length, featured.length, `${dir} cards`);
    assert.equal((html.match(/<svg[^>]*class="[^"]*\bscene\b/g) ?? []).length, featured.length, `${dir} scenes`);
    for (const slug of featured) assert.equal((html.match(new RegExp(`href="[^"]*/tools/${slug}/"`, 'g')) ?? []).length, 1, `${dir} ${slug} once`);
  }
});

test('an art card keeps the search data, so filters and counts treat it like any other card', () => {
  const page = readFileSync(new URL('../src/pages/[...lang]/tools/index.astro', import.meta.url), 'utf8');
  assert.match(page, /class="card feat"[^>]*\{\.\.\.data\(tool\)\}/);
});

test('the scene cannot take part in sizing its card (percentage heights inside an auto-height box looped on iOS)', () => {
  const art = readFileSync(new URL('../src/components/ToolArt.astro', import.meta.url), 'utf8');
  assert.match(art, /\.scene \{ position: absolute; inset: 0;/);
  const page = readFileSync(new URL('../src/pages/[...lang]/tools/index.astro', import.meta.url), 'utf8');
  assert.match(page, /\.feat \.art \{ position: relative; flex: none; aspect-ratio/);
  assert.doesNotMatch(page, /\.feat \{[^}]*height: 100%/);
});
