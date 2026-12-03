import { Sticker, StickerProvider } from '@patrick91/stickers/react';
import { CREDITS } from '../lib/credits';

// The credits page: the stickers on the home page and the docs whose artwork comes from elsewhere,
// peelable, with where each came from.
export function Credits() {
  return (
    <StickerProvider>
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
      </main>
    </StickerProvider>
  );
}
