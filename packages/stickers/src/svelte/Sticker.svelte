<script lang="ts">
  import { mountSticker } from '../index.js';
  import { useStickers } from './context.js';
  import type { StickerProps } from './types.js';

  let { src, width, height, alt = '', rotate = 0, finish, cut, border, fillHoles, id, crossOrigin, class: className, style }: StickerProps = $props();
  let image = $state<HTMLImageElement>();
  let anchor = $state<HTMLSpanElement>();
  const engine = useStickers();

  $effect(() => {
    if (!image) return;
    return mountSticker($engine, image, { anchor, width, rotation: rotate, finish, cut, border, fillHoles, id });
  });
</script>

<span bind:this={anchor} class={className} {style} style:--sticker-width={width ? `${width}px` : undefined}>
  <img bind:this={image} crossorigin={crossOrigin} {src} {alt} {width} {height} draggable="false" style:transform={`rotate(${rotate}deg)`} />
</span>

<style>
  span {
    display: inline-block;
    width: var(--sticker-width, auto);
    max-width: 100%;
    line-height: 0;
    user-select: none;
  }

  img {
    display: block;
    width: 100%;
    height: auto;
    pointer-events: none;
  }
</style>
