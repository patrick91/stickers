<script lang="ts">
  import { onMount, setContext } from 'svelte';
  import { writable } from 'svelte/store';
  import { createStickerEngine } from '../index.js';
  import type { StickerEngine } from '../index.js';
  import { engineContext } from './context.js';
  import type { StickerProviderProps } from './types.js';

  let { children, ...options }: StickerProviderProps = $props();
  const engine = writable<StickerEngine | null>(null);
  setContext(engineContext, engine);

  onMount(() => {
    const created = createStickerEngine({ ...options });
    engine.set(created);
    return () => {
      engine.set(null);
      created?.destroy();
    };
  });
</script>

{@render children?.()}
