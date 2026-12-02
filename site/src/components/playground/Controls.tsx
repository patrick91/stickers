import { useState } from 'react';
import type { ReactNode } from 'react';
import { MATERIALS } from '../../lib/catalog';
import { ARTWORK_GROUPS, CUTS } from '../../lib/playground';
import type { Artwork, Settings } from '../../lib/playground';

export type OwnArtwork = { art: Artwork; file: string };

const MAX_BYTES = 2 * 1024 * 1024;

async function readArtwork(file: File): Promise<OwnArtwork> {
  if (!['image/svg+xml', 'image/png'].includes(file.type)) throw new Error('That isn’t an SVG or PNG.');
  if (file.size > MAX_BYTES) throw new Error('That file is over 2 MB.');
  const src = URL.createObjectURL(file);
  const image = new Image();
  image.src = src;
  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(src);
    throw new Error('Couldn’t read that image.');
  }
  const name = file.name.replace(/\.[^.]+$/, '');
  const id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'my-sticker';
  // An SVG without a size reports 0 × 0; draw it square.
  const aspect = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 1;
  return { art: { id, name, src, aspect }, file: file.name };
}

export function SelectControl({ name, label, value, onChange, children }: {
  name: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  const id = `lab-${name}`;
  return (
    <div className="wb-field">
      <label htmlFor={id}>{label}</label>
      <div className="wb-select">
        <select id={id} name={name} value={value} onChange={event => onChange(event.currentTarget.value)}>
          {children}
        </select>
        <svg width="10" height="6" viewBox="0 0 10 6" fill="none" aria-hidden="true">
          <path d="m1 1 4 4 4-4" />
        </svg>
      </div>
    </div>
  );
}

type NumericSetting = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type SetOption = <K extends keyof Settings>(name: K, value: Settings[K]) => void;

function RangeControl({ name, label, value, min, max, step = 1, units = '', onChange }: {
  name: NumericSetting;
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  units?: string;
  onChange: SetOption;
}) {
  const id = `lab-${name}`;
  const display = `${value}${units}`;
  return (
    <div className="wb-range">
      <div className="wb-range-label">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} aria-hidden="true">{display}</output>
      </div>
      <input id={id} name={name} type="range" min={min} max={max} step={step} value={value}
        aria-valuetext={display} onChange={event => onChange(name, event.currentTarget.valueAsNumber)} />
    </div>
  );
}

function ArtworkPicker({ value, own, onPick, onOwn }: {
  value: string;
  own: OwnArtwork | null;
  onPick: (artwork: string) => void;
  onOwn: (own: OwnArtwork) => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function use(file: File | undefined) {
    if (!file) return;
    try {
      onOwn(await readArtwork(file));
      setError(null);
    } catch (problem) {
      setError((problem as Error).message);
    }
  }

  return (
    <div className="wb-picker">
      <h3 className="wb-group-title">Artwork</h3>
      <label className="wb-drop" data-dragging={dragging || undefined}
        onDragOver={event => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={event => { event.preventDefault(); setDragging(false); void use(event.dataTransfer.files[0]); }}>
        <input className="wb-sr-only" type="file" accept="image/svg+xml,image/png"
          onChange={event => { void use(event.currentTarget.files?.[0]); event.currentTarget.value = ''; }} />
        <span className="wb-drop-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M8 10.5V2.5M4.75 5.75 8 2.5l3.25 3.25M2.5 10.5v2a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-2" /></svg>
        </span>
        <span className="wb-drop-copy">
          <strong>{own ? own.file : 'Drop your own SVG or PNG'}</strong>
          <span role="status">{error ?? <>or <u>browse files</u>. Up to 2 MB.</>}</span>
        </span>
      </label>
      <SelectControl name="artwork" label="or use one of mine" value={own ? '' : value} onChange={onPick}>
        {own && <option value="" disabled>Your file</option>}
        {ARTWORK_GROUPS.map(group => (
          <optgroup key={group.name} label={group.name}>
            {group.options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </optgroup>
        ))}
      </SelectControl>
    </div>
  );
}

const CUT_SHAPES: Record<Settings['cut'], ReactNode> = {
  contour: <path d="M20 4c5 0 7 4 11 5s6 6 4 10 1 8-3 11-7 6-12 5-8-3-11-6-5-8-3-12 2-7 5-9 6-4 9-4z" />,
  circle: <circle cx="20" cy="20" r="16" />,
  rect: <rect x="4" y="4" width="32" height="32" />,
  rounded: <rect x="4" y="4" width="32" height="32" rx="9" />,
};

export function Controls({ settings, set, own, onOwn, reset }: {
  settings: Settings;
  set: SetOption;
  own: OwnArtwork | null;
  onOwn: (own: OwnArtwork) => void;
  reset: () => void;
}) {
  const contour = settings.cut === 'contour';
  return (
    <section className="wb-settings" aria-label="Settings">
      <ArtworkPicker value={settings.artwork} own={own} onPick={value => set('artwork', value)} onOwn={onOwn} />
      <fieldset className="wb-picker">
        <legend className="wb-group-title">Finish</legend>
        <div className="wb-tiles wb-finishes">
          {MATERIALS.map(({ finish, name }) => (
            <label key={finish} className="wb-tile" title={name}>
              <input type="radio" name="finish" value={finish} checked={settings.finish === finish}
                onChange={() => set('finish', finish)} />
              <i data-finish={finish} aria-hidden="true" />
              {finish}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="wb-group">
        <fieldset className="wb-picker">
          <legend className="wb-group-title">Cut</legend>
          <div className="wb-tiles wb-cuts">
            {Object.entries(CUTS).map(([cut, name]) => (
              <label key={cut} className="wb-tile" title={name}>
                <input type="radio" name="cut" value={cut} checked={settings.cut === cut}
                  onChange={() => set('cut', cut as Settings['cut'])} />
                <i aria-hidden="true">
                  <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="3 2.5">
                    {CUT_SHAPES[cut as Settings['cut']]}
                    <circle cx="20" cy="20" r="6" fill="currentColor" stroke="none" opacity=".35" />
                  </svg>
                </i>
                {cut}
              </label>
            ))}
          </div>
        </fieldset>
        <RangeControl name="width" label="Width" min={72} max={256} units=" px" value={settings.width} onChange={set} />
        <RangeControl name="border" label="Border" min={0} max={20} units=" px" value={settings.border} onChange={set} />
        <RangeControl name="rotate" label="Rotation" min={-45} max={45} units="°" value={settings.rotate} onChange={set} />
        <div className="wb-backing">
          <label className="wb-check">
            <input name="fillHoles" type="checkbox" checked={contour && settings.fillHoles} disabled={!contour}
              aria-describedby="wb-backing-hint" onChange={event => set('fillHoles', event.currentTarget.checked)} />
            Fill enclosed holes
          </label>
          <p id="wb-backing-hint">{contour ? 'Keep sticker backing inside gaps in the artwork.' : 'Only contour cuts can have holes.'}</p>
        </div>
      </div>
      <div className="wb-group">
        <RangeControl name="shadow" label="Shadow" min={0} max={1} step={0.01} value={settings.shadow} onChange={set} />
        <RangeControl name="residue" label="Residue" min={0} max={1} step={0.05} value={settings.residue} onChange={set} />
        <RangeControl name="detachAt" label="Peel to detach" min={0.2} max={0.95} step={0.01} value={settings.detachAt} onChange={set} />
        <RangeControl name="touchHold" label="Touch hold" min={50} max={500} step={10} units=" ms" value={settings.touchHold} onChange={set} />
        <label className="wb-check">
          <input type="checkbox" name="hoverPeel" checked={settings.hoverPeel}
            onChange={event => set('hoverPeel', event.currentTarget.checked)} />
          Lift edges on hover
        </label>
        <label className="wb-check">
          <input type="checkbox" name="gyroscope" checked={settings.gyroscope}
            onChange={event => set('gyroscope', event.currentTarget.checked)} />
          Tilt highlights with the device
        </label>
      </div>
      <div className="wb-reset">
        <button className="wb-button" type="button" onClick={reset}>
          <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
          </svg>
          Reset settings
        </button>
      </div>
    </section>
  );
}
