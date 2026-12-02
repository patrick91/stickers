import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Sticker } from '../packages/stickers/src/sticker-engine.js';

// Enough of a browser to build a sticker's outline. A circle cut ignores the artwork's pixels.
globalThis.HTMLImageElement = class {};
globalThis.document = {
  createElement: () => ({
    getContext: () => ({ drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }),
  }),
};

test('a circle cut follows its circle all the way round', () => {
  const engine = { reduced: true, texScale: 2.6, _shapes: new Map(), _upload() {}, invalidate() {} };
  const sticker = new Sticker(engine, { width: 300, border: 7, cut: 'circle', image: { width: 100, height: 100 } });
  // The cut is the artwork's circle grown by the border. An outline that bumps out and in at each
  // cell of its distance grid reads up to 0.8 px off it here.
  const radius = 300 / 2 + 7;
  for (let degrees = 0; degrees < 360; degrees++) {
    const t = degrees * Math.PI / 180;
    const [distance] = sticker.sample(radius * Math.cos(t), radius * Math.sin(t));
    assert.ok(Math.abs(distance) < 0.15, `the outline is ${distance.toFixed(2)} px off the cut at ${degrees}°`);
  }
});
