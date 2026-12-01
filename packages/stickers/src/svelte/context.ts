import { getContext } from 'svelte';
import { readable } from 'svelte/store';
import type { Readable } from 'svelte/store';
import type { StickerEngine } from '../index.js';

export const engineContext = Symbol('stickers');
const noEngine = readable<StickerEngine | null>(null);

/** A readable store containing the nearest provider's engine, or null before mount. */
export function useStickers(): Readable<StickerEngine | null> {
  return getContext<Readable<StickerEngine | null> | undefined>(engineContext) ?? noEngine;
}
