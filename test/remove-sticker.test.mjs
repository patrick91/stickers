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

test('saving positions keeps the ones remembered for stickers that are not mounted yet', () => {
  const stored = new Map([['page', JSON.stringify({ loading: [40, 0, 0], moved: [1, 2, 3], home: [5, 5, 0] })]]);
  globalThis.localStorage = { getItem: key => stored.get(key) ?? null, setItem: (key, value) => stored.set(key, value) };
  try {
    const engine = Object.assign(Object.create(StickerEngine.prototype), {
      opts: { persist: 'page' },
      saved: JSON.parse(stored.get('page')),
      stickers: [
        { id: 'moved', state: 'idle', offset: [10, -20, 4] },
        { id: 'home', state: 'fly', offset: [5, 5, 0] },
      ],
    });
    engine._save();
    assert.deepEqual(JSON.parse(stored.get('page')), { loading: [40, 0, 0], moved: [10, -20, 4] });
  } finally {
    delete globalThis.localStorage;
  }
});
