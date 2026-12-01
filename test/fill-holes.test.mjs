import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillEnclosedCoverage } from '../packages/stickers/src/sticker-engine.js';

test('fillEnclosedCoverage replaces holes and their inner bevel, not the outside fringe', () => {
  const mask = Float32Array.from([
    0, 0,    0,   0,    0, 0, 0,
    0, 0.25, 1,   1,    1, 0, 0,
    0, 1,    0.6, 0.25, 1, 0, 0,
    0, 1,    0,   0.75, 1, 0, 0,
    0, 1,    1,   1,    1, 0, 0,
    0, 0,    0,   0,    0, 0, 0,
  ]);
  fillEnclosedCoverage(mask, 7, 6);
  assert.deepEqual([...mask], [
    0, 0,    0, 0, 0, 0, 0,
    0, 0.25, 1, 1, 1, 0, 0,
    0, 1,    1, 1, 1, 0, 0,
    0, 1,    1, 1, 1, 0, 0,
    0, 1,    1, 1, 1, 0, 0,
    0, 0,    0, 0, 0, 0, 0,
  ]);
});

test('fillEnclosedCoverage leaves channels to the exterior open', () => {
  const mask = Float32Array.from([
    0, 1, 0,   1, 0,
    0, 1, 0.5, 1, 0,
    0, 1, 0,   1, 0,
    0, 1, 1,   1, 0,
    0, 0, 0,   0, 0,
  ]);
  const original = mask.slice();
  fillEnclosedCoverage(mask, 5, 5);
  assert.deepEqual(mask, original);
});
