import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Sticker, useStickers } from '@patrick91/stickers/react';
import type { PreviewProps } from '../../lib/playground';
import { SelectControl } from './Controls';

const SURFACES = ['Auto', 'Light', 'Dark'] as const;
type Surface = typeof SURFACES[number];

export function Preview({ sticker, children }: { sticker: PreviewProps; children?: ReactNode }) {
  const engine = useStickers();
  const area = useRef<HTMLDivElement>(null);
  const [surface, setSurface] = useState<Surface>('Auto');
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => {
    if (!engine) return;
    engine.onChange = moved => {
      const bounds = area.current?.getBoundingClientRect();
      if (!bounds) return;
      const x = moved.x - window.scrollX;
      const y = moved.y - window.scrollY;
      // Let people peel across the page, but don't park the sticker on the controls.
      if (x < bounds.left || x > bounds.right || y < bounds.top || y > bounds.bottom) engine.reset(moved);
    };
    return () => { engine.onChange = null; };
  }, [engine]);

  return (
    <section className="wb-preview" id="webcam-mirror" aria-labelledby="wb-preview-title">
      <div className="wb-stage" data-surface={surface}>
        <header className="wb-stage-top">
          <h2 className="eyebrow" id="wb-preview-title">Live preview</h2>
          <span className="wb-stage-dimensions">{sticker.width} × {sticker.height} px</span>
        </header>
        <div className="wb-stage-area" ref={area}>
          <Sticker key={surface} {...sticker} />
        </div>
        <p className="wb-stage-hint">
          {ready && !engine ? 'WebGL2 unavailable. Showing the artwork only.' : 'Drag an edge to peel. On touch, hold first.'}
        </p>
      </div>
      <div className="wb-preview-tools">
        <SelectControl name="surface" label="Backdrop" value={surface} onChange={value => setSurface(value as Surface)}>
          {SURFACES.map(option => <option key={option}>{option}</option>)}
        </SelectControl>
        <button className="wb-button wb-quiet" type="button" onClick={() => engine?.reset()} disabled={!engine}>
          Return sticker
        </button>
      </div>
      {children}
    </section>
  );
}
