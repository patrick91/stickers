// After `vite build`, fill each page's #root with its server-rendered HTML, so the text and
// artwork are there before (or without) JavaScript. src/render.tsx then hydrates it.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const PAGES = {
  'dist/index.html': ['/src/components/Lab.tsx', 'Lab'],
  'dist/lab/index.html': ['/src/components/playground/StickerLab.tsx', 'StickerLab'],
};

const root = fileURLToPath(new URL('.', import.meta.url));
const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  for (const [page, [module, name]] of Object.entries(PAGES)) {
    const file = root + page;
    const html = await readFile(file, 'utf8');
    const empty = '<div id="root"></div>';
    if (!html.includes(empty)) throw new Error(`${page} has no empty #root`);
    const component = (await vite.ssrLoadModule(module))[name];
    await writeFile(file, html.replace(empty, `<div id="root">${renderToString(createElement(component))}</div>`));
  }
} finally {
  await vite.close();
}
