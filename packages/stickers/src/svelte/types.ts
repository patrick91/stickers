import type { Snippet } from 'svelte';
import type { EngineOptions, StickerImageProps } from '../index.js';

export interface StickerProviderProps extends EngineOptions {
  children?: Snippet;
}

export interface StickerProps extends StickerImageProps {
  class?: string;
  style?: string;
}
