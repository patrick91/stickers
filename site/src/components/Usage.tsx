const EXAMPLES = [
  {
    name: 'React',
    code: `import { StickerProvider, Sticker } from '@patrick91/stickers/react';

export function Page() {
  return (
    <StickerProvider persist="my-stickers">
      <Sticker
        id="planet"
        src="/stickers/planet.png"
        width={150}
        alt="Ringed planet"
        finish="holo"
      />
    </StickerProvider>
  );
}`,
  },
  {
    name: 'Svelte',
    code: `<script>
  import { StickerProvider, Sticker } from '@patrick91/stickers/svelte';
</script>

<StickerProvider persist="my-stickers">
  <Sticker
    id="planet"
    src="/stickers/planet.png"
    width={150}
    alt="Ringed planet"
    finish="holo"
  />
</StickerProvider>`,
  },
  {
    name: 'Web Components',
    code: `<script type="module">
  import { defineStickerElements } from '@patrick91/stickers/web-components';
  defineStickerElements();
</script>

<peel-sticker-provider persist="my-stickers">
  <peel-sticker sticker-id="planet" finish="holo">
    <img src="/stickers/planet.png" width="150" alt="Ringed planet">
  </peel-sticker>
</peel-sticker-provider>`,
  },
  {
    name: 'Plain JavaScript',
    code: `<img id="planet" src="/stickers/planet.png" width="150" alt="Ringed planet">

<script type="module">
  import { createStickerEngine, mountSticker } from '@patrick91/stickers';

  const engine = createStickerEngine({ persist: 'my-stickers' });
  const dispose = mountSticker(engine, document.querySelector('#planet'), {
    id: 'planet',
    finish: 'holo',
  });

  // On unmount in a single-page app:
  // dispose();
  // engine?.destroy();
</script>`,
  },
];

export function Usage() {
  return (
    <section id="usage">
      <h2>Use stickers in your project</h2>
      <p className="aside">All four examples use the same engine. Use a bundler or import map to resolve the package imports. The package isn’t published yet.</p>
      <div className="examples">
        {EXAMPLES.map(({ name, code }, index) => (
          <details key={name} open={index === 0}>
            <summary>{name}</summary>
            <pre className="code" tabIndex={0}><code>{code}</code></pre>
          </details>
        ))}
      </div>
    </section>
  );
}
