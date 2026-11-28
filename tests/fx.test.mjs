import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tilt, spot } from '../src/scripts/fx.ts';

test('tilt: centre is flat, edges lean towards the pointer, never past the max', () => {
  assert.deepEqual(tilt(100, 50, 200, 100, 2), { rx: 0, ry: 0 });
  const right = tilt(200, 50, 200, 100, 2);
  assert.equal(right.ry, 2);
  assert.equal(right.rx, 0);
  const top = tilt(100, 0, 200, 100, 2);
  assert.equal(top.rx, 2); // pointer at the top edge: the top tips away, positive rotateX
  assert.ok(Math.abs(tilt(9999, -9999, 200, 100, 2).ry) <= 2);
});

test('tilt: a zero-size box does not divide by zero', () => {
  assert.deepEqual(tilt(0, 0, 0, 0, 2), { rx: 0, ry: 0 });
});

test('spot: pointer position inside the box as px, clamped to the box', () => {
  assert.deepEqual(spot(150, 60, { left: 100, top: 20, width: 200, height: 100 }), { x: 50, y: 40 });
  assert.deepEqual(spot(0, 999, { left: 100, top: 20, width: 200, height: 100 }), { x: 0, y: 100 });
});
