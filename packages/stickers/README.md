# @patrick91/stickers

Peelable, draggable stickers for React. Grab an edge to lift the sticker, pull it free, then stick it somewhere else. The package uses one WebGL2 canvas per provider and shows plain images until the canvas is ready or if WebGL2 is unavailable.

**Not published to npm.** From the repository root, run `npm ci` and then `npm pack --workspace @patrick91/stickers` to build a local tarball. Install that tarball in your app with `npm install /path/to/patrick91-stickers-0.1.0.tgz`.

The package has a React 18.3 or 19 peer dependency and ships ESM and TypeScript declarations.

## Quick start

```tsx
import { Sticker, StickerProvider } from '@patrick91/stickers';

export function Page() {
  return (
    <StickerProvider persist="page-stickers">
      <Sticker
        id="planet"
        src="/art/planet.png"
        width={150}
        height={120}
        alt="Ringed planet"
        rotate={-6}
        finish="holo"
      />
    </StickerProvider>
  );
}
```

Place one provider around the areas that share a canvas. Each sticker is an inline-block you can position with CSS. Use a transparent image from the same origin or from a server that sends CORS headers, with `crossOrigin="anonymous"` on the sticker.

### Sticker props

| Prop | Default | What it does |
|---|---|---|
| `src` | Required | URL of the sticker artwork. |
| `width` | Required | Artwork width in CSS pixels. Use `style` or `className` to make the box fluid. |
| `height` | Intrinsic | Reserve space before the artwork loads. |
| `alt` | `''` | Accessible name. Omit it for decorative stickers. |
| `rotate` | `0` | Initial rotation, in degrees. |
| `finish` | `'gloss'` | Surface material. |
| `cut` | `'contour'` | Follow the artwork, or use `'circle'`, `'rect'`, or `'rounded'`. |
| `border` | `7` | White die-cut border in pixels. Use `0` for no border. |
| `id` | None | Stable identifier for saving a sticker's position. |
| `crossOrigin` | None | CORS credential mode for off-origin artwork. |
| `className`, `style` | None | Apply ordinary CSS to the layout box. |

### Finishes

`gloss` (alias `vinyl`), `matte`, `holo`, `transparent`, `glitter`, `mirror`, `pixie`, `brushed`, `prismatic`, `reflective`, `kraft`, `glow`, `low-tack`, and `hi-tack`.

To customize the material, supply an object such as `finish={{ base: 'mirror', gloss: 0.6, tack: 0.8 }}`.

### Provider options

| Option | Default | What it does |
|---|---|---|
| `persist` | Off | Local storage key for sticker positions. Pick a different key for each page or independent layout. |
| `residue` | `1` | Strength of the ghost a sticker leaves behind. |
| `shadow` | `0.55` | Shadow opacity. |
| `touchHold` | `170` | Milliseconds of touch-and-hold before a sticker detaches from normal scrolling. |
| `hoverPeel` | `true` | Slightly lift a sticker edge under the mouse. |
| `zIndex` | `30` | Stacking order of the canvas. |

Provider options are read on mount. `useStickers()` gives a component beneath the provider access to `reset()` and `setExploded(true)`. It returns `null` before mount and without WebGL2.
