import assert from 'node:assert/strict';
import test from 'node:test';
import { StickerEngine } from '@patrick91/stickers';

function makeEngine() {
  const calls = [];
  const engine = Object.assign(Object.create(StickerEngine.prototype), {
    ok: true,
    _maxTextureSize: 2048,
    mirror: { texture: {}, source: null, width: 0, height: 0 },
    invalidate: () => calls.push(['redraw']),
    gl: {
      TEXTURE2: 2,
      isContextLost: () => false,
      activeTexture: unit => calls.push(['active', unit]),
      bindTexture() {},
      pixelStorei() {},
      texImage2D: (...args) => calls.push(['upload', args.at(-1)]),
      texSubImage2D: (...args) => calls.push(['update', args.at(-1)]),
    },
  });
  return { engine, calls };
}

test('mirror frames use a dedicated texture, update it, and can clear it without owning the source', () => {
  const { engine, calls } = makeEngine();
  const video = { videoWidth: 640, videoHeight: 480, readyState: 2 };
  assert.equal(engine.setMirrorSource(video, { flipX: true }), true);
  assert.deepEqual(calls.splice(0), [['active', 2], ['upload', video], ['redraw']]);
  assert.equal(engine.mirror.flipX, true);
  assert.equal(engine.mirror.width, 640);

  assert.equal(engine.setMirrorSource(video), true);
  assert.deepEqual(calls.splice(0), [['active', 2], ['update', video], ['redraw']]);
  assert.equal(engine.mirror.flipX, false);
  assert.equal(engine.setMirrorSource(null), true);
  assert.deepEqual(calls, [['active', 2], ['upload', null], ['redraw']]);
  assert.equal(engine.mirror.source, null);
  assert.equal(engine.mirror.width, 0);
});

test('unready or inaccessible mirror frames leave a valid existing frame in place', () => {
  const { engine, calls } = makeEngine();
  const canvas = { width: 128, height: 96 };
  engine.setMirrorSource(canvas);
  calls.length = 0;
  assert.equal(engine.setMirrorSource({ videoWidth: 640, videoHeight: 480, readyState: 1 }), false);
  assert.equal(engine.setMirrorSource({ width: 8192, height: 4 }), false);
  assert.deepEqual(calls, []);
  engine.gl.texImage2D = () => { throw new Error('Tainted source'); };
  assert.equal(engine.setMirrorSource({ width: 64, height: 96 }), false);
  assert.equal(engine.mirror.source, canvas);
  assert.equal(engine.mirror.width, 128);
});
