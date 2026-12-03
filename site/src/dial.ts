// Loaded only with ?dial in the URL (see home.ts): a DialKit panel that changes how dragging feels,
// live, through the engine's options. Copy the values you like into the engine's DEFAULTS.
import { createDialKit, createDialRoot } from 'dialkit/vanilla';
import 'dialkit/vanilla/styles.css';
import type { StickerEngine } from '@patrick91/stickers';

export function dial(engine: StickerEngine) {
  const o = engine.opts;
  createDialRoot({ position: 'bottom-left' });
  const kit = createDialKit('Drag', {
    peel: {
      detachAt: [o.detachAt, 0.05, 1.5, 0.01],
      touchHold: [o.touchHold, 0, 1500, 10],
      hoverPeel: o.hoverPeel,
    },
    follow: {
      catchUp: [o.catchUp, 1, 100, 0.5],
    },
    swing: {
      swing: [o.swing, 0, 90, 0.5],
      swingStrength: [o.swingStrength, 0, 20, 0.05],
      swingSpring: [o.swingSpring, 1, 100, 0.5],
      swingDamping: [o.swingDamping, 0, 3, 0.05],
      swingSmoothing: [o.swingSmoothing, 1, 100, 0.5],
    },
    lift: {
      liftHeight: [o.liftHeight, 0, 150, 1],
      liftSpring: [o.liftSpring, 1, 100, 0.5],
      dropSpring: [o.dropSpring, 1, 100, 0.5],
    },
    shadow: {
      shadow: [o.shadow, 0, 1, 0.01],
      slopeX: [o.shadowSlope[0], -2, 2, 0.01],
      slopeY: [o.shadowSlope[1], -2, 2, 0.01],
    },
  }, { id: 'drag-v2', persist: true });
  kit.subscribe(({ peel, follow, swing, lift, shadow: { slopeX, slopeY, shadow } }) => {
    Object.assign(engine.opts, peel, follow, swing, lift, { shadow, shadowSlope: [slopeX, slopeY] });
    engine.invalidate();
  });
}
