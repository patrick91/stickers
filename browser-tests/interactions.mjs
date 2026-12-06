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
