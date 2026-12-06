import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createStickerEngine, mountSticker, StickerEngine } from '@patrick91/stickers';
import { defineStickerElements } from '@patrick91/stickers/web-components';
import { Sticker, StickerProvider, useStickers } from '@patrick91/stickers/react';

test('the vanilla and custom element entry points can be imported during SSR', () => {
  assert.equal(typeof StickerEngine, 'function');
  assert.equal(typeof mountSticker, 'function');
  assert.equal(createStickerEngine(), null);
  assert.doesNotThrow(() => defineStickerElements());
});

test('the React entry point preserves the client component directive', async () => {
  const source = await readFile(new URL(import.meta.resolve('@patrick91/stickers/react')), 'utf8');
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
  assert.doesNotMatch(html, /<canvas|opacity:0/);
});

test('an inline svg sticker renders the svg, laid out like an image, before WebGL boots', () => {
  const html = renderToStaticMarkup(
    createElement(StickerProvider, null, createElement(Sticker, { alt: 'Test sticker', width: 120, rotate: 5 },
      createElement('svg', { viewBox: '0 0 4 3', style: { color: 'red' } }, createElement('rect', { width: 4, height: 3 })))),
  );
  assert.match(html, /role="img" aria-label="Test sticker"/);
  assert.match(html, /<svg viewBox="0 0 4 3" style="display:block;width:100%;height:auto;transform:rotate\(5deg\);pointer-events:none;color:red"><rect/);
  assert.doesNotMatch(html, /<img/);
});

test('the engine is unavailable during server render', () => {
  function Probe() {
    assert.equal(useStickers(), null);
    return null;
  }
  renderToStaticMarkup(createElement(StickerProvider, null, createElement(Probe)));
});
