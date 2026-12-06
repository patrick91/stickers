# Peelable Stickers

Turn an image into a sticker visitors can peel, drag, and stick anywhere on the page. One WebGL2 canvas draws the stickers; without WebGL2, the images stay in place.

[![Try the interactive demo: a laptop lid covered in peelable stickers](./site/public/social/card.png)](https://stickers.patrick.wtf/)

## Add a sticker

```sh
npm install @patrick91/stickers
```

In a page served by a bundler such as Vite, start with your own transparent image:

```html
<img id="planet" src="/art/planet.png" width="150" height="120" alt="Ringed planet">

<script type="module">
  import { createStickerEngine, mountSticker } from '@patrick91/stickers';

  const engine = createStickerEngine();
  const dispose = mountSticker(engine, document.querySelector('#planet'), { finish: 'holo' });
</script>
```

Share the engine between images. In a single-page app, call `dispose()` before removing the image and `engine?.destroy()` when the page unmounts.

- [Interactive docs](https://stickers.patrick.wtf/docs/): setup and live examples for plain JavaScript, Web Components, React, and Svelte.
- [Sticker lab](https://stickers.patrick.wtf/lab/): preview settings and copy code for any integration.
- [Package README](./packages/stickers/README.md): usage and the full API reference.

## Repository

- [`packages/stickers`](./packages/stickers): `@patrick91/stickers`, with the WebGL2 engine, framework adapters, and TypeScript declarations.
- [`site`](./site): a static Vite + React demo that consumes the workspace package. The artwork used by the demo isn't bundled in the npm package.

## Develop

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Run validation separately:

```sh
npm run check
npm test
npm run build
```

To run the browser interaction tests:

```sh
npx playwright install --only-shell chromium
npm run test:browser
```

To try local changes in another app, build a tarball from this repository:

```sh
npm pack --workspace @patrick91/stickers
```

Then, from the other app, run `npm install /absolute/path/to/the-generated.tgz`, using the filename printed by `npm pack`.

## Publish the package

GitHub Actions publishes the package when a version tag is pushed. It uses npm's [trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm token is stored anywhere, and npm links each release to the workflow run that built it.

1. Set the new `version` in `packages/stickers/package.json`, and describe the release at the top of [`packages/stickers/CHANGELOG.md`](./packages/stickers/CHANGELOG.md).
2. Push that to `main`, then tag the commit with the version and push the tag:

   ```sh
   version=$(node -p "require('./packages/stickers/package.json').version")
   git tag "v$version"
   git push origin "v$version"
   ```

The [Publish workflow](./.github/workflows/publish.yml) fails if the tag doesn't match the version. Otherwise it runs the checks and tests and publishes. To see the files a release would contain, run `npm publish --workspace @patrick91/stickers --dry-run`.

npm trusts the workflow by its file name. That's set in the package's settings on npmjs.com, under Trusted publishing: user `patrick91`, repository `stickers`, workflow `publish.yml`, no environment. Change it there before renaming the workflow.

## Licence

The code in this repository is MIT licensed; see [`LICENSE`](./LICENSE). The `@patrick91/stickers` package ships the same licence. The licence doesn't cover the artwork: the sticker images in `site/public/stickers` and their sources in `site/art`, the project and laptop logos, and the fonts. The third-party ones keep their own licences, listed below and next to the files.

The project-logo sticker sheets use SVGs from [Devicon v2.18.0](https://github.com/devicons/devicon/tree/v2.18.0) (commit `ff435a0fff0391aefbf70d63a3fe7cfe64f82df0`). The original file names and [Devicon license](./site/public/stickers/projects/LICENSE.txt) are kept alongside the SVGs. The FastAPI sticker uses the mark from the [FastAPI project’s official teal vector logo](https://github.com/fastapi/fastapi/blob/f0a982fba97c78dc5390dacb63cdb8961f759144/docs/en/docs/img/logo-teal-vector.svg). The logos are trademarks of their respective owners and are shown to identify the projects. The ghost in the materials section is the Ghost from Microsoft's [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (flat style, MIT licence in [`site/public/stickers/ghost-LICENSE.txt`](./site/public/stickers/ghost-LICENSE.txt)). The hands in the home page's intro animation, `site/public/hand*.png`, are Fluent Emoji's Palm Down Hand in four skin tones (3D style, MIT licence in [`site/public/hand-LICENSE.txt`](./site/public/hand-LICENSE.txt)). The laptop lid logos on the home page are listed in [`site/public/laptops/LICENSE.txt`](./site/public/laptops/LICENSE.txt).

## Regenerate demo artwork

The demo's original sticker artwork sources are in `site/art`. To regenerate the PNGs with Chromium:

```sh
npx playwright install --only-shell chromium
node site/art/export.cjs
```

Chromium writes PNGs about twice the size they need to be. Recompress them losslessly with [oxipng](https://github.com/shssoichiro/oxipng) before committing:

```sh
oxipng -o 4 --strip safe site/public/stickers/*.png
```

The site doesn't serve the PNGs. It serves an AVIF copy of each, with a lossless WebP copy for browsers that can't decode AVIF, such as Safari before macOS 13 and iOS 16. Make both whenever a PNG changes:

```sh
for png in site/public/stickers/*.png; do
  magick "$png" -define webp:lossless=true -define webp:exact=true -define webp:method=6 -quality 100 "${png%.png}.webp"
done
uvx --with pillow python -c 'import sys; from PIL import Image; [Image.open(p).convert("RGBA").save(p[:-4] + ".avif", quality=60, subsampling="4:4:4", speed=2) for p in sys.argv[1:]]' site/public/stickers/*.png
```

The WebP decodes to the same pixels as the PNG and is about 40% smaller. The AVIF is lossy and about a third the size of the WebP, at a quality where neither the artwork nor the alpha edge that the die-cut outline follows looks any different. Pillow's AVIF encoder keeps that edge closer than ImageMagick's at the same size. The site build fails if a page refers to an image that isn't in `site/public`.

## Deploy the site

Cloudflare Workers Builds connects the existing `patrick91-stickers` Worker to this repo. Pushes to `main` run `npm run check && npm test && npm run build` on Node.js 22, then `npx wrangler deploy` if the build passes. Preview builds are disabled. Cloudflare manages the deployment credential; GitHub Actions is only used for CI and has no Cloudflare secrets.

To deploy manually, authenticate Wrangler to the Cloudflare account that owns `patrick.wtf` and run `npm run deploy`. The Vite output in `site/dist` is served as Workers Static Assets at [stickers.patrick.wtf](https://stickers.patrick.wtf/).
