<script lang="ts">
  import { mountSticker } from '../index.js';
  import { useStickers } from './context.js';
  import type { StickerProps } from './types.js';

  let { src, children, width, height, alt = '', rotate = 0, finish, cut, border, fillHoles, id, crossOrigin, class: className, style }: StickerProps = $props();
  let image = $state<HTMLImageElement>();
  let anchor = $state<HTMLSpanElement>();
  const engine = useStickers();

  $effect(() => {
    // Without src, the artwork is the inline svg that children renders.
    children;
    const artwork = image ?? anchor?.querySelector<SVGSVGElement>(':scope > svg');
    if (!artwork) return;
    return mountSticker($engine, artwork, { anchor, width, rotation: rotate, finish, cut, border, fillHoles, id });
  });
</script>

{#if src !== undefined}
  <span bind:this={anchor} class={className} {style} data-sticker-id={id} style:--sticker-width={width ? `${width}px` : undefined}>
    <img bind:this={image} crossorigin={crossOrigin} {src} {alt} {width} {height} draggable="false" style:transform={`rotate(${rotate}deg)`} />
  </span>
{:else}
  <!-- The span names the svg, as the img's alt would. -->
  <span bind:this={anchor} class={className} {style} data-sticker-id={id} style:--sticker-width={width ? `${width}px` : undefined}
    style:--sticker-rotation={`${rotate}deg`} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
    {@render children?.()}
  </span>
{/if}

<style>
  span {
    display: inline-block;
    width: var(--sticker-width, auto);
    max-width: 100%;
    line-height: 0;
    user-select: none;
  }

  img, span > :global(svg) {
    display: block;
    width: 100%;
    height: auto;
    pointer-events: none;
  }

  span > :global(svg) {
    transform: rotate(var(--sticker-rotation));
  }
</style>
