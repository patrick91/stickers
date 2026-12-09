export type StickerFinishName =
  | 'gloss' | 'vinyl' | 'matte'
  | 'holo' | 'transparent' | 'glitter' | 'mirror' | 'pixie' | 'brushed' | 'prismatic' | 'reflective' | 'kraft' | 'glow'
  | 'low-tack' | 'hi-tack';

/** A named material, or one of them adjusted: `{ base: 'mirror', gloss: 0.6 }`. */
export type StickerFinish =
  | StickerFinishName
  | {
      base?: StickerFinishName;
      /** Strength of the laminate's reflections. 1 is gloss vinyl. */
      gloss?: number;
      grain?: number;
      /** 0 lifts easily and leaves no mark, 0.5 is ordinary vinyl, 1 clings and leaves more behind. */
      tack?: number;
    };

/** `contour` follows the artwork's own outline; the others fill the artwork's box. */
export type StickerCut = 'contour' | 'circle' | 'rect' | 'rounded';

/** A ready image or frame, served from the same origin or readable via CORS. */
export type MirrorSource = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement | ImageBitmap;

export interface MirrorSourceOptions {
  /** Flip the source left to right, as for a front-facing camera. Defaults to false. */
  flipX?: boolean;
}

export interface StickerOptions {
  /** A loaded image, canvas or bitmap with a transparent background. */
  image: HTMLImageElement | HTMLCanvasElement | ImageBitmap;
  /** Width of the artwork in CSS px. Also decides the texture resolution. */
  width: number;
  /** Element whose centre is the sticker's home. Its rendered width sets the sticker's scale. */
  anchor?: Element | null;
  /** Home position in document px, when there is no anchor. */
  x?: number;
  y?: number;
  /** Degrees. */
  rotation?: number;
  /** Width of the white die-cut border in px. Default 7; 0 for artwork that brings its own. */
  border?: number;
  finish?: StickerFinish;
  cut?: StickerCut;
  /** Keep enclosed transparent areas backed by stock for a contour cut. Default false. */
  fillHoles?: boolean;
  /** Needed for `persist`: stickers with an id remember where the visitor left them. */
  id?: string;
  /**
   * Starting offset from home: [dx, dy, extra rotation in degrees]. What `persist` saves adds where
   * the sticker was dropped: the path to the element it landed on and the point inside it, 0..1.
   */
  offset?: [number, number, number?] | [number, number, number, string, number, number];
  /** RGB 0..1 of the vinyl and of the adhesive side. */
  paper?: [number, number, number];
  back?: [number, number, number];
}

export interface EngineOptions {
  /** Direction to the light: x right, y down, z towards the viewer. */
  light?: [number, number, number];
  /** Shadow offset in px per px of height. */
  shadowSlope?: [number, number];
  /** Shadow opacity, 0..1. Raise it on dark pages. Default 0.55. */
  shadow?: number;
  maxDpr?: number;
  /** Fraction of a sticker that must be peeled before it comes off. Default 0.74. */
  detachAt?: number;
  liftHeight?: number;
  /** Most a held sticker turns as the pointer moves, in degrees; 0 keeps it straight. Default 50. */
  swing?: number;
  /** How far a given pointer speed turns a held sticker. Default 3.95. */
  swingStrength?: number;
  /** How quickly a held sticker turns back, per second. Default 17.5. */
  swingSpring?: number;
  /** How much it overshoots turning back: 1 doesn't, lower wobbles. Default 0.45. */
  swingDamping?: number;
  /** How quickly the swing follows the pointer's speed, per second; lower is lazier. Default 35.5. */
  swingSmoothing?: number;
  /** How quickly a sticker reaches the pointer after it comes off, per second. Default 14. */
  catchUp?: number;
  /** How quickly a grabbed sticker rises to liftHeight, per second. Default 17. */
  liftSpring?: number;
  /** How quickly a dropped sticker settles back down, per second. Default 25. */
  dropSpring?: number;
  /** An edge lifts towards a hovering mouse. Default true. */
  hoverPeel?: boolean;
  /**
   * Where a peel can start. 'edge', the default: within reach of the die-cut edge, and pointer input
   * in the middle reaches what's under the sticker, such as a link. 'anywhere': any point on it.
   */
  peelFrom?: 'edge' | 'anywhere';
  /** ms a finger must rest on a sticker before it grabs, so swipes still scroll. Default 170. */
  touchHold?: number;
  zIndex?: number;
  /** px the canvas extends above and below the viewport. Default 240. */
  overscan?: number;
  /** localStorage key under which sticker positions are remembered. */
  persist?: string | null;
  /** Strength of the faint ghost a sticker leaves where it was first stuck. Default 1; 0 turns it off. */
  residue?: number;
  /** Highlights slide as a phone or tablet tilts. iOS asks for permission on the first tap. Default false. */
  gyroscope?: boolean;
  /**
   * On an HDR screen, how many times brighter than white a glowing sticker shines in the dark. Default 2.5; 1 turns it off.
   * Needs a browser with WebGL `drawingBufferToneMapping`; elsewhere stickers render as on any other screen.
   */
  hdr?: number;
}

export class Sticker {
  readonly id: string | null;
  readonly state: 'idle' | 'peel' | 'held' | 'fly';
  /** Centre in document px. */
  readonly x: number;
  readonly y: number;
  /** Offset from home: [dx, dy, extra rotation in degrees], then where it was dropped, as in `offset` of add(). */
  readonly offset: [number, number, number] | [number, number, number, string, number, number];
  setImage(image: StickerOptions['image']): void;
}

export class StickerEngine {
  constructor(options?: EngineOptions);
  /** False when WebGL2 is unavailable; nothing is drawn and add() must not be called. */
  readonly ok: boolean;
  readonly stickers: Sticker[];
  readonly opts: Required<EngineOptions>;
  onHover: ((sticker: Sticker | null) => void) | null;
  /** Called after a visitor moves a sticker. */
  onChange: ((sticker: Sticker) => void) | null;
  add(options: StickerOptions): Sticker;
  remove(sticker: Sticker): void;
  /** Fly one sticker, or all of them, back home. */
  reset(sticker?: Sticker): void;
  /** Tip every sticker back and separate its layers. */
  setExploded(on: boolean): void;
  /**
   * Upload a frame for the mirror finish. Call again when a video or canvas changes,
   * or pass null to restore the built-in reflection. Returns false if the frame
   * could not be uploaded. The caller owns playback, permissions and cleanup.
   */
  setMirrorSource(source: MirrorSource | null, options?: MirrorSourceOptions): boolean;
  /** Ask for a redraw, e.g. after changing `opts.shadow`. */
  invalidate(): void;
  destroy(): void;
}
