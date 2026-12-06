import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mountSticker } from '@patrick91/stickers';

class TestImage extends EventTarget {
  complete = false;
  naturalWidth = 0;
  width = 120;
  style = { opacity: '0.8' };
  top = 0;

  getBoundingClientRect() {
    return { top: this.top, left: 0, bottom: this.top + 90, right: this.width };
  }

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

test('mountSticker spreads slow builds across tasks, on-screen artwork first, and drops a disposed one', async () => {
  globalThis.innerWidth = 800;
  globalThis.innerHeight = 600;
  const images = [new TestImage(), new TestImage(), new TestImage(), new TestImage()];
  for (const image of images) image.load();
  images[1].top = 2000;   // below the fold, and queued before the on-screen images[2]
  const added = [];
  const engine = {
    ok: true,
    add: options => {
      const until = performance.now() + 10;   // slower than one task's budget
      while (performance.now() < until);
      added.push(images.indexOf(options.image));
      return {};
    },
    remove: () => {},
  };
  const disposers = images.map(image => mountSticker(engine, image));
  assert.deepEqual(added, [0]);
  assert.equal(images[1].style.opacity, '0.8');
  disposers[3]();

  // Wait for the remaining builds rather than a fixed time, which a busy machine can overrun.
  // Had the disposed images[3] stayed queued, it would build before images[1], being on screen.
  const deadline = performance.now() + 5000;
  while (added.length < 3 && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10));
  assert.deepEqual(added, [0, 2, 1]);
  assert.equal(images[1].style.opacity, '0');
  assert.equal(images[3].style.opacity, '0.8');
});

test('mountSticker leaves the image alone without an engine', () => {
  const image = new TestImage();
  const dispose = mountSticker(null, image);
  image.load();
  dispose();
  assert.equal(image.style.opacity, '0.8');
});
