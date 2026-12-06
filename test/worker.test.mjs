import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker from '../site/worker.ts';

// Static assets with a page and its Markdown version.
const env = {
  ASSETS: {
    fetch: async request => {
      const { pathname } = new URL(request.url);
      if (pathname === '/docs/') return new Response('<h1>Docs</h1>', { headers: { 'Content-Type': 'text/html' } });
      if (pathname === '/docs/index.md') return new Response('# Docs', { headers: { 'Content-Type': 'text/markdown' } });
      return new Response('Not found', { status: 404 });
    },
  },
};

const get = (path, accept) =>
  worker.fetch(new Request(`https://stickers.patrick.wtf${path}`, { headers: accept ? { Accept: accept } : {} }), env);

test('agents that ask for Markdown get the Markdown version of a page', async () => {
  for (const accept of ['text/markdown', 'text/markdown, text/html, */*', 'text/html;q=0.5, text/markdown']) {
    const response = await get('/docs/', accept);
    assert.equal(await response.text(), '# Docs', accept);
    assert.equal(response.headers.get('Content-Type'), 'text/markdown; charset=utf-8');
    assert.match(response.headers.get('Vary'), /Accept/);
  }
});

test('browsers and clients that prefer HTML get the page', async () => {
  for (const accept of [null, 'text/html,application/xhtml+xml,*/*;q=0.8', 'text/html, text/markdown;q=0.9', 'text/markdown;q=0']) {
    const response = await get('/docs/', accept);
    assert.equal(await response.text(), '<h1>Docs</h1>', String(accept));
    assert.match(response.headers.get('Vary'), /Accept/);
    assert.equal(response.headers.get('Link'), '</docs/index.md>; rel="alternate"; type="text/markdown"');
  }
});

test('a page without a Markdown version falls back to the page', async () => {
  const response = await get('/missing/', 'text/markdown');
  assert.equal(response.status, 404);
});
