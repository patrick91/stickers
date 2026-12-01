import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { StickerProvider, Sticker, useStickers } from '@patrick91/stickers/react';
import { MATERIALS } from '../lib/catalog';
import { Laptop } from './Laptop';

const STICKERS = '/stickers';

function shadowForTheme() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shadow-strength')) || 0.55;
}

const INSTALL = 'npm install @patrick91/stickers';

function InstallCommand() {
  const command = useRef<HTMLElement>(null);
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(INSTALL);
      setCopied(true);
    } catch {
      // No clipboard access: select the command so the browser's copy works.
      if (command.current) window.getSelection()?.selectAllChildren(command.current);
    }
  }

  return (
    <div className="install">
      <code><span className="prompt" aria-hidden="true">$</span><span ref={command}>{INSTALL}</span></code>
      <button type="button" onClick={copy} aria-live="polite">{copied ? 'Copied' : 'Copy'}</button>
    </div>
  );
}

function Controls() {
  const engine = useStickers();
  const [exploded, setExploded] = useState(false);

  // shadows need to be heavier on the dark lid
  useEffect(() => {
    if (!engine) return;
    const apply = () => { engine.opts.shadow = shadowForTheme(); engine.invalidate(); };
    apply();
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', apply);
    const watch = new MutationObserver(apply);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { scheme.removeEventListener('change', apply); watch.disconnect(); };
  }, [engine]);

  return (
    <div className="controls">
      <button type="button" id="reset" disabled={!engine} onClick={() => engine?.reset()}>Put them all back</button>
      <button
        type="button"
        id="explode"
        disabled={!engine}
        aria-pressed={exploded}
        onClick={() => { engine?.setExploded(!exploded); setExploded(!exploded); }}
      >
        Exploded view
      </button>
    </div>
  );
}

export function Lab({ children }: { children: ReactNode }) {
  return (
    <StickerProvider persist="stickers-demo-1">
      <main className="page">
        <header className="hero">
          <div className="hero-title">
            <p className="eyebrow">@patrick91/stickers</p>
            <h1>Stickers you <span>can peel</span></h1>
          </div>
          <Laptop />
          <p className="lede">Peelable, draggable stickers for the web. Grab any sticker on the laptop below by an edge and pull, then stick it anywhere on the page.</p>
          <InstallCommand />
          <div className="hero-actions">
            <Controls />
            <div className="demo-links">
              <a className="example-link" href="/lab/">Open the sticker lab</a>
              <a className="example-link" href="#usage">Jump to the code examples</a>
            </div>
          </div>
          <p className="note">On touch screens, hold a sticker briefly before dragging. Your browser remembers where you leave it.</p>
          <noscript>The demo needs JavaScript and WebGL2. The artwork and examples are still available below.</noscript>
        </header>

        <section className="split">
          <div className="copy">
            <h2>They live in the page</h2>
            <p>Each sticker is an ordinary element in the layout. It scrolls with the text, wraps with it and scales with its box. One shared canvas draws every sticker on the page, so adding more costs almost nothing.</p>
            <p>Any image with a transparent background works. The white die-cut border, the bevel, the shadow and the hit area are all worked out from its alpha channel, which is why a logo like Strawberry's needs no preparation.</p>
          </div>
          <div className="pile" aria-label="Sample stickers">
            <Sticker id="strawberry" src={`${STICKERS}/strawberry.svg`} width={170} height={203} rotate={7} alt="Strawberry GraphQL logo" className="pile-a" />
            <Sticker id="hello" src={`${STICKERS}/hello.png`} width={200} height={133} rotate={-6} finish="matte" border={5} alt="Hello, my name is Patrick" className="pile-b" />
            <Sticker id="bolt" src={`${STICKERS}/bolt.png`} width={84} height={140} rotate={11} alt="Lightning bolt" className="pile-c" />
          </div>
        </section>

        <section>
          <h2>Fourteen materials</h2>
          <p className="aside">The Strawberry logo on every stock. Ink is not opaque, so the stock shows through it the way it does on a real sheet. Cut to the artwork with no border. Each is a value of <code>finish</code>.</p>
          <ul className="materials" role="list">
            {MATERIALS.map((m) => (
              <li key={m.finish}>
                <Sticker id={`mat-${m.finish}`} src={`${STICKERS}/strawberry.svg`} width={92} height={110} border={0} finish={m.finish} alt={`Strawberry GraphQL logo on ${m.name.toLowerCase()}`} />
                <span><b>{m.name}</b>{m.note}</span>
              </li>
            ))}
          </ul>
        </section>

        {children}

        <footer className="foot">
          <div className="foot-stickers">
            <Sticker id="seal" src={`${STICKERS}/seal.png`} width={132} height={132} rotate={-10} border={5} alt="Works on my machine, certified" />
            <Sticker id="floppy" src={`${STICKERS}/floppy.png`} width={104} height={109} rotate={6} alt="Floppy disk labelled ctrl + S" />
          </div>
          <div className="foot-credit">
            <p className="spec">A project by <a href="https://patrick.wtf">Patrick Arminio</a>.</p>
            <p className="logo-credit">Project logos via <a href="https://github.com/devicons/devicon/tree/v2.18.0">Devicon</a> and <a href="https://fastapi.tiangolo.com/">FastAPI</a>. Trademarks belong to their respective owners.</p>
          </div>
        </footer>
      </main>
    </StickerProvider>
  );
}
