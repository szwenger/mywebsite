import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { icons } from '../src/data/icons.ts';
import { TABS } from '../src/tools/pdf/strings.ts';

test('every PDF tool tab has its own icon', () => {
  for (const id of TABS) assert.ok(icons[`pdf_${id}`], `missing icon pdf_${id}`);
  const paths = TABS.map((id) => icons[`pdf_${id}`]);
  assert.equal(new Set(paths).size, paths.length, 'two tabs share one icon');
});

test('the tab markup renders the icon and the description keeps its own class', () => {
  const page = readFileSync(new URL('../src/pages/[...lang]/tools/pdf/index.astro', import.meta.url), 'utf8');
  assert.match(page, /<Icon name=\{`pdf_\$\{id\}`/);
  assert.match(page, /\.pdf \.tab \.d \{/);
});
