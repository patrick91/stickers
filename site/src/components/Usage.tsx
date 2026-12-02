import { CodeBlock } from './CodeBlock';
import { PeelSticker } from './PeelSticker';
import type { Format } from '../lib/sticker-code';

const P = '/stickers/projects';

const EXAMPLES: { format: Format; name: string; logo: string; rotate: number; code: string }[] = [
  {
    format: 'react',
    name: 'React',
    logo: `${P}/react-original.svg`,
    rotate: -5,
    code: `import { StickerProvider, Sticker } from '@patrick91/stickers/react';

export function Page() {
  return (
    <StickerProvider persist="my-stickers">
      <PeelSticker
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
    format: 'svelte',
    name: 'Svelte',
    logo: `${P}/svelte-original.svg`,
    rotate: -2,
    code: `<script>
  import { StickerProvider, Sticker } from '@patrick91/stickers/svelte';
</script>

<StickerProvider persist="my-stickers">
  <PeelSticker
    id="planet"
    src="/stickers/planet.png"
    width={150}
    alt="Ringed planet"
    finish="holo"
  />
</StickerProvider>`,
  },
  {
    format: 'elements',
    name: 'Web Components',
    logo: '/stickers/web-components.svg',
    rotate: -4,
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
    format: 'js',
    name: 'Plain JavaScript',
    logo: `${P}/javascript-original.svg`,
    rotate: 3,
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
      <p className="aside">All four examples use the same engine. Use a bundler or import map to resolve the package imports.</p>
      <ul className="examples" role="list">
        {EXAMPLES.map(({ format, name, logo, rotate, code }) => (
          <li key={format}>
            <h3>
              <PeelSticker id={`usage-${format}`} src={logo} width={64} height={64} rotate={rotate} fillHoles />
              {name}
            </h3>
            <CodeBlock format={format} code={code} label={`${name} example`} />
          </li>
        ))}
      </ul>
    </section>
  );
}
