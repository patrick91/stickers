import { copyFile } from 'node:fs/promises';

// TypeScript emits the React entry point. The original engine ships unchanged
// alongside it, with its authored declarations.
await Promise.all(['sticker-engine.js', 'sticker-engine.d.ts'].map(file =>
  copyFile(new URL(`../src/${file}`, import.meta.url), new URL(`../dist/${file}`, import.meta.url)),
));
