'use client';

/*
 * Peelable stickers for React.
 *
 *   import { StickerProvider, Sticker } from '@patrick91/stickers';
 *
 *   // once, near the root (app/layout.tsx, App.tsx, ...)
 *   <StickerProvider persist="stickers">{children}</StickerProvider>
 *
 *   // anywhere below it, as many as you like
 *   <Sticker src="/stickers/patrick-wtf.png" width={360} rotate={-4} alt="patrick.wtf" />
 *
 * A <Sticker> is an ordinary inline-block in your layout: position it with CSS like any image.
 * Until the engine takes over (and whenever WebGL2 is missing) it shows the plain image.
 */

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { StickerEngine } from './sticker-engine.js';
import type { EngineOptions, StickerCut, StickerFinish, Sticker as EngineSticker } from './sticker-engine.js';

const EngineContext = createContext<StickerEngine | null>(null);

export interface StickerProviderProps extends EngineOptions {
  children: ReactNode;
}

/** Owns the one canvas all stickers are drawn on. Options are read once, on mount. */
export function StickerProvider({ children, ...options }: StickerProviderProps) {
  const [engine, setEngine] = useState<StickerEngine | null>(null);
  const initial = useRef(options);

  useEffect(() => {
    const created = new StickerEngine(initial.current);
    if (!created.ok) {
      created.destroy();
      return;
    }
    setEngine(created);
    return () => {
      setEngine(null);
      created.destroy();
    };
  }, []);

  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}

/** The engine, or null before mount and when WebGL2 is unavailable. Use it for reset() and setExploded(). */
export function useStickers(): StickerEngine | null {
  return useContext(EngineContext);
}

export interface StickerProps {
  /** Image with a transparent background. Same-origin, or served with CORS headers plus `crossOrigin`. */
  src: string;
  /** Width of the artwork in px. Override the box width with `style` or `className` to make it fluid. */
  width: number;
  /** Optional, reserves the right space before the image loads. */
  height?: number;
  alt?: string;
  /** Degrees. */
  rotate?: number;
  /** Material: 'gloss', 'matte', 'holo', 'transparent', 'glitter', 'mirror', 'pixie', 'brushed', 'prismatic', 'reflective', 'kraft', 'glow', 'low-tack', 'hi-tack'. */
  finish?: StickerFinish;
  /** 'contour' (default) follows the artwork's outline; 'circle', 'rect' and 'rounded' fill its box. */
  cut?: StickerCut;
  /** Width of the white die-cut border in px. Default 7. */
  border?: number;
  /** Stable id, so `persist` can remember where a visitor left this sticker. */
  id?: string;
  crossOrigin?: 'anonymous' | 'use-credentials';
  className?: string;
  style?: CSSProperties;
}

export function Sticker({ src, width, height, alt = '', rotate = 0, finish = 'gloss', cut = 'contour', border = 7, id, crossOrigin, className, style }: StickerProps) {
  const engine = useContext(EngineContext);
  const anchor = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const [live, setLive] = useState(false);
  const finishKey = typeof finish === 'string' ? finish : JSON.stringify(finish);

  useEffect(() => {
    const img = image.current;
    if (!engine || !img) return;
    let sticker: EngineSticker | null = null;
    const start = () => {
      if (sticker || !img.naturalWidth) return;
      try {
        sticker = engine.add({ image: img, anchor: anchor.current, width, rotation: rotate, finish, cut, border, id });
        setLive(true);
      } catch (error) {
        // most often a cross-origin image without CORS headers; the plain <img> stays visible
        console.warn(`[stickers] could not turn ${src} into a sticker`, error);
      }
    };
    if (img.complete) start();
    img.addEventListener('load', start);
    return () => {
      img.removeEventListener('load', start);
      if (sticker) engine.remove(sticker);
      setLive(false);
    };
    // `finish` is compared by value through finishKey
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, src, width, rotate, finishKey, cut, border, id]);

  return (
    <span
      ref={anchor}
      className={className}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      style={{ display: 'inline-block', width, maxWidth: '100%', lineHeight: 0, userSelect: 'none', WebkitUserSelect: 'none', ...style }}
    >
      <img
        ref={image}
        src={src}
        alt=""
        width={width}
        height={height}
        crossOrigin={crossOrigin}
        draggable={false}
        style={{
          display: 'block',
          width: '100%',
          height: 'auto',
          transform: rotate ? `rotate(${rotate}deg)` : undefined,
          visibility: live ? 'hidden' : 'visible',
          pointerEvents: 'none',
        }}
      />
    </span>
  );
}
