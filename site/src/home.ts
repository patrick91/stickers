/// <reference types="vite/client" />
// The home page arrives rendered (see prerender.mjs) and runs no React. Its stickers are
// <peel-sticker> elements, brought to life by the Web Components adapter; this wires up the rest.
import './components/lab.css';
import { defineStickerElements } from '@patrick91/stickers/web-components';

async function start() {
  const root = document.getElementById('root')!;
  // The dev server sends an empty root: render the same markup the build would have.
  if (import.meta.env.DEV && !root.hasChildNodes()) {
    const [{ createElement }, { renderToStaticMarkup }, { Lab }] = await Promise.all([
      import('react'), import('react-dom/server'), import('./components/Lab'),
    ]);
    root.innerHTML = renderToStaticMarkup(createElement(Lab));
  }

  const install = document.querySelector<HTMLElement>('.install')!;
  const copy = install.querySelector('button')!;
  copy.addEventListener('click', async () => {
    const command = install.querySelector('code > span:last-child')!;
    try {
      await navigator.clipboard.writeText(command.textContent!);
      copy.textContent = 'Copied';
    } catch {
      // No clipboard access: select the command so the browser's copy works.
      window.getSelection()?.selectAllChildren(command);
    }
  });

  defineStickerElements();
  const engine = document.querySelector('peel-sticker-provider')?.engine;
  if (!engine) return;

  // shadows need to be heavier on the dark lid
  const shadow = () => {
    engine.opts.shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shadow-strength')) || 0.55;
    engine.invalidate();
  };
  shadow();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', shadow);
  new MutationObserver(shadow).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  const reset = document.querySelector<HTMLButtonElement>('#reset')!;
  const explode = document.querySelector<HTMLButtonElement>('#explode')!;
  reset.disabled = explode.disabled = false;
  reset.addEventListener('click', () => engine.reset());
  explode.addEventListener('click', () => {
    const on = explode.getAttribute('aria-pressed') !== 'true';
    engine.setExploded(on);
    explode.setAttribute('aria-pressed', String(on));
  });
}

start();
