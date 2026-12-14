import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';

let browser, server;
before(async () => {
  server = await createServer({ configFile: false, server: { port: 0 }, logLevel: 'error' });
  await server.listen();
  browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
});
after(async () => { await browser?.close(); await server?.close(); });

async function open(t) {
  const page = await browser.newPage({ hasTouch: true, reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.goto(new URL('browser-tests/', server.resolvedUrls.local[0]).href);
  await page.waitForFunction(() => document.querySelector('peel-sticker-provider').engine?.stickers[0]?.x > 0);
  return page;
}

test('a foreground button receives mouse and touch; lowering it lets the sticker peel', async t => {
  const page = await open(t);
  const button = page.locator('#swap');
  await button.evaluate(b => { b.onclick = () => { b.textContent += '!'; }; });
  await button.tap(); // First touch, without hover, with immediate grabbing enabled.
  await button.click();
  assert.equal(await button.textContent(), 'Swap artwork!!');

  const box = await button.boundingBox();
  // The button sits over the sticker's middle, which only peels with peelFrom: 'anywhere'.
  await page.evaluate(() => { document.querySelector('peel-sticker-provider').engine.opts.peelFrom = 'anywhere'; });
  await button.evaluate(b => { b.style.zIndex = '1'; });
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  assert.equal(await page.evaluate(() => document.querySelector('peel-sticker-provider').engine.stickers[0].state), 'peel');
  await page.mouse.up();
  assert.equal(await button.textContent(), 'Swap artwork!!');
});

test('replacing the img inside a picture cleans up the old artwork and mounts the new one', async t => {
  const page = await open(t);
  const old = await page.locator('picture img').elementHandle();
  // Activate via keyboard so this test is independent of pointer stacking.
  await page.locator('#swap').press('Enter');
  await page.waitForFunction(() => document.querySelector('img[alt^="Hello"]')?.style.opacity === '0');
  assert.equal(await old.evaluate(img => img.style.opacity), '');
  assert.equal(await page.evaluate(() => document.querySelector('peel-sticker-provider').engine.stickers.length), 1);
  await page.locator('picture img').evaluate(img => img.remove());
  await page.waitForFunction(() => !document.querySelector('peel-sticker-provider').engine.stickers.length);
});

const engineOf = 'document.querySelector("peel-sticker-provider").engine';
const sticker = page => page.evaluate(() => {
  const s = document.querySelector('peel-sticker-provider').engine.stickers[0];
  return { x: s.x, y: s.y, state: s.state, offset: s.offset, w: s.w, h: s.h };
});

test('a viewBox-only SVG still draws when the browser skips it on canvas', async t => {
  const page = await open(t);
  await page.evaluate(() => {
    // Firefox 115 loads the SVG but reports no intrinsic size and draws no pixels.
    const img = document.querySelector('picture img');
    Object.defineProperties(img, { naturalWidth: { value: 0 }, naturalHeight: { value: 0 } });
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source !== img) draw.call(this, source, ...args);
    };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40"><rect width="80" height="40" fill="red"/></svg>',
    );
  });
  await page.waitForFunction(() => {
    const s = document.querySelector('peel-sticker-provider').engine.stickers[0];
    if (s?.h !== 110) return false;
    const c = s.shape.canvas;
    return c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1).data[3] === 255;
  }, null, { timeout: 5000 });
  assert.equal(await page.locator('picture img').evaluate(img => img.style.opacity), '0');
});

test('an SVG fills its sticker and hit area when canvas squeezes it', async t => {
  const page = await open(t);
  await page.evaluate(async () => {
    // Firefox 162 reports the square size but fits the SVG into a 2:1 viewport first.
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
      if (source instanceof HTMLImageElement && source.src.startsWith('data:image/svg+xml')) {
        args[0] += args[2] / 4;
        args[2] /= 2;
      }
      draw.call(this, source, ...args);
    };
    // Give Chromium the intrinsic dimensions Firefox infers. Chromium's createImageBitmap
    // otherwise returns a transparent bitmap for an SVG with only a viewBox.
    const image = new Image();
    image.src = 'data:image/svg+xml,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 40 40"><rect width="40" height="40"/></svg>',
    );
    await image.decode();
    const engine = document.querySelector('peel-sticker-provider').engine;
    engine.add({ image, width: 100, border: 0 });
  });
  await page.waitForFunction(() => {
    const s = document.querySelector('peel-sticker-provider').engine.stickers[1];
    const c = s.shape.canvas;
    const pixel = c.getContext('2d').getImageData(c.width * 0.8, c.height / 2, 1, 1).data;
    return pixel[3] === 255 && s.sample(40, 0)[0] < 0;
  }, null, { timeout: 5000 });
});

// Moves the mouse in small steps, a frame apart, as a hand would.
async function drag(page, from, to, steps = 24) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
}

test('a sticker peels from near its edge, and its middle lets clicks through', async t => {
  const page = await open(t);
  const s = await sticker(page);
  await page.locator('main').evaluate(m => { m.onclick = () => { m.dataset.clicked = 'yes'; }; });

  await page.locator('#swap').evaluate(b => { b.hidden = true; });
  await page.mouse.click(s.x, s.y);
  assert.equal((await sticker(page)).state, 'idle');
  assert.equal(await page.locator('main').getAttribute('data-clicked'), 'yes');

  await page.mouse.move(s.x - s.w / 2 + 4, s.y);
  await page.mouse.down();
  assert.equal((await sticker(page)).state, 'peel');
  await page.mouse.up();
});

test('a click on a sticker clicks the element it came from, wherever it lies; a peel does not', async t => {
  const page = await open(t);
  await page.locator('#swap').evaluate(b => { b.hidden = true; });
  // A sticker in a link should follow it: record the clicks that reach the sticker's element, and their keys.
  await page.locator('peel-sticker').evaluate(el => {
    el.dataset.clicks = '';
    el.addEventListener('click', e => { el.dataset.clicks += e.metaKey ? 'M' : 'c'; });
  });
  const clicks = () => page.locator('peel-sticker').getAttribute('data-clicks');
  const edgeOf = s => ({ x: s.x - s.w / 2 + 4, y: s.y });

  const edge = edgeOf(await sticker(page));
  await page.mouse.click(edge.x, edge.y);
  await page.keyboard.down('Meta');
  await page.mouse.click(edge.x, edge.y);
  await page.keyboard.up('Meta');
  assert.equal(await clicks(), 'cM');

  const s = await sticker(page);
  await drag(page, edge, { x: s.x + s.w, y: s.y });
  assert.equal((await sticker(page)).state, 'held');
  await page.mouse.move(s.x + s.w, s.y + 120);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  await page.mouse.up();
  await page.waitForFunction(() => document.querySelector('peel-sticker-provider').engine.stickers[0].state === 'idle');
  assert.equal(await clicks(), 'cM');

  const moved = edgeOf(await sticker(page));
  assert.notEqual(moved.x, edge.x);
  await page.mouse.click(moved.x, moved.y);
  assert.equal(await clicks(), 'cMc');
});

test('a dropped sticker stays on the element it was dropped on as the page reflows', async t => {
  const page = await open(t);
  const s = await sticker(page);
  const heading = await page.locator('h1').boundingBox();
  const target = { x: heading.x + 120, y: heading.y + heading.height / 2 };

  await drag(page, { x: s.x - s.w / 2 + 4, y: s.y }, { x: s.x + s.w, y: s.y });
  assert.equal((await sticker(page)).state, 'held');
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(s.x + s.w + (target.x - s.x - s.w) * i / 12, s.y + (target.y - s.y) * i / 12);
    await page.evaluate(() => new Promise(requestAnimationFrame));
  }
  await page.mouse.up();

  const dropped = await sticker(page);
  assert.equal(dropped.state, 'idle');
  assert.equal(dropped.offset.length, 6);
  assert.equal(await page.evaluate(path => document.querySelector(path)?.localName, dropped.offset[3]), 'h1');

  // The heading moves; the sticker's home doesn't.
  await page.evaluate(() => { document.querySelector('h1').style.marginLeft = '150px'; });
  await page.evaluate(`${engineOf}.invalidate()`);
  await page.evaluate(() => new Promise(requestAnimationFrame));
  const moved = await sticker(page);
  assert.ok(Math.abs(moved.y - dropped.y) < 1, `${moved.y} vs ${dropped.y}`);
  assert.ok(moved.x > dropped.x + 30, `${moved.x} vs ${dropped.x}`);

  // A new sticker given that offset, as persist does after a reload, lands at the same point.
  const restored = await page.evaluate(async offset => {
    const engine = document.querySelector('peel-sticker-provider').engine;
    const first = engine.stickers[0];
    const again = engine.add({ image: document.querySelector('picture img'), anchor: first.anchor, width: first.width, offset });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    return { x: again.x, y: again.y };
  }, moved.offset);
  assert.ok(Math.abs(restored.x - moved.x) < 1 && Math.abs(restored.y - moved.y) < 1, JSON.stringify([restored, moved]));
});

test('a sticker persist puts back still leaves its mark at home; one the page starts elsewhere does not', async t => {
  const page = await open(t);
  const marked = await page.evaluate(() => {
    const engine = document.querySelector('peel-sticker-provider').engine;
    const first = engine.stickers[0];
    const def = { image: document.querySelector('picture img'), anchor: first.anchor, width: first.width };
    engine.saved.moved = [80, 40, 6];
    return {
      restored: engine.add({ ...def, id: 'moved' }).marked,
      placed: engine.add({ ...def, offset: [80, 40, 6] }).marked,
      placedThenMoved: engine.add({ ...def, id: 'moved', offset: [20, 0, 0] }).marked,
    };
  });
  assert.deepEqual(marked, { restored: true, placed: false, placedThenMoved: false });
});
