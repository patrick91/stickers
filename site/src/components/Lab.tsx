import { useEffect, useState } from 'react';
import { StickerProvider, Sticker, useStickers } from '@patrick91/stickers';
import type { StickerFinishName } from '@patrick91/stickers';
import { ProjectSheets } from './ProjectSheets';

const STICKERS = '/stickers';

const USAGE = `import { StickerProvider, Sticker } from '@patrick91/stickers';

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
}`;

const MATERIALS: { finish: StickerFinishName; name: string; note: string }[] = [
  { finish: 'gloss', name: 'Vinyl', note: 'white, gloss laminate' },
  { finish: 'holo', name: 'Holographic', note: 'colour that drifts as you move' },
  { finish: 'transparent', name: 'Transparent', note: 'clear film, the page shows through' },
  { finish: 'glitter', name: 'Glitter', note: 'coloured specks that wink' },
  { finish: 'mirror', name: 'Mirror', note: 'chrome that bends the room' },
  { finish: 'pixie', name: 'Pixie dust', note: 'fine shimmer over pastel bands' },
  { finish: 'brushed', name: 'Brushed aluminium', note: 'long grain, soft highlight' },
  { finish: 'prismatic', name: 'Prismatic', note: 'tiles of little facets' },
  { finish: 'reflective', name: 'Reflective', note: 'lights up under your cursor' },
  { finish: 'kraft', name: 'Kraft paper', note: 'brown, uncoated, flecked' },
  { finish: 'glow', name: 'Glow in the dark', note: 'glows green on a dark page' },
  { finish: 'matte', name: 'Matte', note: 'uncoated white paper' },
  { finish: 'low-tack', name: 'Low-tack vinyl', note: 'lifts easily, leaves no mark' },
  { finish: 'hi-tack', name: 'Hi-tack vinyl', note: 'clings, leaves more behind' },
];

function shadowForTheme() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shadow-strength')) || 0.55;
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

export function Lab() {
  return (
    <StickerProvider persist="stickers-demo-1">
      <main className="page">
        <header className="hero">
          <p className="eyebrow">@patrick91/stickers</p>
          <h1>Stickers you can peel</h1>
          <p className="lede">Peelable, draggable stickers for React. Grab the sticker below by an edge and pull, then stick it anywhere on the page.</p>
          <div className="hero-mark">
            <Sticker id="patrick" src={`${STICKERS}/patrick-wtf.png`} width={470} height={107} rotate={-4} alt="patrick.wtf" style={{ width: 'min(470px, 84vw)' }} />
          </div>
          <p className="note">On touch screens, hold a sticker briefly before dragging. Your browser remembers where you leave it.</p>
          <Controls />
          <a className="example-link" href="#usage">Jump to the React example</a>
          <noscript>The demo needs JavaScript and WebGL2. The artwork and examples are still available below.</noscript>
        </header>

        <ProjectSheets />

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
                <Sticker id={`mat-${m.finish}`} src={`${STICKERS}/strawberry.svg`} width={132} height={158} border={0} finish={m.finish} alt={`Strawberry GraphQL logo on ${m.name.toLowerCase()}`} style={{ width: 'clamp(100px, 13vw, 132px)' }} />
                <span><b>{m.name}</b>{m.note}</span>
              </li>
            ))}
          </ul>
        </section>

        <section id="usage">
          <h2>Use it in React</h2>
          <p className="aside">Wrap the page in one provider and give each sticker a transparent image. Use a stable <code>id</code> to remember its position. The package isn’t published yet.</p>
          <pre className="code" tabIndex={0}><code>{USAGE}</code></pre>
        </section>

        <footer className="foot">
          <div className="foot-stickers">
            <Sticker id="seal" src={`${STICKERS}/seal.png`} width={132} height={132} rotate={-10} border={5} alt="Works on my machine, certified" />
            <Sticker id="floppy" src={`${STICKERS}/floppy.png`} width={104} height={109} rotate={6} alt="Floppy disk labelled ctrl + S" />
          </div>
          <div className="foot-credit">
            <p className="spec">A project by <a href="https://patrick.wtf">Patrick Arminio</a>.</p>
            <p className="logo-credit">Project logos via <a href="https://github.com/devicons/devicon/tree/v2.18.0">Devicon</a>. Trademarks belong to their respective owners.</p>
          </div>
        </footer>
      </main>
    </StickerProvider>
  );
}
