import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { useStickers } from '@patrick91/stickers/react';
import { createStickerEngine } from '@patrick91/stickers';
import type { EngineOptions, EngineSticker, StickerEngine } from '@patrick91/stickers';
import { CodeBlock } from '../CodeBlock';
import { FRAMEWORKS, language } from '../../lib/docs-code';
import type { Format } from '../../lib/sticker-code';

// The framework the reader picked. Every snippet on the page is written for it.
export const FrameworkContext = createContext<Format>('react');
export const useFramework = () => useContext(FrameworkContext);

const FRAMEWORK_KEY = 'stickers-docs-framework';

export function useFrameworkChoice() {
  const [format, setFormat] = useState<Format>('react');
  // The page is rendered at build time with React, then switches once it knows the reader's choice.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(FRAMEWORK_KEY); } catch { /* storage blocked */ }
    if (FRAMEWORKS.some(({ id }) => id === saved)) setFormat(saved as Format);
  }, []);
  return [format, (next: Format) => {
    setFormat(next);
    try { localStorage.setItem(FRAMEWORK_KEY, next); } catch { /* storage blocked: remember it for this visit only */ }
  }] as const;
}

export function FrameworkPicker({ value, onChange }: { value: Format; onChange: (format: Format) => void }) {
  return (
    <fieldset className="docs-frameworks">
      <legend>Show code for</legend>
      {FRAMEWORKS.map(({ id, label, logo }) => (
        <label key={id}>
          <input type="radio" name="framework" value={id} checked={value === id} onChange={() => onChange(id)} />
          <img src={logo} alt="" width={20} height={20} />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

// The engine options the demos change.
export type DemoEngineOptions = Required<Pick<EngineOptions,
  'shadow' | 'residue' | 'hoverPeel' | 'peelFrom' | 'touchHold' | 'detachAt' | 'liftHeight' | 'light' | 'shadowSlope' | 'gyroscope' | 'maxDpr'>>;

export const ENGINE_DEFAULTS: DemoEngineOptions = {
  shadow: 0.55,
  residue: 1,
  hoverPeel: true,
  peelFrom: 'edge',
  touchHold: 170,
  detachAt: 0.74,
  liftHeight: 15,
  light: [-0.38, -0.56, 0.74],
  shadowSlope: [0.3, 0.52],
  gyroscope: false,
  maxDpr: 2,
};

/**
 * An engine of its own for a demo that changes an engine option, so the option changes only that demo.
 * Each engine holds a WebGL context and a canvas the width of the page, and browsers cap how many
 * contexts a page keeps, so it lives only while target is within half a screen of the viewport.
 * The option changes live, the way the docs tell readers to.
 */
export function useDemoEngine<K extends keyof DemoEngineOptions>(target: RefObject<Element | null>, name: K, value: DemoEngineOptions[K]) {
  const [near, setNear] = useState(false);
  const [engine, setEngine] = useState<StickerEngine | null>(null);
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setNear(entry.isIntersecting), { rootMargin: '50% 0px' });
    observer.observe(target.current!);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    if (!near) return;
    const created = createStickerEngine({ [name]: latest.current });
    setEngine(created);
    return () => { setEngine(null); created?.destroy(); };
  }, [near, name]);

  useEffect(() => {
    if (!engine || engine.opts[name] === value) return;
    Object.assign(engine.opts, { [name]: value });
    engine.invalidate();
    // maxDpr is read when the engine measures the page, which it does after a resize.
    if (name === 'maxDpr') window.dispatchEvent(new Event('resize'));
  }, [engine, name, value]);

  return engine;
}

// The engine's undocumented demo hook: holds a sticker up, or peeled back short of coming off, while
// nobody touches it, so options that only matter mid-drag show without dragging.
export type Pose = { lift: true } | { peel: number };
type DemoSticker = EngineSticker & { anchor: HTMLElement | null; pose: Pose | null };

export function Demo({ children, controls, code, hint, pose, onReset, engine: ownEngine }: {
  children: ReactNode;
  controls?: ReactNode;
  code?: string;
  hint?: ReactNode;
  pose?: Pose;
  /** Puts this demo's controls back to their starting values. */
  onReset?: () => void;
  /** The demo's own engine, from useDemoEngine, in place of the page's. */
  engine?: StickerEngine | null;
}) {
  const format = useFramework();
  const page = useStickers();
  const engine = ownEngine === undefined ? page : ownEngine;
  const stage = useRef<HTMLDivElement>(null);
  const label = FRAMEWORKS.find(({ id }) => id === format)!.label;
  // This demo's own stickers: the reset button leaves the rest of the page alone.
  const own = () => (engine?.stickers ?? []).filter(s => stage.current?.contains((s as DemoSticker).anchor ?? null)) as DemoSticker[];

  useEffect(() => {
    if (!engine || !pose) return;
    // Stickers join the engine once their artwork loads, so look until this one has, or give up.
    const until = performance.now() + 5000;
    let frame = requestAnimationFrame(function apply(now) {
      const stickers = own();
      if (!stickers.length) { if (now < until) frame = requestAnimationFrame(apply); return; }
      for (const sticker of stickers) sticker.pose = pose;
      engine.invalidate();
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, pose]);

  return (
    <div className="demo">
      <div className="demo-stage">
        <div className="demo-stickers" ref={stage}>{children}</div>
        <button type="button" className="demo-reset" disabled={!engine && !onReset}
          onClick={() => { onReset?.(); own().forEach(sticker => engine?.reset(sticker)); }}
          aria-label={onReset ? 'Reset this demo' : 'Put the stickers back'} title={onReset ? 'Reset this demo' : 'Put the stickers back'}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
        </button>
        {hint && <p className="demo-hint">{hint}</p>}
      </div>
      {controls && <div className="demo-controls">{controls}</div>}
      {code && <CodeBlock code={code} format={format} language={language(format, code)} label={`${label} example`} />}
    </div>
  );
}

export function Code({ code }: { code: string }) {
  const format = useFramework();
  return <CodeBlock code={code} format={format} language={language(format, code)} label="Example" />;
}

export function Range({ label, value, min, max, step = 1, units = '', onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  units?: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="demo-range">
      <label htmlFor={id}>{label}</label>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={event => onChange(event.currentTarget.valueAsNumber)} />
      <output htmlFor={id}>{value}{units}</output>
    </div>
  );
}

export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  const name = useId();
  return (
    <fieldset className="demo-choice">
      <legend>{label}</legend>
      <div>
        {options.map(([option, text]) => (
          <label key={option}>
            <input type="radio" name={name} checked={value === option} onChange={() => onChange(option)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="demo-toggle">
      <input type="checkbox" role="switch" checked={checked} onChange={event => onChange(event.currentTarget.checked)} />
      <span>{label}</span>
    </label>
  );
}
