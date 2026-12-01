# Peelable Stickers

A framework-agnostic WebGL2 library for peelable stickers and its [interactive demo](https://stickers.patrick.wtf). Start with the vanilla engine or use the Web Components, React, or Svelte adapter. The [sticker lab](https://stickers.patrick.wtf/lab/) lets you preview settings and copy code for any of the four integrations.

- [`packages/stickers`](./packages/stickers): `@patrick91/stickers`, with the WebGL2 engine, framework adapters, and TypeScript declarations.
- [`site`](./site): a static Vite + React demo that consumes the workspace package. The artwork used by the demo isn't bundled in the npm package.

## Develop

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
npm run check
npm test
npm run build
```

The package is **not published to npm**. To try it in another React app, pack it locally and install that file from the other app:

```sh
npm pack --workspace @patrick91/stickers
npm install /path/to/stickers/patrick91-stickers-0.2.0.tgz
```

See the [package README](./packages/stickers/README.md) for usage and the API for each integration.

The project-logo sticker sheets use SVGs from [Devicon v2.18.0](https://github.com/devicons/devicon/tree/v2.18.0) (commit `ff435a0fff0391aefbf70d63a3fe7cfe64f82df0`). The original file names and [Devicon license](./site/public/stickers/projects/LICENSE.txt) are kept alongside the SVGs. The FastAPI sticker uses the mark from the [FastAPI project’s official teal vector logo](https://github.com/fastapi/fastapi/blob/f0a982fba97c78dc5390dacb63cdb8961f759144/docs/en/docs/img/logo-teal-vector.svg). The logos are trademarks of their respective owners and are shown to identify the projects. The ghost in the materials section is the Ghost from Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (flat style, MIT licence in [`site/public/stickers/ghost-LICENSE.txt`](./site/public/stickers/ghost-LICENSE.txt)). The laptop lid logos on the home page are listed in [`site/public/laptops/LICENSE.txt`](./site/public/laptops/LICENSE.txt).

The demo's original sticker artwork sources are in `site/art`. To regenerate the PNGs with Chromium, install Playwright locally without adding it as a dependency:

```sh
npm install --no-save --workspace stickers-site playwright
npx playwright install chromium
node site/art/export.cjs
```

## Deploy the site

Cloudflare Workers Builds connects the existing `patrick91-stickers` Worker to this private repo. Pushes to `main` run `npm run check && npm test && npm run build` on Node.js 22, then `npx wrangler deploy` if the build passes. Preview builds are disabled. Cloudflare manages the deployment credential; GitHub Actions is only used for CI and has no Cloudflare secrets.

To deploy manually, authenticate Wrangler to the Cloudflare account that owns `patrick.wtf` and run `npm run deploy`. The Vite output in `site/dist` is served as Workers Static Assets at [stickers.patrick.wtf](https://stickers.patrick.wtf/).
