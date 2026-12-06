import { useDeferredValue, useEffect, useState } from 'react';
import { StickerProvider, useStickers } from '@patrick91/stickers/react';
import { DEFAULT_SETTINGS, stickerProps } from '../../lib/playground';
import type { PeelOptions, Settings } from '../../lib/playground';
import { SiteNav } from '../SiteNav';
import { Controls } from './Controls';
import type { OwnArtwork } from './Controls';
import { Export } from './Export';
import { Preview } from './Preview';
import { useWebcamMirror } from './webcam';

function LivePeelOptions({ shadow, residue, hoverPeel, detachAt, touchHold, gyroscope }: PeelOptions) {
  const engine = useStickers();
  useEffect(() => {
    if (!engine) return;
    Object.assign(engine.opts, { shadow, residue, hoverPeel, detachAt, touchHold, gyroscope });
    engine.invalidate();
  }, [engine, shadow, residue, hoverPeel, detachAt, touchHold, gyroscope]);
  return null;
}

function Workbench() {
  const engine = useStickers();
  const camera = useWebcamMirror(engine);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [own, setOwn] = useState<OwnArtwork | null>(null);
  // A width or border change rebuilds the outline. Let the controls and code update first.
  const preview = useDeferredValue(settings);
  useEffect(() => own ? () => URL.revokeObjectURL(own.art.src) : undefined, [own]);
  function set<K extends keyof Settings>(name: K, value: Settings[K]) {
    if (name === 'finish' && value !== 'mirror') camera.stop();
    if (name === 'artwork') setOwn(null);
    setSettings(previous => previous[name] === value ? previous : { ...previous, [name]: value });
  }

  function showMirror() {
    setOwn(null);
    setSettings(previous => previous.finish === 'mirror' ? previous : {
      ...previous, artwork: 'mirror-rim', finish: 'mirror', cut: 'circle', width: 228, rotate: 0, border: 0,
    });
  }

  return (
    <div className="wb-workspace">
      <LivePeelOptions {...preview} />
      <Preview sticker={stickerProps(preview, own?.art)} camera={camera} onLive={showMirror} />
      <Controls settings={settings} set={set} own={own} onOwn={setOwn} reset={() => {
        camera.stop();
        setOwn(null);
        setSettings(DEFAULT_SETTINGS);
        engine?.reset();
      }} />
      {/* The snippet points at where they'll save their own file, not at this page's copy of it. */}
      <Export sticker={stickerProps(settings, own ? { ...own.art, src: `/stickers/${own.file}` } : undefined)} settings={settings} />
    </div>
  );
}

export function StickerLab() {
  return (
    <>
      <SiteNav current="/lab/" />
      <main className="page wb-page">
        <header className="wb-intro">
          <h1>Sticker lab</h1>
        </header>
        <noscript>Enable JavaScript to change settings. The default preview and code are shown below.</noscript>
        <StickerProvider>
          <Workbench />
        </StickerProvider>
      </main>
    </>
  );
}
