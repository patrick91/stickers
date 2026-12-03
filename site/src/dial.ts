// Loaded only with ?dial in the URL (see home.ts): a DialKit panel that changes how dragging feels,
// live, through the engine's options. Copy the values you like into the engine's DEFAULTS.
import { createDialKit, createDialRoot } from 'dialkit/vanilla';
import 'dialkit/vanilla/styles.css';
import type { StickerEngine } from '@patrick91/stickers';

export function dial(engine: StickerEngine) {
  const o = engine.opts;
  createDialRoot({ position: 'bottom-left' });
  const kit = createDialKit('Drag', {
    swing: [o.swing, 0, 30, 0.5],
    swingStrength: [o.swingStrength, 0, 5, 0.05],
    swingSpring: [o.swingSpring, 2, 40, 0.5],
    swingDamping: [o.swingDamping, 0.1, 1.5, 0.05],
    detachAt: [o.detachAt, 0.2, 1, 0.01],
    liftHeight: [o.liftHeight, 0, 60, 1],
    touchHold: [o.touchHold, 0, 600, 10],
    hoverPeel: o.hoverPeel,
  }, { id: 'drag', persist: true });
  kit.subscribe((values) => {
    Object.assign(engine.opts, values);
    engine.invalidate();
  });
}
