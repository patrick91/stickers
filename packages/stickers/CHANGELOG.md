# Changelog

## 0.4.3

- Fixed squashed SVG stickers in Firefox 162. When the browser distorts SVGs without explicit dimensions, the engine redraws the artwork from the loaded image so the outline and hit area match its original proportions.

## 0.4.2

- Fixed missing SVG stickers in Firefox 115. When the browser draws no pixels for an SVG without explicit dimensions, `mountSticker()` and the framework adapters retry with a copy sized to the image on the page. You can keep the original SVG unchanged.

## 0.4.1

- A sticker that `persist` puts back where a visitor left it leaves its mark at home again after a reload, where it was peeled from. Since 0.3.0 it left none until `reset()`, as if it had never been stuck there. A sticker the page itself starts away from home, with `offset`, still leaves none.

## 0.4.0

- A mouse click on a sticker, a press that comes straight back up without moving, clicks the element the sticker was made from, wherever the sticker now lies, with the keys held for it. A sticker inside a link, such as a site's logo, follows the link even when the click lands near its edge, where it would start a peel. Before, the sticker swallowed the click. A sticker over something else still keeps that from being clicked.
- New `restoreStickersScript(key)`, a script to inline in the page's head, so a sticker that `persist` puts back where it was left appears only there after a reload, rather than at home and then jumping. React's and Svelte's `<Sticker>` now render a `data-sticker-id` attribute for it.
- A sticker lying flat peels only from near its edge, as a real one would, rather than folding half of itself back when grabbed in the middle. The middle lets clicks and taps through to what's under it and shows no grab cursor; a thin sticker, such as a line of text, is all edge. The new `peelFrom` option set to `'anywhere'` brings back the old behaviour.
- A dropped sticker stays on the element it was dropped on, at the same point inside it, as the page reflows. Before, it kept a fixed offset from its home, so resizing the window, or a page with a different layout on a phone, left it somewhere unrelated. `persist` remembers the element, and positions saved by earlier versions still load as before.

## 0.3.0

- Buttons and dialogs above a sticker receive pointer input instead of peeling the sticker behind them.
- Replacing the `img` inside a `peel-sticker`'s `picture` now replaces its sticker too.
- Stickers can use an inline `svg` as their artwork: pass the element to `mountSticker()`, put it in `<peel-sticker>`, or give it to React's or Svelte's `<Sticker>` as its child in place of `src`. The sticker redraws when the svg's markup changes.
- On an HDR screen, a `glow` sticker in the dark shines brighter than the page's white. The new `hdr` option sets how much brighter; `1` turns it off. It needs WebGL `drawingBufferToneMapping`, which Chrome plans to ship in version 160.
- A sticker no longer jumps to the pointer as it comes off the page. It glides there over a moment, as its folded flap lays flat.
- New `swing`, `swingStrength`, `swingSpring`, `swingDamping`, `swingSmoothing`, `catchUp`, `liftSpring` and `dropSpring` options set how a dragged sticker turns, reaches the pointer, rises and settles.
- A sticker you drag stays exactly under the pointer, and swings with the pointer's speed, up to about 50°, settling back as the pointer stops. Before, it trailed the pointer on a spring, swung by up to about 23°, and stayed tilted where you dropped it.
- A sticker that starts away from home, such as one `persist` puts back where it was left after a reload, no longer leaves a mark at its home. It leaves one again once `reset()` returns it there.
- `persist` no longer forgets where stickers were left when they aren't on the page as another is moved, such as ones whose artwork is still loading. Before, moving or resetting any sticker saved only the stickers mounted at that moment.
- An svg file without a `width` and `height`, which some browsers, such as Firefox, give no natural size, becomes a sticker at the size the page lays it out. Before, it stayed a flat image.

## 0.2.2

- A peeled sticker keeps the point you grabbed under the pointer. Before, grabbing anywhere but the very edge, or dragging diagonally, peeled a far edge or a corner first and the flap trailed behind the pointer.
- Hovering a die-cut sticker lifts the edge under the pointer. Before, it could lift whichever part of the outline reached furthest that way, such as the bowl of a "d" when you hovered its stem.

## 0.2.1

- Die-cut outlines follow the artwork smoothly. Before, the white border bumped out and in along its edge, most visibly on large stickers and long, thin ones.
- Long, thin stickers get as fine an outline as other stickers, rather than a few rows of large steps.

## 0.2.0

The first release on npm.

- One WebGL2 engine with adapters for plain JavaScript (`@patrick91/stickers`), Web Components (`@patrick91/stickers/web-components`), React (`@patrick91/stickers/react`) and Svelte (`@patrick91/stickers/svelte`).
- 14 finishes, contour, circle, rectangle and rounded cuts, filled holes, remembered positions, an exploded view, and a `mirror` finish that can reflect a frame you supply.
- Stickers cut the same way from the same image file share one outline and one set of textures.
- `mountSticker()` and every adapter build outlines a few at a time between frames, artwork on screen first, so a page full of stickers doesn't freeze while it loads.
- `<peel-sticker>` accepts its `img` inside a `picture`, to serve AVIF or WebP with a fallback.

**Coming from 0.1**, a version that was only shared as a packed file: import the React components from `@patrick91/stickers/react`. The package root now exports the framework-free API and the shared types.
