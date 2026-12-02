import assert from 'node:assert/strict';
import test from 'node:test';
import { StickerEngine } from '@patrick91/stickers';

test('removing a sticker releases its shared shape and leaves a drag on another sticker alone', () => {
  const engine = Object.assign(Object.create(StickerEngine.prototype), { ok: false, stickers: [], hover: null, pending: null });
  const shape = { key: 'planet', refs: 2 };
  const held = { shape }, other = { shape };
  engine.stickers.push(held, other);
  engine.active = held;
  engine.remove(other);
  assert.equal(engine.active, held);
  assert.equal(shape.refs, 1);
  assert.deepEqual(engine.stickers, [held]);
});
