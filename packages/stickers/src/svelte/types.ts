import type { Snippet } from 'svelte';
import type { EngineOptions, StickerImageProps } from '../index.js';

export interface StickerProviderProps extends EngineOptions {
  children?: Snippet;
}

export type StickerProps = Omit<StickerImageProps, 'src'> & {
  class?: string;
  style?: string;
} & (
  | { src: string; children?: never }
  /** In place of src, an inline svg element as the artwork. */
  | { src?: never; children: Snippet }
);
