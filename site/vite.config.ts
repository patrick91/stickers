import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import type { Connect, Plugin } from 'vite';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// /docs and /lab redirect to /docs/ and /lab/, as Cloudflare does in production. Without this, Vite's
// dev and preview servers answer them with the home page.
const redirect: Connect.NextHandleFunction = (req, res, next) => {
  const [path, query] = (req.url ?? '').split(/(?=\?)/);
  if (path !== '/docs' && path !== '/lab') return next();
  res.writeHead(301, { Location: `${path}/${query ?? ''}` }).end();
};
const trailingSlash: Plugin = {
  name: 'trailing-slash',
  configureServer: server => { server.middlewares.use(redirect); },
  configurePreviewServer: server => { server.middlewares.use(redirect); },
};

export default defineConfig({
  plugins: [react(), trailingSlash],
  build: { rollupOptions: { input: { home: page('index.html'), lab: page('lab/index.html'), docs: page('docs/index.html') } } },
});
