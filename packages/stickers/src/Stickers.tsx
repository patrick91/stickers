'use client';

import { cloneElement, createContext, isValidElement, useContext, useEffect, useRef, useState } from 'react';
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

export type StickerProps = Omit<StickerImageProps, 'src'> & {
  className?: string;
  style?: CSSProperties;
} & (
  | { src: string; children?: never }
  /** In place of src, one inline svg element, or a component that renders one, as the artwork. */
  | { src?: never; children: ReactNode }
);

export function Sticker({ src, children, width, height, alt = '', rotate = 0, finish, cut, border, fillHoles, id, crossOrigin, className, style }: StickerProps) {
  const engine = useStickers();
  const anchor = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  // An inline svg child, found after each render in case a new one replaced it.
  const [svg, setSvg] = useState<SVGSVGElement | null>(null);
  const finishKey = typeof finish === 'string' ? finish : JSON.stringify(finish);
  const transform = rotate ? `rotate(${rotate}deg)` : undefined;
  const artStyle: CSSProperties = { display: 'block', width: '100%', height: 'auto', transform, pointerEvents: 'none' };

  useEffect(() => {
    setSvg(src === undefined ? anchor.current?.querySelector<SVGSVGElement>(':scope > svg') ?? null : null);
  });

  useEffect(() => {
    const artwork = image.current ?? svg;
    if (!artwork) return;
    return mountSticker(engine, artwork, { anchor: anchor.current, width, rotation: rotate, finish, cut, border, fillHoles, id });
    // `finish` is compared by value through finishKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, src, svg, crossOrigin, width, rotate, finishKey, cut, border, fillHoles, id]);

  let art: ReactNode;
  if (src !== undefined) {
    art = (
      <img
        ref={image}
        crossOrigin={crossOrigin}
        src={src}
        alt=""
        width={width}
        height={height}
        draggable={false}
        style={artStyle}
      />
    );
  } else {
    art = isValidElement<{ style?: CSSProperties }>(children)
      ? cloneElement(children, { style: { ...artStyle, ...children.props.style } })
      : children;
  }

  return (
    <span
      ref={anchor}
      className={className}
      data-sticker-id={id}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      style={{ display: 'inline-block', width, maxWidth: '100%', lineHeight: 0, userSelect: 'none', WebkitUserSelect: 'none', ...style }}
    >
      {art}
    </span>
  );
}
