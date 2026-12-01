import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountSticker } from '@patrick91/stickers';

class TestImage extends EventTarget {
  complete = false;
  naturalWidth = 0;
  width = 120;
  style = { opacity: '0.8' };

  load() {
    this.complete = true;
    this.naturalWidth = 200;
    this.dispatchEvent(new Event('load'));
  }
}

test('mountSticker waits for artwork, updates it on load, and restores the image on cleanup', () => {
  const image = new TestImage();
  const calls = [];
  const sticker = { setImage: next => calls.push(['update', next]) };
  const engine = {
    ok: true,
    add: options => { calls.push(['add', options]); return sticker; },
    remove: value => calls.push(['remove', value]),
  };
  const dispose = mountSticker(engine, image, { id: 'planet' });
  assert.equal(image.style.opacity, '0.8');
  assert.deepEqual(calls, []);

  image.load();
  assert.deepEqual(calls, [['add', { id: 'planet', image, anchor: image, width: 120 }]]);
  assert.equal(image.style.opacity, '0');

  image.load();
  assert.deepEqual(calls[1], ['update', image]);
  image.dispatchEvent(new Event('error'));
  assert.deepEqual(calls[2], ['remove', sticker]);
  assert.equal(image.style.opacity, '0.8');

  image.load();
  assert.equal(image.style.opacity, '0');
  dispose();
  dispose();
  assert.deepEqual(calls[4], ['remove', sticker]);
  assert.equal(image.style.opacity, '0.8');
  image.load();
  assert.equal(calls.length, 5);
});

test('mountSticker leaves the image alone without an engine', () => {
  const image = new TestImage();
  const dispose = mountSticker(null, image);
  image.load();
  dispose();
  assert.equal(image.style.opacity, '0.8');
});
