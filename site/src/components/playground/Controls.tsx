import type { ReactNode } from 'react';
import { MATERIALS } from '../../lib/catalog';
import { ARTWORK_GROUPS, CUTS } from '../../lib/playground';
import type { Settings } from '../../lib/playground';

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

export function Controls({ settings, set, reset }: {
  settings: Settings;
  set: SetOption;
  reset: () => void;
}) {
  const contour = settings.cut === 'contour';
  return (
    <section className="wb-settings" aria-labelledby="wb-settings-title">
      <div className="wb-heading">
        <h2 id="wb-settings-title">Settings</h2>
        <button className="wb-button wb-quiet" type="button" onClick={reset}>Reset settings</button>
      </div>
      <SelectControl name="artwork" label="Artwork" value={settings.artwork} onChange={value => set('artwork', value)}>
        {ARTWORK_GROUPS.map(group => (
          <optgroup key={group.name} label={group.name}>
            {group.options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </optgroup>
        ))}
      </SelectControl>
      <div className="wb-fields">
        <SelectControl name="finish" label="Finish" value={settings.finish} onChange={value => set('finish', value as Settings['finish'])}>
          {MATERIALS.map(({ finish, name }) => <option key={finish} value={finish}>{name}</option>)}
        </SelectControl>
        <SelectControl name="cut" label="Cut" value={settings.cut} onChange={value => set('cut', value as Settings['cut'])}>
          {Object.entries(CUTS).map(([cut, label]) => <option key={cut} value={cut}>{label}</option>)}
        </SelectControl>
      </div>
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
      <details className="wb-peel">
        <summary>Peel &amp; lighting</summary>
        <div className="wb-peel-fields">
          <RangeControl name="shadow" label="Shadow" min={0} max={1} step={0.01} value={settings.shadow} onChange={set} />
          <RangeControl name="residue" label="Residue" min={0} max={1} step={0.05} value={settings.residue} onChange={set} />
          <RangeControl name="detachAt" label="Peel to detach" min={0.2} max={0.95} step={0.01} value={settings.detachAt} onChange={set} />
          <RangeControl name="touchHold" label="Touch hold" min={50} max={500} step={10} units=" ms" value={settings.touchHold} onChange={set} />
          <label className="wb-check">
            <input type="checkbox" name="hoverPeel" checked={settings.hoverPeel}
              onChange={event => set('hoverPeel', event.currentTarget.checked)} />
            Lift edges on hover
          </label>
        </div>
      </details>
    </section>
  );
}
