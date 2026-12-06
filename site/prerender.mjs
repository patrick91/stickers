// After `vite build`, fill each page's #root with its server-rendered HTML, so the text and
// artwork are there before (or without) JavaScript. On the lab and the docs, src/render.tsx then hydrates it; the
// home page needs no React in the browser (src/home.ts). Then write the Markdown versions of the pages and
// /llms.txt, for AI agents (src/markdown.ts).
import { access, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const PAGES = {
  'dist/index.html': ['/src/components/Lab.tsx', 'Lab'],
  'dist/lab/index.html': ['/src/components/playground/StickerLab.tsx', 'StickerLab'],
  'dist/docs/index.html': ['/src/components/Docs.tsx', 'Docs'],
  'dist/credits/index.html': ['/src/components/Credits.tsx', 'Credits'],
};

const root = fileURLToPath(new URL('.', import.meta.url));

// Put the head script and the stylesheets in the page itself, so a first visit can paint as soon as
// the HTML arrives instead of waiting another round trip for each.
async function inline(html) {
  html = html.replace('<script src="/page.js"></script>', `<script>${(await readFile(root + 'public/page.js', 'utf8')).trim()}</script>`);
  for (const [tag, href] of [...html.matchAll(/<link rel="stylesheet" crossorigin href="(\/assets\/[^"]+\.css)">/g)]) {
    html = html.replace(tag, `<style>${(await readFile(root + 'dist' + href, 'utf8')).trim()}</style>`);
  }
  if (/<link rel="stylesheet"|src="\/page\.js"/.test(html)) throw new Error('a stylesheet or the head script was left out of the page');
  return html;
}

// The laptop lid is what a visitor sees first. Its vector artwork and the laptop's logo go in the page
// as data URIs, so the lid is complete at first paint instead of a round trip later. Artwork further
// down still loads from its URL: everything inlined is bytes the rest of the page streams in behind.
async function inlineLid(html) {
  const data = async path => 'data:image/svg+xml,' + (await readFile(root + 'public' + path, 'utf8')).trim()
    .replace(/\s+/g, ' ').replace(/[%#<>"&]/g, encodeURIComponent);
  const start = html.indexOf('<div class="lid"'), end = html.indexOf('</div>', start);
  if (start < 0) throw new Error('the home page has no laptop lid');
  let lid = html.slice(start, end);
  for (const attr of new Set(lid.match(/src="\/stickers\/[^"]+\.svg"/g))) lid = lid.replaceAll(attr, `src="${await data(attr.slice(5, -1))}"`);
  html = html.slice(0, start) + lid + html.slice(end);
  for (const url of new Set(html.match(/url\(\/laptops\/[^)]+\.svg\)/g))) html = html.replaceAll(url, `url("${await data(url.slice(4, -1))}")`);
  return html;
}

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  for (const [page, [module, name]] of Object.entries(PAGES)) {
    const file = root + page;
    const html = await readFile(file, 'utf8');
    const empty = '<div id="root"></div>';
    if (!html.includes(empty)) throw new Error(`${page} has no empty #root`);
    const component = (await vite.ssrLoadModule(module))[name];
    let out = await inline(html.replace(empty, `<div id="root">${renderToString(createElement(component))}</div>`));
    if (page === 'dist/index.html') out = await inlineLid(out);
    // A browser takes a picture's AVIF source whenever it can decode AVIF, and does not fall back to
    // the img if that file is missing, so check that every image the page names was published.
    for (const [, path] of out.matchAll(/(?:src|srcset)="(\/(?:stickers|laptops)\/[^"]+)"/gi)) {
      await access(root + 'public' + path).catch(() => { throw new Error(`${page} shows ${path}, which is not in public/`); });
    }
    await writeFile(file, out);
  }
  const { agentFiles } = await vite.ssrLoadModule('/src/markdown.ts');
  const files = agentFiles(await readFile(root + '../packages/stickers/README.md', 'utf8'));
  for (const [path, text] of Object.entries(files)) await writeFile(root + 'dist/' + path, text);
} finally {
  await vite.close();
}
