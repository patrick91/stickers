import { MATERIALS } from '../lib/catalog';
import { Laptop } from './Laptop';
import { PeelSticker } from './PeelSticker';
import { Usage } from './Usage';

const STICKERS = '/stickers';
const INSTALL = 'npm install @patrick91/stickers';

// Rendered at build time only, by prerender.mjs. home.ts runs the stickers and the buttons.
export function Lab() {
  return (
    <peel-sticker-provider persist="stickers-demo-1" style={{ display: 'contents' }}>
      <main className="page">
        <header className="hero">
          <div className="hero-title">
            <p className="eyebrow">@patrick91/stickers</p>
            <h1>Stickers you <span>can peel</span></h1>
          </div>
          <Laptop />
          <p className="lede">Peelable, draggable stickers for the web. Grab any sticker on the laptop below by an edge and pull, then stick it anywhere on the page.</p>
          <div className="install">
            <code><span className="prompt" aria-hidden="true">$</span><span>{INSTALL}</span></code>
            <button type="button" aria-live="polite">Copy</button>
          </div>
          <div className="hero-actions">
            <div className="controls">
              <button type="button" id="reset" disabled>Put them all back</button>
              <button type="button" id="explode" disabled aria-pressed="false">Exploded view</button>
            </div>
            <div className="demo-links">
              <a className="example-link" href="/lab/">Open the sticker lab</a>
              <a className="example-link" href="#usage">Jump to the code examples</a>
            </div>
          </div>
          <noscript>The demo needs JavaScript and WebGL2. The artwork and examples are still available below.</noscript>
        </header>

        <section className="split">
          <div className="copy">
            <h2>They live in the page</h2>
            <p>Each sticker is an ordinary element in the layout. It scrolls with the text, wraps with it and scales with its box. One shared canvas draws every sticker on the page, so adding more costs almost nothing.</p>
            <p>Any image with a transparent background works. The white die-cut border, the bevel, the shadow and the hit area are all worked out from its alpha channel, which is why a logo like Strawberry's needs no preparation.</p>
          </div>
          <div className="pile" aria-label="Sample stickers">
            <PeelSticker id="strawberry" src={`${STICKERS}/strawberry.svg`} width={170} height={203} rotate={7} border={0} alt="Strawberry GraphQL logo" className="pile-a" />
            <PeelSticker id="hello" src={`${STICKERS}/hello.webp`} width={200} height={133} rotate={-6} finish="matte" border={5} alt="Hello, my name is Patrick" className="pile-b" />
            <PeelSticker id="bolt" src={`${STICKERS}/bolt.webp`} width={84} height={140} rotate={11} alt="Lightning bolt" className="pile-c" />
          </div>
        </section>

        <section>
          <h2>Fourteen materials</h2>
          <p className="aside">The same ghost on every stock. Ink is not opaque, so the stock shows through it the way it does on a real sheet, and most of all through the white. Cut to the artwork with no border. Each is a value of <code>finish</code>.</p>
          <ul className="materials" role="list">
            {MATERIALS.map((m) => (
              <li key={m.finish}>
                <PeelSticker id={`mat-${m.finish}`} src={`${STICKERS}/ghost.svg`} width={100} height={100} border={0} finish={m.finish} alt={`Ghost on ${m.name.toLowerCase()}`} />
                <span><b>{m.name}</b>{m.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <Usage />

        <footer className="foot">
          <div className="foot-stickers">
            <PeelSticker id="seal" src={`${STICKERS}/seal.webp`} width={132} height={132} rotate={-10} border={5} alt="Works on my machine, certified" />
            <PeelSticker id="floppy" src={`${STICKERS}/floppy.webp`} width={104} height={109} rotate={6} alt="Floppy disk labelled ctrl + S" />
          </div>
          <div className="foot-credit">
            <p className="spec">A project by <a href="https://patrick.wtf">Patrick Arminio</a>.</p>
            <p className="logo-credit">Project logos via <a href="https://github.com/devicons/devicon/tree/v2.18.0">Devicon</a> and <a href="https://fastapi.tiangolo.com/">FastAPI</a>. Ghost from Microsoft's <a href="https://github.com/microsoft/fluentui-emoji">Fluent Emoji</a>. Trademarks belong to their respective owners.</p>
          </div>
        </footer>
      </main>
    </peel-sticker-provider>
  );
}
