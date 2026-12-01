import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Sticker, StickerProvider, useStickers } from '@patrick91/stickers';

test('the public entry point preserves the client component directive', async () => {
  const source = await readFile(new URL(import.meta.resolve('@patrick91/stickers')), 'utf8');
  assert.match(source, /^['"]use client['"];/);
});

test('stickers render a labelled static image before WebGL boots', () => {
  const html = renderToStaticMarkup(
    createElement(StickerProvider, null, createElement(Sticker, {
      src: '/test.png', alt: 'Test sticker', width: 120, height: 90,
    })),
  );
  assert.match(html, /role="img" aria-label="Test sticker"/);
  assert.match(html, /<img[^>]+src="\/test\.png"[^>]+width="120"[^>]+height="90"/);
  assert.doesNotMatch(html, /<canvas|visibility:hidden/);
});

test('the engine is unavailable during server render', () => {
  function Probe() {
    assert.equal(useStickers(), null);
    return null;
  }
  renderToStaticMarkup(createElement(StickerProvider, null, createElement(Probe)));
});
