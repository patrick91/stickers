import { DEFAULT_PEEL, peelOptions } from './playground.ts';
import type { PeelOptions, PreviewProps } from './playground.ts';

export const FORMATS = [
  { id: 'react', label: 'React', file: 'Example.tsx' },
  { id: 'svelte', label: 'Svelte', file: 'Example.svelte' },
  { id: 'elements', label: 'Web Components', file: 'index.html' },
  { id: 'js', label: 'JavaScript', file: 'index.html' },
] as const;

export type Format = (typeof FORMATS)[number]['id'];

function attribute(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function attr(name: string, value: string | number) {
  return `${name}="${attribute(String(value))}"`;
}

export function stickerCode(format: Format, props: PreviewProps, settings: PeelOptions) {
  const entries = Object.entries(peelOptions(settings)) as [keyof PeelOptions, number | boolean][];
  const engine = entries.filter(([name, value]) => value !== DEFAULT_PEEL[name]);
  const options = engine.length ? `{ ${engine.map(([name, value]) => `${name}: ${value}`).join(', ')} }` : '';
  const providerProps = engine.map(([name, value]) => ` ${name}={${value}}`).join('');
  const { src, alt, width, height, id, rotate, finish, cut, border, fillHoles } = props;

  if (format === 'react' || format === 'svelte') {
    const tag = [
      `<StickerProvider${providerProps}>`,
      '  <Sticker',
      ...Object.entries({ id, src, alt, width, height, rotate, finish, cut, border, fillHoles }).map(([name, value]) => (
        `    ${typeof value === 'string' ? attr(name, value) : `${name}={${value}}`}`
      )),
      '  />',
      '</StickerProvider>',
    ];
    if (format === 'svelte') {
      return `<script>
  import { Sticker, StickerProvider } from '@patrick91/stickers/svelte';
</script>

${tag.join('\n')}`;
    }
    return `import { Sticker, StickerProvider } from '@patrick91/stickers/react';

export default function Example() {
  return (
${tag.map(line => '    ' + line).join('\n')}
  );
}`;
  }

  const img = `<img ${attr('src', src)} ${attr('alt', alt)} width="${width}" height="${height}" draggable="false">`;
  if (format === 'elements') {
    const providerId = options ? ' id="sticker-sheet"' : '';
    const configure = options ? `\n  document.querySelector('#sticker-sheet').options = ${options};` : '';
    return `<peel-sticker-provider${providerId}>
  <peel-sticker ${attr('sticker-id', id)}
    finish="${finish}" cut="${cut}" border="${border}" rotate="${rotate}"${fillHoles ? ' fill-holes' : ''}>
    ${img}
  </peel-sticker>
</peel-sticker-provider>

<script type="module">
  import { defineStickerElements } from '@patrick91/stickers/web-components';${configure}
  defineStickerElements();
</script>`;
  }

  return `<span id="sticker-anchor" style="display:inline-block; width:${width}px; max-width:100%; line-height:0">
  ${img.slice(0, -1)} style="display:block; width:100%; height:auto; transform:rotate(${rotate}deg)">
</span>

<script type="module">
  import { createStickerEngine, mountSticker } from '@patrick91/stickers';

  const engine = createStickerEngine(${options});
  const anchor = document.querySelector('#sticker-anchor');
  mountSticker(engine, anchor.querySelector('img'), {
    anchor,
    id: ${JSON.stringify(id)},
    width: ${width},
    rotation: ${rotate},
    finish: ${JSON.stringify(finish)},
    cut: ${JSON.stringify(cut)},
    border: ${border},
    fillHoles: ${fillHoles},
  });
</script>`;
}
