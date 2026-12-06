import { useEffect } from 'react';
import { Sticker, StickerProvider, useStickers } from '@patrick91/stickers/react';
import { CREDITS } from '../lib/credits';

// Heavier shadows in the dark theme, as on the home page: --shadow-strength in lab.css.
function ThemeShadow() {
  const engine = useStickers();
  useEffect(() => {
    if (!engine) return;
    const root = document.documentElement;
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      engine.opts.shadow = parseFloat(getComputedStyle(root).getPropertyValue('--shadow-strength')) || 0.55;
      engine.invalidate();
    };
    apply();
    scheme.addEventListener('change', apply);
    const observer = new MutationObserver(apply);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { scheme.removeEventListener('change', apply); observer.disconnect(); };
  }, [engine]);
  return null;
}

// The credits page: the stickers on the home page and the docs whose artwork comes from elsewhere,
// peelable, with where each came from.
export function Credits() {
  return (
    <StickerProvider>
      <ThemeShadow />
      <main className="page credits">
        <header className="docs-header">
          <nav className="docs-nav"><a href="/">Stickers</a><a href="/docs/">Docs</a><a href="/lab/">Sticker lab</a></nav>
          <h1>Sticker credits</h1>
          <p className="docs-lede">The stickers on the home page and in the docs that aren't drawn for this site, and where their artwork came from. They peel here too. The logos are trademarks of their owners and are shown to identify their projects.</p>
        </header>
        <ul className="credits-list" role="list">
          {CREDITS.map((c) => (
            <li key={c.src}>
              <div className="credits-art"><Sticker src={c.src} width={110} alt="" /></div>
              <span><b>{c.name}</b><small><a href={c.href}>{c.source}</a></small></span>
            </li>
          ))}
        </ul>
        <p className="docs-lede">The hands that put the stickers on the laptop are the Palm Down Hand from <a href="https://github.com/microsoft/fluentui-emoji/tree/main/assets/Palm%20down%20hand">Microsoft's Fluent Emoji</a>, 3D style, MIT.</p>
      </main>
    </StickerProvider>
  );
}
