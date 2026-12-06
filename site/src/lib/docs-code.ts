import type { Language } from './highlight.ts';
import type { Format } from './sticker-code.ts';

// The short snippets beside each demo on the docs page, written for the framework the reader picked.

export type Value = string | number | boolean | readonly number[] | Record<string, unknown>;
export type Props = [name: string, value: Value][];

export const FRAMEWORKS: { id: Format; label: string; logo: string }[] = [
  { id: 'react', label: 'React', logo: '/stickers/projects/react-original.svg' },
  { id: 'svelte', label: 'Svelte', logo: '/stickers/projects/svelte-original.svg' },
  { id: 'elements', label: 'Web Components', logo: '/stickers/web-components.svg' },
  { id: 'js', label: 'JavaScript', logo: '/stickers/projects/javascript-original.svg' },
];

/** The value as JavaScript source. */
export function literal(value: Value): string {
  if (typeof value === 'string') return `'${value}'`;
  if (Array.isArray(value)) return `[${value.join(', ')}]`;
  if (typeof value === 'object') return `{ ${Object.entries(value).map(([k, v]) => `${k}: ${literal(v as Value)}`).join(', ')} }`;
  return String(value);
}

const object = (props: Props) => props.length ? `{ ${props.map(([name, value]) => `${name}: ${literal(value)}`).join(', ')} }` : '';
const jsx = (props: Props) => props.map(([name, value]) => typeof value === 'string' ? `${name}="${value}"` : `${name}={${literal(value)}}`);

/** One sticker with these props, as the reader's framework writes it. The first two props are src and width. */
export function stickerSnippet(format: Format, props: Props) {
  if (format === 'react' || format === 'svelte') {
    const line = `<Sticker ${jsx(props).join(' ')} />`;
    // Long tags, such as a custom finish's, put one prop on each line rather than scroll sideways.
    return line.length <= 90 ? line : `<Sticker\n${jsx(props).map(prop => `  ${prop}\n`).join('')}/>`;
  }
  const [[, src], [, width]] = props;
  const rest = props.slice(2);
  if (format === 'elements') {
    const attributes = rest.flatMap(([name, value]) => {
      if (name === 'fillHoles') return value ? ['fill-holes'] : [];
      if (typeof value === 'object') return [];
      return [`${name === 'id' ? 'sticker-id' : name}="${value}"`];
    });
    const unsupported = rest.find(([, value]) => typeof value === 'object' && !Array.isArray(value));
    const note = unsupported ? `<!-- Web Components take named finishes only. -->\n` : '';
    return `${note}<peel-sticker${attributes.map(a => ' ' + a).join('')}>
  <img src="${src}" width="${width}" alt="">
</peel-sticker>`;
  }
  const options = rest.map(([name, value]) => [name === 'rotate' ? 'rotation' : name, value] as [string, Value]);
  const all: Props = [['width', width], ...options];
  const line = `mountSticker(engine, document.querySelector('img'), ${object(all)});`;
  return line.length <= 90 ? line : `mountSticker(engine, document.querySelector('img'), {\n${all.map(([name, value]) => `  ${name}: ${literal(value)},\n`).join('')}});`;
}

/** The engine created with these options. */
export function engineSnippet(format: Format, props: Props) {
  if (format === 'react' || format === 'svelte') {
    const children = format === 'react' ? '{/* your stickers */}' : '<!-- your stickers -->';
    return `<StickerProvider ${jsx(props).join(' ')}>\n  ${children}\n</StickerProvider>`;
  }
  if (format === 'elements') {
    const persist = props.find(([name]) => name === 'persist');
    const rest = props.filter(([name]) => name !== 'persist');
    const provider = `<peel-sticker-provider${persist ? ` persist="${persist[1]}"` : ''}>
  <!-- your stickers -->
</peel-sticker-provider>`;
    if (!rest.length) return provider;
    return `${provider}

<script type="module">
  import { defineStickerElements } from '@patrick91/stickers/web-components';

  // Set before the elements are defined: the provider reads them once.
  document.querySelector('peel-sticker-provider').options = ${object(rest)};
  defineStickerElements();
</script>`;
  }
  return `const engine = createStickerEngine(${object(props)});`;
}

/** Where the engine comes from in the reader's framework, for calling its methods. */
export function engineAccess(format: Format, method: 'reset' | 'setExploded' | 'setMirrorSource', arg = '') {
  if (format === 'react') {
    const hook = `import { useStickers } from '@patrick91/stickers/react';`;
    if (method === 'reset') return `${hook}

// Render inside StickerProvider.
export function ResetButton() {
  const engine = useStickers();
  return <button type="button" onClick={() => engine?.reset()}>Reset stickers</button>;
}`;
    if (method === 'setExploded') return `import { useEffect } from 'react';
${hook}

// Inside StickerProvider: <ExplodedView exploded={${arg}} />
export function ExplodedView({ exploded }: { exploded: boolean }) {
  const engine = useStickers();
  useEffect(() => {
    engine?.setExploded(exploded);
    return () => engine?.setExploded(false);
  }, [engine, exploded]);
  return null;
}`;
    return `import { useEffect } from 'react';
${hook}

// Inside StickerProvider: <MirrorReflection source={${arg}} />
export function MirrorReflection({ source }: { source: HTMLCanvasElement | null }) {
  const engine = useStickers();
  useEffect(() => {
    engine?.setMirrorSource(source);
    return () => { engine?.setMirrorSource(null); };
  }, [engine, source]);
  return null;
}`;
  }
  const call = `engine?.${method}(${arg})`;
  if (format === 'svelte') return `<script>
  import { useStickers } from '@patrick91/stickers/svelte';
  const engine = useStickers();
</script>

<!-- ${'$'}engine is null until the provider has mounted. -->
<button onclick={() => $${call}}>…</button>`;
  if (format === 'elements') return `const engine = document.querySelector('peel-sticker-provider').engine;\n\n${call};`;
  return `${call};`;
}

/** The whole first example: install, provider, one sticker. */
export function setupSnippet(format: Format) {
  if (format === 'react') return `import { Sticker, StickerProvider } from '@patrick91/stickers/react';

export function Page() {
  return (
    <StickerProvider persist="page-stickers">
      <Sticker id="planet" src="/art/planet.png" width={150} height={120}
        alt="Ringed planet" rotate={-6} finish="holo" />
    </StickerProvider>
  );
}`;
  if (format === 'svelte') return `<script>
  import { Sticker, StickerProvider } from '@patrick91/stickers/svelte';
</script>

<StickerProvider persist="page-stickers">
  <Sticker id="planet" src="/art/planet.png" width={150} height={120}
    alt="Ringed planet" rotate={-6} finish="holo" />
</StickerProvider>`;
  if (format === 'elements') return `<script type="module">
  import { defineStickerElements } from '@patrick91/stickers/web-components';
  defineStickerElements();
</script>

<peel-sticker-provider persist="page-stickers">
  <peel-sticker sticker-id="planet" rotate="-6" finish="holo">
    <img src="/art/planet.png" width="150" height="120" alt="Ringed planet">
  </peel-sticker>
</peel-sticker-provider>`;
  return `<img id="planet" src="/art/planet.png" width="150" height="120" alt="Ringed planet">

<script type="module">
  import { createStickerEngine, mountSticker } from '@patrick91/stickers';

  const engine = createStickerEngine({ persist: 'page-stickers' });
  const dispose = mountSticker(engine, document.querySelector('#planet'), {
    id: 'planet',
    finish: 'holo',
  });

  // On unmount in a single-page app:
  // dispose();
  // engine?.destroy();
</script>`;
}

/** The grammar a snippet is highlighted with. */
export function language(format: Format, code: string): Language {
  return format === 'react' || !code.trimStart().startsWith('<') ? 'tsx' : 'markup';
}
