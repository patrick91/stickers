import { StickerEngine } from './sticker-engine.js';
import { showRestoringStickers } from './restore.js';
import type { EngineOptions, Sticker, StickerOptions } from './sticker-engine.js';

/** Shared artwork props for the framework adapters. */
export interface StickerImageProps extends Pick<StickerOptions, 'id' | 'finish' | 'cut' | 'border' | 'fillHoles'> {
  /** Transparent artwork, served from the same origin or with CORS. */
  src: string;
  /**
   * Width in CSS px, which also sets the texture resolution. Without it, the sticker takes the width
   * CSS gives it, or the image's own width, and its space is unknown until the image loads.
   */
  width?: number;
  /** With width, reserves the sticker's space before the image loads. */
  height?: number;
  alt?: string;
  /** Initial rotation, in degrees. */
  rotate?: number;
  crossOrigin?: 'anonymous' | 'use-credentials';
}

export interface StickerMountOptions extends Omit<StickerOptions, 'image' | 'width'> {
  /** Texture width in CSS pixels. Defaults to the image's rendered or intrinsic width. */
  width?: number;
}

/** Create an engine in the browser, or return null if the canvas cannot be initialized. */
export function createStickerEngine(options?: EngineOptions): StickerEngine | null {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !document.body) return null;

  try {
    const engine = new StickerEngine(options);
    if (engine.ok) return engine;
    engine.destroy();
  } catch (error) {
    console.warn('[stickers] could not initialize the WebGL renderer', error);
  }
  showRestoringStickers();
  return null;
}

// Building a sticker's outline holds the main thread for a few milliseconds, more on a phone, so a
// page of artwork that loads at once would freeze it for hundreds. Once a task has spent BUILD_BUDGET
// on builds, the rest wait for the next task, and the page paints and answers input in between.
// Each image stays visible until its sticker replaces it.
const BUILD_BUDGET = 8;
type Build = { element: Element; run: () => void };
const builds: Build[] = [];
let spent = 0;
let channel: MessageChannel | undefined;

function schedule(build: Build) {
  if (builds.length || spent >= BUILD_BUDGET) builds.push(build);
  else run(build);
  nextTask();
}

function run(build: Build) {
  const start = performance.now();
  build.run();
  spent += performance.now() - start;
}

// Artwork arrives in whatever order the network sends it. Build what is on screen first, then the
// rest in the order it arrived.
function next(): Build {
  const i = builds.findIndex(({ element }) => {
    const r = element.getBoundingClientRect();
    return r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  });
  return builds.splice(Math.max(0, i), 1)[0];
}

function nextTask() {
  if (channel) return;
  // A message comes back in a task of its own, without the 4ms a chain of timeouts waits.
  channel = new MessageChannel();
  channel.port1.onmessage = () => {
    channel!.port1.close();
    channel = undefined;
    spent = 0;
    while (builds.length && spent < BUILD_BUDGET) run(next());
    if (builds.length) nextTask();
  };
  channel.port2.postMessage(null);
}

/**
 * Register an ordinary image, or an inline svg, after it loads. It stays in the layout and
 * accessibility tree, but becomes transparent while the canvas draws it. Dispose before removing the artwork.
 */
export function mountSticker(
  engine: StickerEngine | null,
  artwork: HTMLImageElement | SVGSVGElement,
  options: StickerMountOptions = {},
): () => void {
  if (!engine?.ok) return () => {};
  if (artwork.namespaceURI !== SVG_NS) return mountImage(engine, artwork as HTMLImageElement, artwork, options);

  // The engine draws images, so an inline svg is drawn from a copy of itself in an image of its own,
  // which a change to the svg's markup reloads.
  const svg = artwork as SVGSVGElement;
  const image = new Image();
  const dispose = mountImage(engine, image, svg, options);
  let src = '';
  const update = () => {
    const next = svgSource(svg);
    if (next !== src) image.src = src = next;
  };
  // Mounting changes the svg's own opacity, which the copy leaves out, so that doesn't reload it.
  const observer = new MutationObserver(update);
  observer.observe(svg, { subtree: true, childList: true, attributes: true, characterData: true });
  update();

  return () => {
    observer.disconnect();
    dispose();
  };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

// An svg in an image sees none of the page's CSS, so the copy takes the size and text colour
// (for currentColor) the svg has on the page, and none of the styles that place it there.
function svgSource(svg: SVGSVGElement): string {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  const style = getComputedStyle(svg);
  const box = svg.viewBox.baseVal;
  let width = parseFloat(style.width), height = parseFloat(style.height);
  if (!(width > 0 && height > 0) && box?.width > 0 && box.height > 0) ({ width, height } = box);
  if (width > 0 && height > 0) {
    copy.setAttribute('width', String(width));
    copy.setAttribute('height', String(height));
  }
  for (const name of ['width', 'height', 'transform', 'rotate', 'scale', 'translate', 'opacity']) copy.style.removeProperty(name);
  copy.style.color = style.color;
  return svgUrl(copy);
}

function svgUrl(svg: Element): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
}

// Only needed when drawImage skipped a loaded SVG. Size a private copy, leaving the responsive
// image in the page alone. Keep the copy in an image context, never in the document.
async function sizedSvg(image: HTMLImageElement, signal: AbortSignal) {
  const response = await fetch(image.currentSrc || image.src, {
    signal, credentials: image.crossOrigin === 'use-credentials' ? 'include' : 'same-origin',
  });
  const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement;
  if (!response.ok || svg.namespaceURI !== SVG_NS || svg.localName !== 'svg') throw new Error('Could not load SVG');
  svg.setAttribute('width', String(image.width));
  svg.setAttribute('height', String(image.height));
  const copy = new Image();
  copy.src = svgUrl(svg);
  await copy.decode();
  return copy;
}

// Draws image as a sticker each time it loads, in place of shown, which is the image itself or the
// inline svg it was made from.
function mountImage(
  engine: StickerEngine,
  image: HTMLImageElement,
  shown: HTMLElement | SVGElement,
  options: StickerMountOptions,
): () => void {
  let sticker: Sticker | undefined;
  let queued: Build | undefined;
  let retry: AbortController | undefined;
  const opacity = shown.style.opacity;
  const cancel = () => {
    retry?.abort();
    retry = undefined;
    if (!queued) return;
    const i = builds.indexOf(queued);
    if (i >= 0) builds.splice(i, 1);
    queued = undefined;
  };
  const remove = () => {
    cancel();
    if (!sticker) return;
    engine.remove(sticker);
    sticker = undefined;
    if (shown.style.opacity === '0') shown.style.opacity = opacity;
  };

  // An svg file without a width and height has no natural size in some browsers, such as Firefox; the
  // engine then draws it at the size the page lays it out.
  const ready = () => engine.ok && image.complete && !!(image.naturalWidth || image.width);

  const enqueue = (source: HTMLImageElement) => {
    if (queued || !ready()) return;
    queued = {
      element: shown,
      run: () => {
        queued = undefined;
        build(source);
      },
    };
    schedule(queued);
  };

  const load = () => {
    cancel();
    enqueue(image);
  };

  const failed = (error: unknown) => {
    remove();
    showRestoringStickers();
    console.warn('[stickers] could not mount artwork', shown === image ? image.currentSrc || image.src : shown, error);
  };

  const build = (source: HTMLImageElement) => {
    if (!ready()) return;
    try {
      if (sticker) {
        sticker.setImage(source);
      } else {
        sticker = engine.add({
          ...options,
          image: source,
          width: options.width ?? (image.width || image.naturalWidth),
          anchor: options.anchor === undefined ? shown : options.anchor,
        });
      }
      shown.style.opacity = '0';
    } catch (error) {
      if (source !== image || image.naturalWidth || !(error instanceof DOMException) || error.name !== 'InvalidStateError') return failed(error);
      retry = new AbortController();
      const { signal } = retry;
      sizedSvg(image, signal).then(
        copy => { if (!signal.aborted) enqueue(copy); },
        cause => { if (!signal.aborted) failed(cause); },
      );
    }
  };

  image.addEventListener('load', load);
  image.addEventListener('error', remove);
  load();

  return () => {
    image.removeEventListener('load', load);
    image.removeEventListener('error', remove);
    remove();
  };
}
