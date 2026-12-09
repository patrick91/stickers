import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Sticker, StickerProvider, useStickers } from '@patrick91/stickers/react';
import { mountSticker } from '@patrick91/stickers';
import type { StickerCut, StickerFinishName } from '@patrick91/stickers';
import { MATERIALS } from '../lib/catalog';
import { CUTS } from '../lib/playground';
import { engineAccess, engineSnippet, setupSnippet, stickerSnippet } from '../lib/docs-code';
import type { Value } from '../lib/docs-code';
import {
  Choice, Code, Demo, ENGINE_DEFAULTS, FrameworkContext, FrameworkPicker,
  Range, Toggle, useDemoEngine, useFramework, useFrameworkChoice,
} from './docs/ui';
import type { DemoEngineOptions, Pose } from './docs/ui';
import { SiteNav } from './SiteNav';

// The docs page: every option with a live sticker to try it on, and its code in the framework the
// reader picked at the top. One engine draws every sticker on the page, as the docs recommend, except
// in the engine option demos: each has its own, so its option changes only its sticker.

const PLANET = '/stickers/planet.webp';
const logo = (name: string) => `/stickers/projects/${name}.svg`;

const NAV: [group: string, items: [id: string, label: string][]][] = [
  ['Getting started', [['install', 'Install'], ['setup', 'Set up']]],
  ['Sticker options', [['finish', 'finish'], ['cut', 'cut'], ['border', 'border'], ['fill-holes', 'fillHoles'], ['rotate', 'rotate'], ['width', 'width'], ['custom-finish', 'Custom finishes']]],
  ['Engine options', [
    ['shadow', 'shadow'], ['residue', 'residue'], ['hover-peel', 'hoverPeel'], ['peel-from', 'peelFrom'], ['touch-hold', 'touchHold'], ['detach-at', 'detachAt'],
    ['lift-height', 'liftHeight'], ['light', 'light'], ['shadow-slope', 'shadowSlope'], ['gyroscope', 'gyroscope'], ['hdr', 'hdr'], ['max-dpr', 'maxDpr'],
    ['persist', 'persist'], ['z-index', 'zIndex, overscan'],
  ]],
  ['Engine methods', [['reset', 'reset()'], ['set-exploded', 'setExploded()'], ['mirror', 'setMirrorSource()']]],
  ['Notes', [['accessibility', 'Accessibility'], ['performance', 'Performance']]],
];

function Section({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return <section id={id} className="docs-section"><h3>{title}</h3>{children}</section>;
}

function Option({ id, name, fallback, children }: { id: string; name: string; fallback: string; children: ReactNode }) {
  return (
    <Section id={id} title={<><code>{name}</code><span className="docs-default">Default {fallback}</span></>}>
      {children}
    </Section>
  );
}

function useSnippet(props: [string, Value][]) {
  return stickerSnippet(useFramework(), props);
}

function FinishDemo() {
  const [finish, setFinish] = useState<StickerFinishName>('holo');
  const code = useSnippet([['src', PLANET], ['width', 200], ['finish', finish]]);
  return (
    <Demo code={code} onReset={() => setFinish('holo')} hint={finish === 'glow' ? <>Switch to dark mode to see it glow. On an HDR screen it shines brighter than white; see <a href="#hdr"><code>hdr</code></a>.</> : undefined}
      controls={<Choice label="finish" options={MATERIALS.map(({ finish, name }) => [finish, name] as const)} value={finish} onChange={setFinish} />}>
      <Sticker src={PLANET} width={200} finish={finish} alt="Ringed planet" />
    </Demo>
  );
}

function CutDemo() {
  const [cut, setCut] = useState<StickerCut>('circle');
  const code = useSnippet([['src', logo('react-original')], ['width', 150], ['cut', cut]]);
  return (
    <Demo code={code} onReset={() => setCut('circle')} controls={<Choice label="cut" options={Object.entries(CUTS) as [StickerCut, string][]} value={cut} onChange={setCut} />}>
      <Sticker src={logo('react-original')} width={150} cut={cut} alt="React" />
    </Demo>
  );
}

function BorderDemo() {
  const [border, setBorder] = useState(12);
  const code = useSnippet([['src', logo('svelte-original')], ['width', 150], ['border', border]]);
  return (
    <Demo code={code} onReset={() => setBorder(12)} controls={<Range label="border" value={border} min={0} max={20} units="px" onChange={setBorder} />}>
      <Sticker src={logo('svelte-original')} width={150} border={border} alt="Svelte" />
    </Demo>
  );
}

function FillHolesDemo() {
  const [fillHoles, setFillHoles] = useState(false);
  const code = useSnippet([['src', logo('graphql-plain')], ['width', 170], ['fillHoles', fillHoles]]);
  return (
    <Demo code={code} onReset={() => setFillHoles(false)} controls={<Toggle label="fillHoles" checked={fillHoles} onChange={setFillHoles} />}>
      <Sticker src={logo('graphql-plain')} width={170} fillHoles={fillHoles} alt="GraphQL" />
    </Demo>
  );
}

function RotateDemo() {
  const [rotate, setRotate] = useState(-12);
  const code = useSnippet([['src', '/stickers/hello.webp'], ['width', 220], ['rotate', rotate]]);
  return (
    <Demo code={code} onReset={() => setRotate(-12)} controls={<Range label="rotate" value={rotate} min={-45} max={45} units="°" onChange={setRotate} />}>
      <Sticker src="/stickers/hello.webp" width={220} rotate={rotate} alt="Hello, my name is Patrick" />
    </Demo>
  );
}

function WidthDemo() {
  const [width, setWidth] = useState(140);
  const code = useSnippet([['src', '/stickers/seal.webp'], ['width', width]]);
  return (
    <Demo code={code} onReset={() => setWidth(140)} controls={<Range label="width" value={width} min={60} max={240} step={10} units="px" onChange={setWidth} />}>
      <Sticker src="/stickers/seal.webp" width={width} alt="Works on my machine, certified" />
    </Demo>
  );
}

const BASES = ['gloss', 'matte', 'holo', 'mirror', 'glitter', 'brushed'] as const;
// Each base finish's own gloss and grain (sticker-engine.js), so the sliders start where it does.
const BASE_VALUES: Record<typeof BASES[number], { gloss: number; grain: number }> = {
  gloss: { gloss: 1, grain: 0.012 },
  matte: { gloss: 0.16, grain: 0.04 },
  holo: { gloss: 0.85, grain: 0.01 },
  mirror: { gloss: 1.3, grain: 0 },
  glitter: { gloss: 0.7, grain: 0.01 },
  brushed: { gloss: 0.45, grain: 0.012 },
};

const CUSTOM_FINISH = { base: 'holo' as typeof BASES[number], ...BASE_VALUES.holo, tack: 0.5 };

function CustomFinishDemo() {
  const [finish, setFinish] = useState(CUSTOM_FINISH);
  const code = useSnippet([['src', '/stickers/strawberry.svg'], ['width', 160], ['border', 0], ['finish', finish]]);
  return (
    <Demo code={code} onReset={() => setFinish(CUSTOM_FINISH)} controls={<>
      <Choice label="base" options={BASES.map(base => [base, base] as const)} value={finish.base}
        onChange={base => setFinish({ ...finish, base, ...BASE_VALUES[base] })} />
      <Range label="gloss" value={finish.gloss} min={0} max={1.5} step={0.05} onChange={gloss => setFinish({ ...finish, gloss })} />
      <Range label="grain" value={finish.grain} min={0} max={0.1} step={0.005} onChange={grain => setFinish({ ...finish, grain })} />
      <Range label="tack" value={finish.tack} min={0} max={1} step={0.05} onChange={tack => setFinish({ ...finish, tack })} />
    </>}>
      <Sticker src="/stickers/strawberry.svg" width={160} border={0} finish={finish} alt="Strawberry GraphQL logo" />
    </Demo>
  );
}

// Shadows and the point a sticker comes off only show mid-drag, and a hand on the sticker can't also
// move a slider, so those demos hold their sticker in place.
const HELD: Pose = { lift: true };
const HELD_HINT = 'Held up for you, as if someone were dragging it.';
const PEELED: Pose = { peel: 0.5 };

function EngineOption<K extends keyof DemoEngineOptions>({ name, art, hint, pose, control }: {
  name: K;
  art: string;
  hint?: ReactNode;
  pose?: Pose;
  control: (value: DemoEngineOptions[K], set: (value: DemoEngineOptions[K]) => void) => ReactNode;
}) {
  const [value, setValue] = useState(ENGINE_DEFAULTS[name]);
  const code = engineSnippet(useFramework(), [[name, value as Value]]);
  const anchor = useRef<HTMLSpanElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const engine = useDemoEngine(anchor, name, value);
  // What the React <Sticker> does, but on this demo's engine rather than the page's.
  useEffect(() => mountSticker(engine, image.current!, { anchor: anchor.current, width: 130 }), [engine]);
  return (
    <Demo code={code} hint={hint} pose={pose} engine={engine} onReset={() => setValue(ENGINE_DEFAULTS[name])}
      controls={control(value, setValue)}>
      <span ref={anchor} aria-hidden style={{ display: 'inline-block', width: 130, maxWidth: '100%', lineHeight: 0, userSelect: 'none', WebkitUserSelect: 'none' }}>
        <img ref={image} src={logo(art)} alt="" width={130} draggable={false} style={{ display: 'block', width: '100%', height: 'auto', pointerEvents: 'none' }} />
      </span>
    </Demo>
  );
}

/** The reader's own pixel ratio, which is only known in the browser. */
function ScreenDpr() {
  const [dpr, setDpr] = useState<number>();
  useEffect(() => setDpr(window.devicePixelRatio), []);
  return dpr ? <>This screen's ratio is {Math.round(dpr * 100) / 100}.</> : null;
}

const vector = (labels: string[], value: readonly number[], set: (value: number[]) => void, min: number, max: number) => labels.map((label, i) => (
  <Range key={label} label={label} value={value[i]} min={min} max={max} step={0.02}
    onChange={next => set(value.map((old, j) => j === i ? next : old))} />
));

/** A sunset to reflect, drawn rather than loaded so the demo needs no file. */
function sunset() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const g = canvas.getContext('2d')!;
  const sky = g.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#2b1055');
  sky.addColorStop(0.55, '#d53369');
  sky.addColorStop(0.8, '#ffb347');
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 512);
  g.fillStyle = '#fff3c4';
  g.beginPath();
  g.arc(256, 330, 70, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1a0b2e';
  g.beginPath();
  g.moveTo(0, 512);
  g.lineTo(0, 380);
  g.quadraticCurveTo(140, 320, 260, 390);
  g.quadraticCurveTo(380, 450, 512, 360);
  g.lineTo(512, 512);
  g.fill();
  return canvas;
}

function Methods() {
  const engine = useStickers();
  const format = useFramework();
  const [exploded, setExploded] = useState(false);
  useEffect(() => { engine?.setExploded(exploded); }, [engine, exploded]);
  const [mirror, setMirror] = useState<'room' | 'canvas'>('room');
  useEffect(() => {
    if (!engine || mirror === 'room') return;
    engine.setMirrorSource(sunset());
    return () => { engine.setMirrorSource(null); };
  }, [engine, mirror]);
  return (
    <>
      <Section id="reset" title={<code>reset(sticker?)</code>}>
        <p>Flies one sticker, or all of them, back home, and forgets where the visitor left them. Peel this one off, drop it somewhere, then press the button in the corner.</p>
        <Demo code={engineAccess(format, 'reset')}>
          <Sticker src="/stickers/floppy.webp" width={130} alt="Floppy disk labelled cmd + S" />
        </Demo>
      </Section>
      <Section id="set-exploded" title={<code>setExploded(on)</code>}>
        <p>Tips every sticker on the page back and pulls its layers apart: artwork, stock, adhesive and shadow.</p>
        <Demo code={engineAccess(format, 'setExploded', String(exploded))} onReset={() => setExploded(false)}
          controls={<Toggle label="Exploded" checked={exploded} onChange={setExploded} />}>
          <Sticker src="/stickers/seal.webp" width={150} alt="" />
        </Demo>
      </Section>
      <Section id="mirror" title={<code>setMirrorSource(source, options?)</code>}>
        <p>The <code>mirror</code> finish reflects a built-in room. Pass a loaded image, canvas, bitmap or ready video to replace the reflection for every mirror sticker on the engine. Pass <code>null</code> to restore the room.</p>
        <p>Use a same-origin or CORS-readable source. The method returns <code>false</code> if it cannot upload the frame. For video, call it again as frames arrive; use <code>{'{ flipX: true }'}</code> for a mirrored camera view. Your app owns camera permissions, playback and stopping media tracks. Try it in the <a href="/lab/#webcam-mirror">webcam mirror lab</a>.</p>
        <Demo code={engineAccess(format, 'setMirrorSource', mirror === 'room' ? 'null' : 'canvas')} onReset={() => setMirror('room')}
          controls={<Choice label="Reflect" options={[['room', 'The built-in room'], ['canvas', 'A canvas']] as const} value={mirror} onChange={setMirror} />}>
          <Sticker src="/stickers/mirror-rim.svg" width={180} finish="mirror" cut="circle" border={0} alt="" />
        </Demo>
      </Section>
    </>
  );
}

function Sidebar() {
  const [active, setActive] = useState('install');
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      const visible = entries.find(entry => entry.isIntersecting);
      if (visible) setActive(visible.target.id);
    }, { rootMargin: '-10% 0px -80% 0px' });
    document.querySelectorAll('.docs-section').forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  return (
    <nav className="docs-sidebar" aria-label="Docs">
      {NAV.map(([group, items]) => (
        <div key={group}>
          <p>{group}</p>
          <ul>
            {items.map(([id, label]) => (
              <li key={id}><a href={`#${id}`} aria-current={active === id ? 'location' : undefined}>{label}</a></li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Docs() {
  const [format, setFormat] = useFrameworkChoice();

  return (
    <FrameworkContext.Provider value={format}>
      <StickerProvider persist="stickers-docs">
        <SiteNav current="/docs/" />
        <main className="page docs">
          <header className="docs-header">
            <h1>Docs</h1>
            <p className="docs-lede">Add peelable stickers to your site. Choose an integration, try the live examples, and copy the code with your settings.</p>
            <FrameworkPicker value={format} onChange={setFormat} />
          </header>
          <Sidebar />
          <article className="docs-content">
            <h2>Getting started</h2>
            <Section id="install" title="Install">
              <pre className="code" tabIndex={0}><code>npm install @patrick91/stickers</code></pre>
              <p>The package is ESM only and includes TypeScript declarations. {format === 'react' ? 'It needs React 18.3.1 or 19.' : format === 'svelte' ? 'It needs Svelte 5.' : 'It needs no framework.'}</p>
              <p>Use a bundler or an import map to resolve package imports in the browser. In TypeScript, use <code>bundler</code>, <code>node16</code> or <code>nodenext</code> module resolution.</p>
              <p>The renderer needs WebGL2. If it cannot start, or JavaScript is unavailable, the artwork stays an ordinary image.</p>
            </Section>
            <Section id="setup" title="Set up">
              <p>{format === 'js' ? 'Create one engine per document and share it between your stickers.' : 'Use one provider per document. It owns a shared canvas and draws every sticker nested inside it.'}</p>
              <p>Replace <code>/art/planet.png</code> with your own image. Serve it from the same origin, or use a server with CORS headers and set <code>{format === 'react' || format === 'svelte' ? 'crossOrigin="anonymous"' : 'crossorigin="anonymous"'}</code>.</p>
              <Code code={setupSnippet(format)} />
              {format === 'js' && <p><code>createStickerEngine()</code> returns <code>null</code> outside the browser, before <code>document.body</code> exists, or if WebGL2 cannot start. <code>mountSticker()</code> safely accepts <code>null</code>; otherwise, it waits for the image to load. Call each returned cleanup function before removing its image, then destroy the engine when the page unmounts.</p>}
              {format === 'elements' && <p>Put an ordinary <code>img</code> directly in each <code>peel-sticker</code>, or inside a <code>picture</code> for multiple image formats. Style a nested <code>img</code> with <code>display: block; width: 100%; height: auto</code> and <code>transform: rotate(var(--peel-rotation, 0deg))</code>. Registration is explicit, safe during server rendering, and safe to call more than once.</p>}
              <p>The examples below assume this setup. See the <a href="https://www.npmjs.com/package/@patrick91/stickers#api-reference">full API reference</a> for all options, methods and exported types.</p>
            </Section>

            <h2>Sticker options</h2>
            <Option id="finish" name="finish" fallback="'gloss'">
              <p>The surface material.</p>
              <FinishDemo />
            </Option>
            <Option id="cut" name="cut" fallback="'contour'">
              <p>How the sticker is cut out: following the artwork, or as a circle, rectangle or rounded rectangle around it.</p>
              <CutDemo />
            </Option>
            <Option id="border" name="border" fallback="7">
              <p>The white die-cut border, in pixels. Use <code>0</code> for artwork that brings its own.</p>
              <BorderDemo />
            </Option>
            <Option id="fill-holes" name="fillHoles" fallback="false">
              <p>For contour cuts, fills enclosed gaps with sticker backing instead of letting the page show through. The printed artwork stays unchanged. In HTML, use the boolean <code>fill-holes</code> attribute.</p>
              <FillHolesDemo />
            </Option>
            <Option id="rotate" name="rotate" fallback="0">
              <p>The angle the sticker is first stuck at, in degrees. <code>mountSticker()</code> calls it <code>rotation</code>.</p>
              <RotateDemo />
            </Option>
            <Option id="width" name="width" fallback="the image's width">
              <p>The artwork's width in CSS pixels, which also sets its texture resolution. Without it, the sticker uses its CSS width or the image's intrinsic width. In Web Components, set <code>width</code> on the inner <code>img</code>.</p>
              <p>Set both <code>width</code> and <code>height</code> in the artwork's aspect ratio to reserve space before it loads. Width alone does not reserve its height. If the layout makes the box narrower, the sticker scales down to fit.</p>
              <WidthDemo />
            </Option>
            <Section id="custom-finish" title="Custom finishes">
              <p>Instead of a name, pass an object that adjusts one of the finishes. <code>gloss</code> is the strength of the laminate's reflections, <code>grain</code> of the surface texture, and <code>tack</code> how hard it is to lift and how much it leaves behind. Web Components take named finishes only.</p>
              <CustomFinishDemo />
            </Section>

            <h2>Engine options</h2>
            <p className="docs-note">These options apply to every sticker on an engine. Pass them to the provider or <code>createStickerEngine()</code> at setup. Providers read options once, when they mount. For most live changes, assign the option on <code>engine.opts</code> and call <code>engine.invalidate()</code>. Recreate the engine to change <code>persist</code>, <code>zIndex</code> or whether HDR is enabled; see <a href="#max-dpr"><code>maxDpr</code></a> for its resize behaviour.</p>
            <Option id="shadow" name="shadow" fallback="0.55">
              <p>Shadow opacity, 0 to 1. Raise it on dark pages.</p>
              <EngineOption name="shadow" art="vuejs-original" pose={HELD} hint={HELD_HINT} control={(value, set) => <Range label="shadow" value={value} min={0} max={1} step={0.05} onChange={set} />} />
            </Option>
            <Option id="residue" name="residue" fallback="1">
              <p>Strength of the faint ghost a sticker leaves where it was first stuck. Drop this one somewhere else to see it, then change its strength; <code>0</code> turns it off.</p>
              <EngineOption name="residue" art="astro-original" control={(value, set) => <Range label="residue" value={value} min={0} max={2} step={0.1} onChange={set} />} />
            </Option>
            <Option id="hover-peel" name="hoverPeel" fallback="true">
              <p>Lifts the edge nearest a hovering mouse, to show the sticker can be peeled. Point at this one, then turn it off. Touch screens never hover, so it does nothing there.</p>
              <EngineOption name="hoverPeel" art="nextjs-original" control={(value, set) => <Toggle label="hoverPeel" checked={value} onChange={set} />} />
            </Option>
            <Option id="peel-from" name="peelFrom" fallback="'edge'">
              <p>Where a peel can start. With <code>'edge'</code>, a sticker lifts only from near its die-cut edge, the way you'd get a fingernail under a real one, and a click or tap in its middle reaches whatever is under it. A thin sticker, such as a line of text, is all edge. <code>'anywhere'</code> peels from any point you grab. Try the middle of this one both ways.</p>
              <EngineOption name="peelFrom" art="graphql-plain"
                control={(value, set) => <Choice label="peelFrom" options={[['edge', 'edge'], ['anywhere', 'anywhere']] as const} value={value} onChange={set} />} />
            </Option>
            <Option id="touch-hold" name="touchHold" fallback="170">
              <p>Milliseconds a finger must rest on a sticker before it grabs, so swipes still scroll the page. <code>0</code> grabs at once, but then a swipe that starts on a sticker can't scroll.</p>
              <EngineOption name="touchHold" art="tailwindcss-original" hint="Try this one on a phone."
                control={(value, set) => <Range label="touchHold" value={value} min={0} max={600} step={10} units="ms" onChange={set} />} />
            </Option>
            <Option id="detach-at" name="detachAt" fallback="0.74">
              <p>How much of a sticker must be peeled, as a fraction of its length, before it comes off and follows the pointer. This one rests peeled halfway to that point, so the fold grows and shrinks with the slider. Pull it the rest of the way to feel where it comes off.</p>
              <EngineOption name="detachAt" art="rust-original" pose={PEELED} control={(value, set) => <Range label="detachAt" value={value} min={0.2} max={1} step={0.02} onChange={set} />} />
            </Option>
            <Option id="lift-height" name="liftHeight" fallback="15">
              <p>How high a held sticker floats, in pixels. The higher it is, the further out its shadow falls.</p>
              <EngineOption name="liftHeight" art="django-plain" pose={HELD} hint={HELD_HINT} control={(value, set) => <Range label="liftHeight" value={value} min={0} max={60} units="px" onChange={set} />} />
            </Option>
            <Option id="light" name="light" fallback="[-0.38, -0.56, 0.74]">
              <p>Direction to the light: x to the right, y down, z towards you. It changes the highlights and shading. Set the shadow's direction separately with <a href="#shadow-slope"><code>shadowSlope</code></a>.</p>
              <EngineOption name="light" art="svelte-original" pose={HELD} hint={HELD_HINT} control={(value, set) => vector(['x', 'y', 'z'], value, next => set(next as typeof value), -1, 1)} />
            </Option>
            <Option id="shadow-slope" name="shadowSlope" fallback="[0.3, 0.52]">
              <p>How far the shadow falls, in pixels across and down per pixel of height.</p>
              <EngineOption name="shadowSlope" art="vite-original" pose={HELD} hint={HELD_HINT} control={(value, set) => vector(['x', 'y'], value, next => set(next as typeof value), -1, 1)} />
            </Option>
            <Option id="gyroscope" name="gyroscope" fallback="false">
              <p>Slides the highlights as a phone or tablet tilts. iOS asks for motion permission on the first tap.</p>
              <EngineOption name="gyroscope" art="typescript-original" hint="Try this one on a phone."
                control={(value, set) => <Toggle label="gyroscope" checked={value} onChange={set} />} />
            </Option>
            <Option id="hdr" name="hdr" fallback="2.5">
              <p>On an HDR screen, how many times brighter than white a <code>glow</code> sticker shines in the dark. It only affects the <code>glow</code> finish; every other finish looks the same on any screen. Set it to <code>1</code> to keep everything within the page's white. Whether HDR is on is decided when the engine starts.</p>
              <p>It requires WebGL's <code>drawingBufferToneMapping</code> and floating-point colour buffers on an HDR display. No browser enables <code>drawingBufferToneMapping</code> by default yet; Chrome has it behind the Experimental Web Platform features flag. The engine detects support at startup; unsupported browsers and SDR screens use standard rendering.</p>
              <Code code={engineSnippet(format, [['hdr', 1]])} />
            </Option>
            <Option id="max-dpr" name="maxDpr" fallback="2">
              <p>The highest device pixel ratio the canvas renders at. Lower it to save GPU time on dense screens, at the cost of softer stickers. Values above the screen's own ratio change nothing.</p>
              <p>Set it at setup for consistent canvas and texture resolution. A live change takes effect on the canvas after a resize, but does not rebuild existing textures. This demo triggers that resize for you.</p>
              <EngineOption name="maxDpr" art="postgresql-original" hint={<ScreenDpr />}
                control={(value, set) => <Choice label="maxDpr" options={[[1, '1'], [1.5, '1.5'], [2, '2'], [3, '3']] as const} value={value} onChange={set} />} />
            </Option>
            <Option id="persist" name="persist" fallback="off">
              <p>A <code>localStorage</code> key for remembering sticker positions. Give each sticker a stable, unique <code>id</code> (<code>sticker-id</code> in HTML), and use a different storage key for each independent layout. This page uses one: move the sticker below, then reload. A sticker stays on the element it was dropped on, at the same point inside it, as the page reflows, such as when the window is resized; ids on the main parts of the page help it find that element again after the page changes. <code>reset()</code> clears saved positions for the stickers it resets.</p>
              <Demo code={engineSnippet(format, [['persist', 'page-stickers']])}>
                <Sticker id="persist-demo" src="/stickers/bolt.webp" width={110} alt="" />
              </Demo>
            </Option>
            <Section id="z-index" title={<span><code>zIndex</code>, <code>overscan</code></span>}>
              <p><code>zIndex</code> (default 30) sets the stacking order of the shared canvas and pointer-capture layer at startup. Keep it below dialogs and other controls that must appear above the stickers.</p>
              <p><code>overscan</code> (default 240) extends the canvas above and below the viewport by that many pixels, so fast scrolling doesn't reveal undrawn stickers. Larger values use more GPU memory. Unlike <code>zIndex</code>, it can change on a live engine.</p>
              <Code code={engineSnippet(format, [['zIndex', 30], ['overscan', 240]])} />
            </Section>

            <h2>Engine methods</h2>
            <Methods />

            <h2>Notes</h2>
            <Section id="accessibility" title="Accessibility">
              <ul>
                <li>The canvas is hidden from assistive technology; the original markup supplies the accessible name. Give meaningful stickers descriptive <code>alt</code> text. Use <code>alt=""</code> for decorative images; React and Svelte stickers default to it.</li>
                <li>Peeling works with a mouse, pen or finger, but not the keyboard, so don't make anything reachable only by moving a sticker.</li>
                <li>With reduced motion, stickers don't drop in or lift under the pointer, and <code>reset()</code> and <code>setExploded()</code> jump instead of animating.</li>
              </ul>
            </Section>
            <Section id="performance" title="Performance">
              <ul>
                <li>One canvas draws every sticker, and only when something on it changes.</li>
                <li>Stickers cut the same way from the same file share one outline and one set of textures.</li>
                <li><code>mountSticker()</code> and the adapters spread outline builds across tasks, prioritising visible artwork so the page can respond between batches. The lower-level <code>add()</code> method builds each outline immediately.</li>
              </ul>
            </Section>
          </article>
        </main>
      </StickerProvider>
    </FrameworkContext.Provider>
  );
}
