'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { createStickerEngine, mountSticker } from './index.js';
import type { EngineOptions, StickerEngine, StickerImageProps } from './index.js';

const EngineContext = createContext<StickerEngine | null>(null);

export interface StickerProviderProps extends EngineOptions {
  children: ReactNode;
}

/** Owns the one canvas all stickers are drawn on. Options are read once, on mount. */
export function StickerProvider({ children, ...options }: StickerProviderProps) {
  const [engine, setEngine] = useState<StickerEngine | null>(null);
  const initial = useRef(options);

  useEffect(() => {
    const created = createStickerEngine(initial.current);
    setEngine(created);
    return () => created?.destroy();
  }, []);

  return <EngineContext.Provider value={engine}>{children}</EngineContext.Provider>;
}

/** The engine, or null before mount and when WebGL2 is unavailable. */
export function useStickers(): StickerEngine | null {
  return useContext(EngineContext);
}

export interface StickerProps extends StickerImageProps {
  className?: string;
  style?: CSSProperties;
}

export function Sticker({ src, width, height, alt = '', rotate = 0, finish, cut, border, fillHoles, id, crossOrigin, className, style }: StickerProps) {
  const engine = useStickers();
  const anchor = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const finishKey = typeof finish === 'string' ? finish : JSON.stringify(finish);

  useEffect(() => {
    if (!image.current) return;
    return mountSticker(engine, image.current, { anchor: anchor.current, width, rotation: rotate, finish, cut, border, fillHoles, id });
    // `finish` is compared by value through finishKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, src, crossOrigin, width, rotate, finishKey, cut, border, fillHoles, id]);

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
        crossOrigin={crossOrigin}
        src={src}
        alt=""
        width={width}
        height={height}
        draggable={false}
        style={{
          display: 'block',
          width: '100%',
          height: 'auto',
          transform: rotate ? `rotate(${rotate}deg)` : undefined,
          pointerEvents: 'none',
        }}
      />
    </span>
  );
}
