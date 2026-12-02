# @patrick91/stickers

Peelable, draggable stickers for the web. One WebGL2 engine, with adapters for Web Components, React, and Svelte. Each adapter keeps ordinary image markup in the layout, including when JavaScript or WebGL2 is unavailable.

**Not published to npm.** From the repository root:

```sh
npm ci
npm pack --workspace @patrick91/stickers
npm install /path/to/patrick91-stickers-0.2.0.tgz
```

The package ships ESM and TypeScript declarations. Use TypeScript's `bundler`, `node16`, or `nodenext` module resolution. Bare package imports in HTML examples need a bundler or an import map. The demo artwork isn't included in the package.

## Choose an integration

| Import | Use it for | Needs |
|---|---|---|
| `@patrick91/stickers` | Adding stickers to existing images, or controlling the renderer directly | No framework |
| `@patrick91/stickers/web-components` | Reusable HTML elements, with plain image fallback before registration | No framework |
| `@patrick91/stickers/react` | React components and a context hook | React 18.3 or 19 |
| `@patrick91/stickers/svelte` | Native Svelte components and a context store | Svelte 5 |

Framework peers are optional; only install the one you use. **Migrating from 0.1:** move React component imports to `@patrick91/stickers/react`. The package root now exports the framework-free API and shared types.

### Plain JavaScript

```html
<img id="planet" src="/art/planet.png" width="150" alt="Ringed planet">

<script type="module">
  import { createStickerEngine, mountSticker } from '@patrick91/stickers';

  const engine = createStickerEngine({ persist: 'page-stickers' });
  const dispose = mountSticker(engine, document.querySelector('#planet'), {
    id: 'planet',
    finish: 'holo',
  });

  // On unmount in a single-page app:
  // dispose();
  // engine?.destroy();
</script>
```

`createStickerEngine()` returns `null` outside the browser or when WebGL2 cannot initialize. `mountSticker()` waits for the image to load, uses it as the layout anchor by default, and returns a cleanup function. Set an explicit `anchor` or `width` in its options when you need to control layout or texture size. For loaded images, canvases, or bitmaps without an existing image element, use the lower-level `StickerEngine.add()` API.

### Web Components

```html
<script type="module">
  import { defineStickerElements } from '@patrick91/stickers/web-components';
  defineStickerElements();
</script>

<peel-sticker-provider persist="page-stickers">
  <peel-sticker sticker-id="planet" rotate="-6" finish="holo">
    <img src="/art/planet.png" width="150" height="120" alt="Ringed planet">
  </peel-sticker>
</peel-sticker-provider>
```

Registration is explicit, safe to import in SSR, and idempotent. Put an ordinary `img` directly in each `peel-sticker` and use its `width`, `height`, `alt`, and `crossorigin` attributes as usual. The wrapper accepts `sticker-id`, `rotate`, `finish` (named finishes), `cut`, `border`, and the boolean `fill-holes` attribute. The provider accepts `persist` and reads its optional JavaScript `options` property when connected. Call `provider.reset()` or `provider.setExploded(true)` to control the sheet.

### React

```tsx
import { Sticker, StickerProvider } from '@patrick91/stickers/react';

export function Page() {
  return (
    <StickerProvider persist="page-stickers">
      <Sticker id="planet" src="/art/planet.png" width={150} height={120}
        alt="Ringed planet" rotate={-6} finish="holo" />
    </StickerProvider>
  );
}
```

`useStickers()` returns the nearest provider's engine, or `null` until it is mounted. The components accept `className` and `style` for layout.

### Svelte

```svelte
<script>
  import { Sticker, StickerProvider } from '@patrick91/stickers/svelte';
</script>

<StickerProvider persist="page-stickers">
  <Sticker id="planet" src="/art/planet.png" width={150} height={120}
    alt="Ringed planet" rotate={-6} finish="holo" />
</StickerProvider>
```

Inside a component beneath a provider, `const engine = useStickers()` gives you a readable store. Call `$engine?.reset()` or `$engine?.setExploded(true)`. Stickers accept `class` and `style` for layout.

## Supply a mirror reflection

The `mirror` finish reflects a built-in room by default. Supply a ready image, canvas, bitmap, or video frame to replace it for every mirror sticker on that engine:

```js
engine.setMirrorSource(canvas);                 // After drawing into a canvas
engine.setMirrorSource(video, { flipX: true }); // For each ready camera frame
engine.setMirrorSource(null);                   // Clear the frame and restore the built-in room
```

Use a same-origin or CORS-readable source. A return value of `false` means the frame was not uploaded. Call again as new frames arrive. The library never requests camera access, starts playback, or stops media tracks. Your app owns those steps. Get the engine from `useStickers()` in React, the `useStickers()` store in Svelte, or the provider element’s `engine` property in Web Components.

The [webcam mirror lab](https://stickers.patrick.wtf/lab/#webcam-mirror) shows a live example.

## Common options

Use one engine or provider per document. Give it a stable `persist` key and give each sticker a unique `id` if you want to remember positions. Provide artwork from the same origin or from a server that sends CORS headers (use `crossOrigin="anonymous"` on React/Svelte or `crossorigin="anonymous"` on a regular image).

| Sticker option | Default | What it does |
|---|---|---|
| `width`, `height` | Required width in React/Svelte, optional height | Reserve layout space. Use CSS to make the box fluid. |
| `alt` | Empty | Accessible name. Omit it for decorative stickers. |
| `rotate` | `0` | Initial rotation in degrees. Use `rotation` with `mountSticker()`. |
| `finish` | `'gloss'` | Surface material. |
| `cut` | `'contour'` | Follow the artwork, or use `'circle'`, `'rect'`, or `'rounded'`. |
| `border` | `7` | White die-cut border in pixels. Use `0` for no border. |
| `fillHoles` | `false` | For contour cuts, leave stock behind enclosed gaps without changing the printed artwork. |

**Finishes:** `gloss` (alias `vinyl`), `matte`, `holo`, `transparent`, `glitter`, `mirror`, `pixie`, `brushed`, `prismatic`, `reflective`, `kraft`, `glow`, `low-tack`, and `hi-tack`. In JavaScript you can also pass a finish object, e.g. `{ base: 'mirror', gloss: 0.6, tack: 0.8 }`.

| Engine/provider option | Default | What it does |
|---|---|---|
| `persist` | Off | Local storage key for sticker positions. Use a different key for independent layouts. |
| `residue` | `1` | Strength of the ghost a sticker leaves behind. |
| `shadow` | `0.55` | Shadow opacity. |
| `touchHold` | `170` | Milliseconds to hold before dragging a sticker on a touch screen. |
| `hoverPeel` | `true` | Slightly lift a sticker edge under the mouse. |
| `gyroscope` | `false` | Slide the highlights as a phone or tablet tilts. iOS asks for motion permission on the first tap. |
| `zIndex` | `30` | Stacking order of the canvas. |
