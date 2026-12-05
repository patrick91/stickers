import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
import { compile } from 'svelte/compiler';
import { DEFAULT_SETTINGS, stickerProps } from '../site/src/lib/playground.ts';
import { FORMATS, stickerCode } from '../site/src/lib/sticker-code.ts';
import { engineAccess } from '../site/src/lib/docs-code.ts';
import { highlightCode } from '../site/src/lib/highlight.ts';

const settings = {
  ...DEFAULT_SETTINGS,
  artwork: 'planet',
  finish: 'mirror',
  width: 224,
  rotate: -12,
  border: 0,
  hoverPeel: false,
  shadow: 0,
  residue: 0.25,
  gyroscope: true,
};

test('preview and generated props share the artwork dimensions and effective cut', () => {
  const props = stickerProps(settings);
  assert.equal(props.src, '/stickers/planet.webp');
  assert.equal(props.height, 160);
  assert.equal(props.fillHoles, true);
  assert.equal(stickerProps({ ...settings, cut: 'rounded' }).fillHoles, false);
});

test('React and Svelte export valid component code with the tuned provider and sticker props', () => {
  const props = stickerProps(settings);
  const react = stickerCode('react', props, settings);
  const jsx = ts.transpileModule(react, {
    fileName: 'Example.tsx',
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX },
    reportDiagnostics: true,
  });
  assert.deepEqual(jsx.diagnostics, []);
  const svelte = stickerCode('svelte', props, settings);
  assert.doesNotThrow(() => compile(svelte, { filename: 'Example.svelte' }));
  for (const code of [react, svelte]) {
    assert.match(code, /shadow=\{0\} residue=\{0\.25\} hoverPeel=\{false\} gyroscope=\{true\}/);
    assert.match(code, /rotate=\{-12\}[\s\S]*finish="mirror"[\s\S]*border=\{0\}[\s\S]*fillHoles=\{true\}/);
  }
});

test('HTML exports spell adapter options correctly and omit inactive boolean attributes', () => {
  const props = stickerProps(settings);
  const elements = stickerCode('elements', props, settings);
  assert.match(elements, /border="0" rotate="-12" fill-holes/);
  assert.match(elements, /\.options = \{ shadow: 0, residue: 0\.25, hoverPeel: false, gyroscope: true \};\s+defineStickerElements\(\)/);
  assert.doesNotMatch(stickerCode('elements', { ...props, fillHoles: false }, settings), /fill-holes/);
  const js = stickerCode('js', props, settings);
  assert.match(js, /createStickerEngine\(\{ shadow: 0, residue: 0\.25, hoverPeel: false, gyroscope: true \}/);
  assert.match(js, /rotation: -12,[\s\S]*border: 0,[\s\S]*fillHoles: true/);
});

test('JavaScript docs methods remain safe when the renderer is unavailable', () => {
  for (const call of ['engine.reset();', 'engine.setExploded(true);', 'engine.setMirrorSource(null);']) {
    const run = new Function('engine', engineAccess('js', call));
    assert.doesNotThrow(() => run(null));
  }

  const engine = { exploded: false, setExploded(on) { this.exploded = on; } };
  new Function('engine', engineAccess('js', 'engine.setExploded(true);'))(engine);
  assert.equal(engine.exploded, true);
});

test('highlighting preserves the exact source and colors imports in each format', () => {
  function plainText(node) {
    return node.type === 'text' ? node.value : node.children.map(plainText).join('');
  }

  function hasImportKeyword(node) {
    if (node.type === 'text') return false;
    return (node.properties?.className?.includes('keyword') && plainText(node) === 'import')
      || node.children.some(hasImportKeyword);
  }

  for (const { id } of FORMATS) {
    const code = stickerCode(id, stickerProps(settings), settings);
    const tree = highlightCode(code, id);
    assert.equal(plainText(tree), code, id);
    assert.ok(hasImportKeyword(tree), `${id} colors the import keyword`);
  }
});
