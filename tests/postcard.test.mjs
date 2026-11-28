import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Regression: themed covers (.tv-stack, height:100% globally) stretched to the full grid-card height,
// which pushed the date and headline below the card's overflow:hidden edge on the front page and blog index.
test('post card resets the global tv-stack height so the headline stays visible', () => {
  const src = readFileSync(new URL('../src/components/PostCard.astro', import.meta.url), 'utf8');
  assert.match(src, /\.post\s+\.tv-stack\s*\{[^}]*height:\s*auto/);
});
