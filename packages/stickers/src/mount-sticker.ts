import { StickerEngine } from './sticker-engine.js';
import type { EngineOptions, Sticker, StickerOptions } from './sticker-engine.js';

/** Shared artwork props for the framework adapters. */
export interface StickerImageProps extends Pick<StickerOptions, 'width' | 'id' | 'finish' | 'cut' | 'border' | 'fillHoles'> {
  /** Transparent artwork, served from the same origin or with CORS. */
  src: string;
  /** Reserve layout space before the image loads. */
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
  const opacity = image.style.opacity;
  const remove = () => {
    if (!sticker) return;
    engine.remove(sticker);
    sticker = undefined;
    if (image.style.opacity === '0') image.style.opacity = opacity;
  };

  const load = () => {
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
