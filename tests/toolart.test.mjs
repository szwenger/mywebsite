import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tools } from '../src/data/tools.ts';

const featured = tools.filter((x) => x.featured).map((x) => x.slug);

test('every featured tool has a drawn scene in ToolArt', () => {
  const art = readFileSync(new URL('../src/components/ToolArt.astro', import.meta.url), 'utf8');
  for (const slug of featured) assert.ok(art.includes(`slug === '${slug}'`), `no scene for ${slug}`);
});

test('the overview shows the start-here row with one art card per featured tool, in every language', () => {
  for (const dir of ['', 'de/', 'ru/']) {
    const html = readFileSync(`dist/${dir}tools/index.html`, 'utf8');
    assert.match(html, /data-shelf/, `${dir} shelf`);
    assert.equal((html.match(/class="[^"]*\bfeat\b/g) ?? []).length, featured.length, `${dir} cards`);
    assert.equal((html.match(/<svg[^>]*class="[^"]*\bart\b/g) ?? []).length, featured.length, `${dir} scenes`);
  }
});

test('the start-here row hides while a search or filter is active', () => {
  const js = readFileSync(new URL('../src/scripts/toolsearch.ts', import.meta.url), 'utf8');
  assert.match(js, /shelf\.hidden = !!q\.trim\(\) \|\| !!cat/);
});
