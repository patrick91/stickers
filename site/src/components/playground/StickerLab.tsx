import { useDeferredValue, useEffect, useState } from 'react';
import { StickerProvider, useStickers } from '@patrick91/stickers/react';
import { DEFAULT_SETTINGS, stickerProps } from '../../lib/playground';
import type { PeelOptions, Settings } from '../../lib/playground';
import { Controls } from './Controls';
import { Export } from './Export';
import { Preview } from './Preview';

function LivePeelOptions({ shadow, residue, hoverPeel, detachAt, touchHold }: PeelOptions) {
  const engine = useStickers();
  useEffect(() => {
    if (!engine) return;
    Object.assign(engine.opts, { shadow, residue, hoverPeel, detachAt, touchHold });
    engine.invalidate();
  }, [engine, shadow, residue, hoverPeel, detachAt, touchHold]);
  return null;
}

function Workbench() {
  const engine = useStickers();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  // A width or border change rebuilds the outline. Let the controls and code update first.
  const preview = useDeferredValue(settings);
  function set<K extends keyof Settings>(name: K, value: Settings[K]) {
    setSettings(previous => previous[name] === value ? previous : { ...previous, [name]: value });
  }

  return (
    <div className="wb-workspace">
      <LivePeelOptions {...preview} />
      <Preview sticker={stickerProps(preview)} />
      <Controls settings={settings} set={set} reset={() => { setSettings(DEFAULT_SETTINGS); engine?.reset(); }} />
      <Export sticker={stickerProps(settings)} settings={settings} />
    </div>
  );
}

export function StickerLab() {
  return (
    <main className="page wb-page">
      <header className="wb-intro">
        <a className="wb-back" href="/">← Back to the demo</a>
        <h1>Sticker lab</h1>
        <p className="lede">Pick some artwork, tune the cut and finish, then copy the code for your project.</p>
      </header>
      <noscript>Enable JavaScript to change settings. The default preview and code are shown below.</noscript>
      <StickerProvider>
        <Workbench />
      </StickerProvider>
    </main>
  );
}
