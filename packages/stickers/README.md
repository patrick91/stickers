# @patrick91/stickers

Peelable, draggable stickers for the web. One WebGL2 engine, with adapters for Web Components, React, and Svelte. Each adapter keeps ordinary image markup in the layout, including when JavaScript or WebGL2 is unavailable.

Try the [demo](https://stickers.patrick.wtf), explore the [interactive docs](https://stickers.patrick.wtf/docs/), or tune a sticker and copy its code in the [sticker lab](https://stickers.patrick.wtf/lab/).

```sh
npm install @patrick91/stickers
```

The package is ESM only and ships TypeScript declarations. Use TypeScript's `bundler`, `node16`, or `nodenext` module resolution. Bare package imports in the HTML examples need a bundler or an import map. Replace `/art/planet.png` with your own artwork; demo images aren't included in the package.

The renderer needs WebGL2. If it cannot start, or JavaScript is unavailable, the artwork stays an ordinary image in the page.

## Choose an integration

| Import | Use it for | Needs |
|---|---|---|
| `@patrick91/stickers` | Adding stickers to existing images, or controlling the renderer directly | No framework |
| `@patrick91/stickers/web-components` | Reusable HTML elements, with plain image fallback before registration | No framework |
| `@patrick91/stickers/react` | React components and a context hook | React 18.3.1 or 19 |
| `@patrick91/stickers/svelte` | Native Svelte components and a context store | Svelte 5 |

Framework peers are optional; only install the one you use.

### Plain JavaScript

```html
<img id="planet" src="/art/planet.png" width="150" height="120" alt="Ringed planet">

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

`createStickerEngine()` returns `null` outside the browser, before `document.body` exists, or when WebGL2 cannot initialize. `mountSticker()` safely accepts `null`; otherwise, it waits for the image to load, uses it as the layout anchor by default, and returns a cleanup function. Call that function before removing the image, then destroy the engine when the page unmounts.

Outline builds run in batches, prioritising visible artwork so the page can respond between them. Each image stays visible until its sticker takes over. Set an explicit `anchor` or `width` to control layout or texture size. For loaded images, canvases, or bitmaps without an existing image element, use the lower-level `StickerEngine.add()` API.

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

Registration is explicit, safe during server rendering, and safe to call more than once. Put an ordinary `img` directly in each `peel-sticker` and use its `width`, `height`, `alt`, and `crossorigin` attributes as usual.

To offer multiple image formats, wrap the `img` in a `picture`; the sticker uses whichever source the browser picks. The element's styles only reach direct children, so style a nested `img` with `display: block; width: 100%; height: auto` and `transform: rotate(var(--peel-rotation, 0deg))` to match `rotate` while the image is visible.

In place of the `img`, a `peel-sticker` can hold an inline `svg`; see [Inline SVG](#inline-svg).

The wrapper accepts `sticker-id`, `rotate`, `finish` (named finishes), `cut`, `border`, and the boolean `fill-holes` attribute. The provider accepts `persist` and reads its optional JavaScript `options` property when connected. Set `options` before calling `defineStickerElements()` for existing markup, or before inserting a new provider into the document. Call `provider.reset()` or `provider.setExploded(true)` to control the sheet.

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

In a component beneath the provider, `useStickers()` returns its engine, or `null` before mount and when WebGL2 is unavailable. `Sticker` accepts `className` and `style` for layout; the provider adds no wrapper element.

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

Import `useStickers` from `@patrick91/stickers/svelte` inside a component beneath the provider. `const engine = useStickers()` gives you a readable store whose value is the engine or `null`. Call `$engine?.reset()` or `$engine?.setExploded(true)`. Stickers accept `class` and `style` for layout.

## Inline SVG

Every adapter, and `mountSticker()`, also takes an inline `svg` as the artwork in place of an image. The sticker redraws whenever the svg's markup changes.

```tsx
<Sticker id="badge" width={150} alt="Badge" rotate={-6}>
  <svg viewBox="0 0 100 80">…</svg>
</Sticker>
```

In Svelte, put the `svg` inside `<Sticker>` the same way. In Web Components, put it directly in `<peel-sticker>`, with a `width` attribute to set the sticker's width, as on an `img`. With `mountSticker()`, pass the `svg` element itself.

The sticker is drawn from a copy of the svg loaded as an image, so it sees none of the page's CSS and can't load anything else. `currentColor` and the svg's size are taken from the page. Classes styled by the page's stylesheets, `<use>` references to elements outside the svg, and web fonts don't reach the sticker; put styles inside the svg, or as attributes, instead.

## Supply a mirror reflection

The `mirror` finish reflects a built-in room by default. Supply a loaded image, canvas, bitmap, or ready video element to replace it for every mirror sticker on that engine:

```js
engine?.setMirrorSource(canvas);                // After drawing into a canvas
engine?.setMirrorSource(video, { flipX: true }); // For each ready camera frame
engine?.setMirrorSource(null);                  // Restore the built-in room
```

Use a same-origin or CORS-readable source. A return value of `false` means the frame was not uploaded. Call again as new frames arrive. The library never requests camera access, starts playback, or stops media tracks. Your app owns those steps. Get the engine from `useStickers()` in React, the `useStickers()` store in Svelte, or the provider element’s `engine` property in Web Components.

The [webcam mirror lab](https://stickers.patrick.wtf/lab/#webcam-mirror) shows a live example.

## Common options

Use one engine or provider per document. Give it a stable `persist` key and give each sticker a unique `id` if you want to remember positions. Provide artwork from the same origin or from a server that sends CORS headers (use `crossOrigin="anonymous"` on React/Svelte or `crossorigin="anonymous"` on a regular image).

The page shows each sticker at home until the engine starts, so one a visitor left elsewhere appears there first and then jumps. To show it only where it was left, inline the script `restoreStickersScript(key)` returns in the page's `<head>`, with the same key as `persist`. It hides the stickers that key remembers before the first paint, and the engine draws them in place. React's and Svelte's `<Sticker>` mark themselves with their `id`, and `<peel-sticker>` with its `sticker-id`. Without WebGL, the page shows them at home again.

```html
<script>{restoreStickersScript('page-stickers')}</script>
```

| Sticker option | Default | What it does |
|---|---|---|
| `width` | CSS or intrinsic image width | Artwork width in CSS pixels; also sets the texture resolution. In Web Components, set it on the inner `img` or `svg`. |
| `height` | From the image's aspect ratio | Set together with `width`, in the artwork's aspect ratio, to reserve space before the image loads. Width alone does not reserve its height. |
| `alt` | `''` in React and Svelte | Accessible name. Use `alt=""` for decorative images, including ordinary HTML `img` elements. |
| `rotate` | `0` | Initial rotation in degrees. Use `rotation` with `mountSticker()`. |
| `finish` | `'gloss'` | Surface material. |
| `cut` | `'contour'` | Follow the artwork, or use `'circle'`, `'rect'`, or `'rounded'`. |
| `border` | `7` | White die-cut border in pixels. Use `0` for no border. |
| `fillHoles` | `false` | For contour cuts, leave stock behind enclosed gaps without changing the printed artwork. |

**Finishes:** `gloss` (alias `vinyl`), `matte`, `holo`, `transparent`, `glitter`, `mirror`, `pixie`, `brushed`, `prismatic`, `reflective`, `kraft`, `glow`, `low-tack`, and `hi-tack`. Outside Web Components you can also pass a finish object that adjusts one of them, e.g. `{ base: 'mirror', gloss: 0.6, tack: 0.8 }`:

| Finish field | What it does |
|---|---|
| `base` | The named finish to start from. Default `'gloss'`. |
| `gloss` | Strength of the laminate's reflections. `1` is gloss vinyl, `0.16` is matte. |
| `grain` | Strength of the surface texture. |
| `tack` | `0` lifts easily and leaves no mark, `0.5` is ordinary vinyl, `1` clings and leaves more behind. |

| Engine/provider option | Default | What it does |
|---|---|---|
| `persist` | Off | Local storage key for sticker positions. Use a different key for independent layouts. |
| `residue` | `1` | Strength of the ghost a sticker leaves where it was first stuck. One `persist` puts back where a visitor left it still leaves its mark at home. One the page starts away from home, with `offset`, leaves none until `reset()` returns it. `0` turns it off. |
| `shadow` | `0.55` | Shadow opacity, 0 to 1. Raise it on dark pages. |
| `touchHold` | `170` | Milliseconds a finger must rest on a sticker before it grabs, so swipes still scroll the page. `0` grabs at once but stops the page scrolling from a sticker. |
| `hoverPeel` | `true` | Slightly lift a sticker edge under the mouse. |
| `peelFrom` | `'edge'` | Where a peel can start. `'edge'`: near the die-cut edge, the way you'd lift a real sticker with a fingernail; clicks and taps in the middle reach what's under the sticker. A thin sticker, such as a line of text, is all edge. Wherever it starts, a click that doesn't move clicks the sticker's own element, so a sticker in a link follows it. `'anywhere'`: any point on the sticker. |
| `gyroscope` | `false` | Slide the highlights as a phone or tablet tilts. iOS asks for motion permission on the first tap. |
| `detachAt` | `0.74` | How much of a sticker must be peeled, as a fraction of its length in the pull direction, before it comes off and follows the pointer. |
| `liftHeight` | `15` | How high a held sticker floats, in pixels. It moves the shadow further out. |
| `swing` | `50` | Most a held sticker turns, in degrees, as the pointer moves it. `0` keeps it straight. |
| `swingStrength` | `3.95` | How far a given pointer speed turns a held sticker, up to `swing`. |
| `swingSpring` | `17.5` | How quickly a held sticker turns back once the pointer slows, per second. |
| `swingDamping` | `0.45` | How much it overshoots on the way back. `1` doesn't; lower values wobble. |
| `swingSmoothing` | `35.5` | How quickly the swing follows the pointer's speed, per second. Lower values make it lazier. |
| `catchUp` | `14` | How quickly a sticker reaches the pointer after it comes off the page, per second. |
| `liftSpring` | `17` | How quickly a grabbed sticker rises to `liftHeight`, per second. |
| `dropSpring` | `25` | How quickly a dropped sticker settles back onto the page, per second. |
| `light` | `[-0.38, -0.56, 0.74]` | Direction to the light: x to the right, y down, z towards the viewer. |
| `shadowSlope` | `[0.3, 0.52]` | Shadow offset in pixels per pixel of height. |
| `hdr` | `2.5` | On an HDR screen, how many times brighter than white a `glow` sticker shines in the dark. `1` turns it off. Requires WebGL `drawingBufferToneMapping` and floating-point colour buffers; the engine detects support at startup and uses standard rendering elsewhere. |
| `maxDpr` | `2` | Highest device pixel ratio the canvas renders at. Lower it to save GPU time on dense screens. |
| `overscan` | `240` | Pixels the canvas extends above and below the viewport, so scrolling doesn't show undrawn stickers. |
| `zIndex` | `30` | Stacking order of the canvas. |

The React and Svelte providers and the `peel-sticker-provider` element read their options once, when they mount. For most live changes, assign the option on `engine.opts` and call `engine.invalidate()`:

```js
if (engine) {
  engine.opts.shadow = 0.8;
  engine.invalidate();
}
```

Recreate the engine to change `persist`, `zIndex` or whether HDR is enabled. A live `maxDpr` change affects the canvas after the next resize, but does not rebuild existing textures; set it at setup for consistent canvas and texture resolution. `overscan` can change on a live engine.

## API reference

### `createStickerEngine(options?)`

```ts
function createStickerEngine(options?: EngineOptions): StickerEngine | null;
```

Creates the engine and the one canvas it draws every sticker on. Returns `null` during server rendering, before `document.body` exists, and when WebGL2 can't start. Prefer it to `new StickerEngine()`, which throws outside the browser and, without WebGL2, returns an engine whose `ok` is `false`. The providers call it for you.

### `mountSticker(engine, image, options?)`

```ts
function mountSticker(engine: StickerEngine | null, image: HTMLImageElement | SVGSVGElement, options?: StickerMountOptions): () => void;
```

Makes an `img` a sticker once it loads, and rebuilds it whenever the image loads new artwork. It also takes an inline `svg`, which it rebuilds whenever the svg's markup changes; see [Inline SVG](#inline-svg). The image stays in the layout and the accessibility tree, and turns transparent while the canvas draws it. Returns a cleanup function that removes the sticker and shows the image again; call it before you remove the image. It does nothing when `engine` is `null`.

`options` are the [`add()` options](#add-options) without `image`. `width` defaults to the image's rendered width, and `anchor` to the image itself; pass `anchor: null` to place it with `x` and `y` instead. If the image fails to load, the sticker is removed and the `img` shown again. A cross-origin image served without CORS stays a plain image, and a warning is logged.

### `StickerEngine`

Get it from `createStickerEngine()`, from `useStickers()` in React or Svelte, or from a provider element's `engine` property.

| Member | What it does |
|---|---|
| `ok` | `false` when WebGL2 is unavailable. Nothing is drawn, and `add()` must not be called. |
| `stickers` | Every sticker, in drawing order: the last is on top. |
| `opts` | The engine options, with defaults filled in. See [Common options](#common-options) for changing them. |
| `onChange` | `(sticker) => void`, called after a visitor drops a sticker they moved. `reset()` doesn't call it. |
| `onHover` | `(sticker \| null) => void`, called with the sticker under the pointer whenever that changes, or with `null`. |
| `add(options)` | Adds a sticker for artwork that has already loaded, builds its outline at once, and returns it. Throws if the image is cross-origin and wasn't served with CORS. |
| `remove(sticker)` | Removes a sticker. |
| `reset(sticker?)` | Flies one sticker, or all of them, back home, and forgets where the visitor left them. |
| `setExploded(on)` | Tips every sticker back and pulls its layers apart, or puts them back. |
| `setMirrorSource(source, options?)` | See [Supply a mirror reflection](#supply-a-mirror-reflection). |
| `invalidate()` | Asks for a redraw on the next frame. |
| `destroy()` | Removes the canvas and its listeners and frees GPU memory. Images mounted with `mountSticker()` stay transparent until you call their cleanup functions. |

`onChange` and `onHover` each hold one function; assigning one replaces the last.

#### `add()` options

| Option | What it does |
|---|---|
| `image` | Required. A loaded image, canvas, or bitmap with a transparent background. |
| `width` | Required. Width of the artwork in CSS pixels. It also sets the texture resolution. |
| `anchor` | Element whose centre is the sticker's home. Its rendered width scales the sticker, so the sticker moves and resizes with the layout. |
| `x`, `y` | Home in document pixels, for a sticker without an anchor. |
| `rotation` | Degrees. |
| `finish`, `cut`, `border`, `fillHoles` | As in [Common options](#common-options). |
| `id` | Lets `persist` remember where the visitor left the sticker. Unique per engine. |
| `offset` | `[dx, dy, degrees]` from home to start at. A position remembered under `id` takes its place. It can go on with where the sticker was dropped, as `Sticker`'s `offset` gives it. |
| `paper`, `back` | RGB colours, 0 to 1, of the sticker's stock and of its adhesive side. |

#### `Sticker`

What `add()` returns and `engine.stickers` holds. Its type is exported as `EngineSticker`.

| Member | What it does |
|---|---|
| `id` | The `id` it was added with, or `null`. |
| `state` | `'idle'`, `'peel'` while being peeled, `'held'` once off the page and following the pointer, or `'fly'` while returning home. |
| `x`, `y` | Centre in document pixels. |
| `offset` | `[dx, dy, degrees]` from home, which is what `persist` saves. Once a visitor drops the sticker on an element, it goes on with that element's path and the point inside it, as fractions of its width and height: the sticker stays at that point as the page reflows, such as when the window is resized. The path counts child positions up from the element's nearest ancestor with an `id`, so give the main parts of the page ids to keep stickers in place across changes to the page. Off any element, or when the path no longer finds one after a reload, the sticker keeps its offset from home. |
| `setImage(image)` | Replaces the artwork with another loaded image, keeping the sticker's place and settings. |

### Web Components

`defineStickerElements()` registers both elements. It's safe to import during server rendering and to call more than once.

`<peel-sticker-provider>` owns the engine for the stickers inside it, and lays out as if it weren't there (`display: contents`). Removing it from the document destroys the engine. In TypeScript, `document.querySelector('peel-sticker-provider')` returns a `StickerProviderElement`.

| Member | What it does |
|---|---|
| `persist` attribute | As the engine option. It overrides `options.persist`. |
| `options` property | Other engine options. Set it before the element joins the document. |
| `engine` property | The `StickerEngine`, or `null` before it connects and without WebGL2. |
| `reset()`, `setExploded(on)` | As on the engine. |

`<peel-sticker>` must be inside a provider, and holds one `img`, directly or in a `picture`, or one inline `svg`. The `img`'s or `svg`'s `width` attribute sets both the element's width and the texture size. Changing any of these attributes, or the image's `width`, rebuilds the sticker.

| Attribute | What it does |
|---|---|
| `sticker-id` | The sticker's `id`. |
| `rotate` | Rotation in degrees. |
| `finish` | A named finish. |
| `cut`, `border` | As in [Common options](#common-options). |
| `fill-holes` | Present to fill enclosed holes. |

### React

`<StickerProvider>` takes the engine options as props. It creates the engine after it mounts and destroys it when it unmounts.

`<Sticker>` takes `src`, `width`, `height`, `alt`, `rotate`, `finish`, `cut`, `border`, `fillHoles`, `id`, `crossOrigin`, `className`, and `style`. It renders a `span` around an `img`, which server rendering outputs as plain markup. In place of `src`, pass one inline `svg` as its child; `height` and `crossOrigin` don't apply to it. Changing `src`, `width`, `rotate`, `finish`, `cut`, `border`, `fillHoles`, `id`, or `crossOrigin` rebuilds the sticker.

`useStickers()` returns the nearest provider's engine, or `null` during server rendering, before the provider mounts, and without WebGL2.

The entry point is marked `'use client'`, so React Server Components can render these components.

### Svelte

The same components and props as React, with `class` and `style` strings in place of `className` and `style`. `useStickers()` returns a readable store of the engine.

### Types

| Entry point | Types |
|---|---|
| `@patrick91/stickers` | `EngineOptions`, `StickerOptions`, `StickerMountOptions`, `StickerImageProps`, `StickerFinish`, `StickerFinishName`, `StickerCut`, `MirrorSource`, `MirrorSourceOptions`, `EngineSticker` |
| `@patrick91/stickers/react`, `@patrick91/stickers/svelte` | `StickerProps`, `StickerProviderProps` |
| `@patrick91/stickers/web-components` | `StickerProviderElement` |

## Accessibility and motion

- The canvas is hidden from assistive technology; the original markup supplies the accessible name. Give meaningful stickers descriptive `alt` text. Use `alt=""` for decorative images; React and Svelte stickers default to it.
- Peeling and dragging work with a mouse, pen, or finger. There's no keyboard equivalent, so don't make anything reachable only by moving a sticker.
- With `prefers-reduced-motion: reduce`, stickers don't drop in or lift an edge under the pointer, and `reset()` and `setExploded()` jump to the end instead of animating. Dragging still follows the pointer.
- While a sticker is held, text selection is turned off for the page.

## Performance

- One canvas draws every sticker, and only when something on it changes.
- Stickers cut the same way from the same image file share one outline and one set of textures.
- Building an outline takes a few milliseconds per sticker, more on a phone. `mountSticker()` and the adapters spread those builds across tasks, prioritising visible artwork so the page can respond between batches. `add()` builds at once.
- With the default `maxDpr`, a sticker's texture is at most 2.6 times its `width` and 2048 pixels across, so artwork files wider than that only cost download time. With `<peel-sticker>`, you can serve AVIF or WebP in a `picture`.

## Licence

MIT. The full text is in the package's `LICENSE` file.
