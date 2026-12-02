import { StickerEngine } from './sticker-engine.js';
import type { EngineOptions, Sticker, StickerOptions } from './sticker-engine.js';

/** Shared artwork props for the framework adapters. */
export interface StickerImageProps extends Pick<StickerOptions, 'id' | 'finish' | 'cut' | 'border' | 'fillHoles'> {
  /** Transparent artwork, served from the same origin or with CORS. */
  src: string;
  /**
   * Width in CSS px, which also sets the texture resolution. Without it, the sticker takes the width
   * CSS gives it, or the image's own width, and its space is unknown until the image loads.
   */
  width?: number;
  /** With width, reserves the sticker's space before the image loads. */
  height?: number;
  alt?: string;
  /** Initial rotation, in degrees. */
  rotate?: number;
  crossOrigin?: 'anonymous' | 'use-credentials';
}

export interface StickerMountOptions extends Omit<StickerOptions, 'image' | 'width'> {
  /** Texture width in CSS pixels. Defaults to the image's rendered or intrinsic width. */
  width?: number;
}

/** Create an engine in the browser, or return null if the canvas cannot be initialized. */
export function createStickerEngine(options?: EngineOptions): StickerEngine | null {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return null;

  try {
    const engine = new StickerEngine(options);
    if (engine.ok) return engine;
    engine.destroy();
  } catch (error) {
    console.warn('[stickers] could not initialize the WebGL renderer', error);
  }
  return null;
}

// Building a sticker's outline holds the main thread for a few milliseconds, more on a phone, so a
// page of artwork that loads at once would freeze it for hundreds. Once a task has spent BUILD_BUDGET
// on builds, the rest wait for the next task, and the page paints and answers input in between.
// Each image stays visible until its sticker replaces it.
const BUILD_BUDGET = 8;
type Build = { image: HTMLImageElement; run: () => void };
const builds: Build[] = [];
let spent = 0;
let channel: MessageChannel | undefined;

function schedule(build: Build) {
  if (builds.length || spent >= BUILD_BUDGET) builds.push(build);
  else run(build);
  nextTask();
}

function run(build: Build) {
  const start = performance.now();
  build.run();
  spent += performance.now() - start;
}

// Artwork arrives in whatever order the network sends it. Build what is on screen first, then the
// rest in the order it arrived.
function next(): Build {
  const i = builds.findIndex(({ image }) => {
    const r = image.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  });
  return builds.splice(Math.max(0, i), 1)[0];
}

function nextTask() {
  if (channel) return;
  // A message comes back in a task of its own, without the 4ms a chain of timeouts waits.
  channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel!.port1.close();
    channel = undefined;
    spent = 0;
    while (builds.length && spent < BUILD_BUDGET) run(next());
    if (builds.length) nextTask();
  };
  channel.port2.postMessage(null);
}

/**
 * Register an ordinary image after it loads. It stays in the layout and accessibility tree,
 * but becomes transparent while the canvas draws it. Dispose before removing the artwork.
 */
export function mountSticker(
  engine: StickerEngine | null,
  image: HTMLImageElement,
  options: StickerMountOptions = {},
): () => void {
  if (!engine?.ok) return () => {};

  let sticker: Sticker | undefined;
  let queued: Build | undefined;
  const opacity = image.style.opacity;
  const cancel = () => {
    if (!queued) return;
    const i = builds.indexOf(queued);
    if (i >= 0) builds.splice(i, 1);
    queued = undefined;
  };
  const remove = () => {
    cancel();
    if (!sticker) return;
    engine.remove(sticker);
    sticker = undefined;
    if (image.style.opacity === '0') image.style.opacity = opacity;
  };

  const load = () => {
    if (queued || !engine.ok || !image.complete || !image.naturalWidth) return;
    queued = {
      image,
      run: () => {
        queued = undefined;
        build();
      },
    };
    schedule(queued);
  };

  const build = () => {
    if (!engine.ok || !image.complete || !image.naturalWidth) return;
    try {
      if (sticker) {
        sticker.setImage(image);
      } else {
        sticker = engine.add({
          ...options,
          image,
          width: options.width ?? (image.width || image.naturalWidth),
          anchor: options.anchor === undefined ? image : options.anchor,
        });
      }
      image.style.opacity = '0';
    } catch (error) {
      remove();
      // For example, a cross-origin image loaded without CORS.
      console.warn('[stickers] could not mount artwork', image.currentSrc || image.src, error);
    }
  };

  image.addEventListener('load', load);
  image.addEventListener('error', remove);
  load();

  return () => {
    image.removeEventListener('load', load);
    image.removeEventListener('error', remove);
    remove();
  };
}
