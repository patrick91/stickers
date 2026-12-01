import { useEffect, useState } from 'react';
import { StickerProvider, Sticker, useStickers } from '@patrick91/stickers';
import type { StickerFinishName } from '@patrick91/stickers';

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

const CUTS = [
  { id: 'cut-stacked', file: 'patrick-wtf-stacked', name: 'Stacked', w: 230, h: 115, rotate: 4, finish: 'gloss', border: 7, wide: false },
  { id: 'cut-burst', file: 'patrick-wtf-burst', name: 'Comic burst', w: 215, h: 167, rotate: -5, finish: 'gloss', border: 7, wide: false },
  { id: 'cut-nametag', file: 'patrick-wtf-nametag', name: 'Name tag', w: 205, h: 136, rotate: 3, finish: 'matte', border: 5, wide: false },
  { id: 'cut-terminal', file: 'patrick-wtf-terminal', name: 'Terminal', w: 300, h: 111, rotate: -2, finish: 'gloss', border: 5, wide: true },
  { id: 'cut-foil', file: 'patrick-wtf-foil', name: 'Foil', w: 340, h: 87, rotate: 2, finish: 'holo', border: 7, wide: true },
] as const;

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

const SWISS = [
  { key: 'red', name: 'Red field', w: 150, h: 200, finish: 'matte', border: 5, span: '' },
  { key: 'vertical', name: 'On end', w: 125, h: 200, finish: 'matte', border: 5, span: '' },
  { key: 'p', name: 'Big p', w: 160, h: 160, finish: 'matte', border: 5, span: '' },
  { key: 'arcs', name: 'Rings', w: 170, h: 170, finish: 'matte', border: 5, span: '' },
  { key: 'diagonal', name: 'Diagonal', w: 160, h: 160, finish: 'matte', border: 5, span: '' },
  { key: 'dots', name: 'Dot grid', w: 150, h: 172, finish: 'matte', border: 5, span: '' },
  { key: 'sign', name: 'Sign', w: 330, h: 103, finish: 'matte', border: 5, span: 'wide' },
  { key: 'mark', name: 'Mark', w: 370, h: 86, finish: 'gloss', border: 7, span: 'full' },
] as const;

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

        <section>
          <h2>More cuts of patrick.wtf</h2>
          <p className="aside">Five other takes on the main sticker. Each uses a different PNG; swap the artwork by changing <code>src</code>.</p>
          <ul className="cuts" role="list">
            {CUTS.map((cut) => (
              <li key={cut.id} className={cut.wide ? 'wide' : undefined}>
                <Sticker id={cut.id} src={`${STICKERS}/${cut.file}.png`} width={cut.w} height={cut.h} rotate={cut.rotate} finish={cut.finish} border={cut.border} alt={`patrick.wtf, ${cut.name.toLowerCase()} version`} />
                <span><b>{cut.name}</b>{cut.file}.png &middot; {cut.finish}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>The Swiss cuts</h2>
          <p className="aside">Eight more, after the International Typographic Style: one grotesque, a grid, and nothing but red, black and paper white. Set in Inter Tight, standing in for Helvetica. Each is <code>patrick-wtf-swiss-&#8230;.png</code> in the kit.</p>
          <ul className="cuts swiss" role="list">
            {SWISS.map((cut) => (
              <li key={cut.key} className={cut.span || undefined}>
                <Sticker id={`swiss-${cut.key}`} src={`${STICKERS}/patrick-wtf-swiss-${cut.key}.png`} width={cut.w} height={cut.h} finish={cut.finish} border={cut.border} alt={`patrick.wtf, Swiss ${cut.name.toLowerCase()} version`} />
                <span><b>{cut.name}</b>swiss-{cut.key} &middot; {cut.finish}</span>
              </li>
            ))}
          </ul>
        </section>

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
          <p className="spec">A project by <a href="https://patrick.wtf">Patrick Arminio</a>.</p>
        </footer>
      </main>
    </StickerProvider>
  );
}
