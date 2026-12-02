import { useEffect, useRef, useState } from 'react';
import { Sticker, useStickers } from '@patrick91/stickers/react';
import type { PreviewProps } from '../../lib/playground';
import type { useWebcamMirror } from './webcam';

const SURFACES = ['Auto', 'Light', 'Dark'] as const;
type Surface = typeof SURFACES[number];

export function Preview({ sticker, camera, onLive }: {
  sticker: PreviewProps;
  camera: ReturnType<typeof useWebcamMirror>;
  onLive: () => void;
}) {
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

  const { phase, error, videoRef, start, stop } = camera;
  const status = ready && !engine ? 'WebGL2 unavailable. Showing the artwork only.'
    : error ?? (phase === 'live' ? 'Camera on' : phase === 'requesting' ? 'Waiting for the camera…' : '');

  return (
    <section className="wb-preview" id="webcam-mirror" aria-label="Live preview">
      <div className="wb-stage" data-surface={surface}>
        <div className="wb-stage-tools">
          <fieldset className="wb-formats wb-segmented" aria-label="Backdrop">
            {SURFACES.map(option => (
              <label key={option}>
                <input type="radio" name="surface" value={option} checked={surface === option}
                  onChange={() => setSurface(option)} />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
          <button className="wb-icon-button" type="button" onClick={() => engine?.reset()} disabled={!engine}
            aria-label="Return sticker" title="Return sticker">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" />
            </svg>
          </button>
          <button className="wb-icon-button" type="button" disabled={!engine} aria-label="Webcam mirror"
            aria-pressed={phase !== 'idle'} title="See yourself in the mirror finish. Video stays on your device."
            onClick={() => phase === 'idle' ? start(onLive) : stop()}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z" />
              <circle cx="12" cy="13" r="3" />
            </svg>
          </button>
        </div>
        <div className="wb-stage-area" ref={area}>
          <Sticker key={surface} {...sticker} />
        </div>
        <p className="wb-stage-hint" role="status">{status}</p>
        <video className="wb-camera-video" ref={videoRef} aria-hidden="true" muted playsInline disablePictureInPicture />
      </div>
    </section>
  );
}
