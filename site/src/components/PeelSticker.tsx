import type { CSSProperties, ReactNode } from 'react';
import type { StickerImageProps } from '@patrick91/stickers';

// The home page is rendered once, at build time, and runs no React in the browser: each sticker is
// a <peel-sticker> element that the Web Components adapter brings to life (see home.ts). This writes
// the markup the React <Sticker> writes, with the img in a picture when there is an AVIF, so the
// artwork lays out and reads the same before that.

type ElementProps = {
  class?: string;
  style?: CSSProperties;
  role?: string;
  'aria-label'?: string;
  'aria-hidden'?: boolean;
  children?: ReactNode;
};

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'peel-sticker-provider': ElementProps & { persist?: string };
      'peel-sticker': ElementProps & { 'sticker-id'?: string; finish?: string; cut?: string; border?: number; rotate?: number; 'fill-holes'?: '' };
    }
  }
}

export interface PeelStickerProps extends Omit<StickerImageProps, 'finish' | 'crossOrigin'> {
  finish?: Extract<StickerImageProps['finish'], string>;
  className?: string;
  style?: CSSProperties;
}

export function PeelSticker({ src, width, height, alt = '', rotate = 0, finish, cut, border, fillHoles, id, className, style }: PeelStickerProps) {
  const image = (
    <img
      src={src}
      alt=""
      width={width}
      height={height}
      draggable={false}
      style={{ display: 'block', width: '100%', height: 'auto', transform: rotate ? `rotate(${rotate}deg)` : undefined, pointerEvents: 'none' }}
    />
  );
  // Each WebP sticker has an AVIF beside it, a third the size (see the README). Browsers that can't
  // decode AVIF, such as Safari before macOS 13 and iOS 16, take the WebP.
  const avif = src.endsWith('.webp') ? src.slice(0, -5) + '.avif' : undefined;
  return (
    <peel-sticker
      class={className}
      sticker-id={id}
      finish={finish}
      cut={cut}
      border={border}
      rotate={rotate || undefined}
      fill-holes={fillHoles ? '' : undefined}
      role={alt ? 'img' : undefined}
      aria-label={alt || undefined}
      aria-hidden={alt ? undefined : true}
      style={{ display: 'inline-block', width, maxWidth: '100%', lineHeight: 0, userSelect: 'none', WebkitUserSelect: 'none', ...style }}
    >
      {avif ? <picture style={{ display: 'block' }}><source srcSet={avif} type="image/avif" />{image}</picture> : image}
    </peel-sticker>
  );
}
