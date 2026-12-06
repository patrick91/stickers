import { createStickerEngine, mountSticker } from './index.js';
import type { EngineOptions, StickerCut, StickerEngine, StickerFinishName } from './index.js';

const PROVIDER_TAG = 'peel-sticker-provider';
const STICKER_TAG = 'peel-sticker';
// The artwork is an img, on its own or in a picture that offers it in other formats, or an inline svg.
const ARTWORK = ':scope > img, :scope > picture > img, :scope > svg';

export interface StickerProviderElement extends HTMLElement {
  /** Set before connecting the element. A persist attribute overrides options.persist. */
  options?: EngineOptions;
  readonly engine: StickerEngine | null;
  reset(): void;
  setExploded(on: boolean): void;
}

declare global {
  interface HTMLElementTagNameMap {
    'peel-sticker-provider': StickerProviderElement;
    'peel-sticker': HTMLElement;
  }
}

function numberAttribute(element: Element, name: string): number | undefined {
  const value = element.getAttribute(name);
  if (value === null || value.trim() === '') return;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function mountSlot(host: HTMLElement, css: string) {
  const document = host.ownerDocument;
  const style = document.createElement('style');
  style.textContent = css;
  const slot = document.createElement('slot');
  host.attachShadow({ mode: 'open' }).append(style, slot);
}

/** Register the two custom elements explicitly. Safe to import on the server and to call twice. */
export function defineStickerElements(): void {
  if (typeof customElements === 'undefined' || typeof HTMLElement === 'undefined') return;

  if (!customElements.get(PROVIDER_TAG)) {
    customElements.define(PROVIDER_TAG, class extends HTMLElement implements StickerProviderElement {
      declare options?: EngineOptions;
      #engine: StickerEngine | null = null;

      constructor() {
        super();
        mountSlot(this, ':host { display: contents; }');
      }

      connectedCallback() {
        const persist = this.getAttribute('persist');
        this.#engine = createStickerEngine(persist === null ? this.options : { ...this.options, persist });
      }

      disconnectedCallback() {
        this.#engine?.destroy();
        this.#engine = null;
      }

      get engine() { return this.#engine; }
      reset() { this.#engine?.reset(); }
      setExploded(on: boolean) { this.#engine?.setExploded(on); }
    });
  }

  if (!customElements.get(STICKER_TAG)) {
    customElements.define(STICKER_TAG, class extends HTMLElement {
      static observedAttributes = ['rotate', 'finish', 'cut', 'border', 'fill-holes', 'sticker-id'];

      #dispose?: () => void;
      #queued = false;
      #artwork: HTMLImageElement | SVGSVGElement | null = null;
      #observer = new MutationObserver(records => {
        const artwork = this.querySelector(ARTWORK);
        // Changing img inside the same picture doesn't fire slotchange. Edits *inside* the
        // same svg, on the other hand, are handled by mountSticker without replacing the sticker.
        if (artwork !== this.#artwork || records.some(r => r.type === 'attributes' && r.target === artwork)) this.#schedule();
      });

      constructor() {
        super();
        mountSlot(this, `
          :host {
            display: inline-block;
            width: var(--peel-width, auto);
            max-width: 100%;
            line-height: 0;
            user-select: none;
          }
          ::slotted(img), ::slotted(svg) {
            display: block;
            width: 100%;
            height: auto;
            pointer-events: none;
            transform: rotate(var(--peel-rotation, 0deg));
          }
          ::slotted(picture) { display: block; }
        `);
      }

      connectedCallback() {
        this.#observer.observe(this, { subtree: true, childList: true, attributeFilter: ['width'] });
        this.#schedule();
      }

      disconnectedCallback() {
        this.#observer.disconnect();
        this.#dispose?.();
        this.#dispose = undefined;
        this.#artwork = null;
      }

      attributeChangedCallback() {
        this.#schedule();
      }

      #schedule() {
        if (this.#queued || !this.isConnected) return;
        this.#queued = true;
        queueMicrotask(() => {
          this.#queued = false;
          if (this.isConnected) this.#mount();
        });
      }

      #mount() {
        this.#dispose?.();
        this.#dispose = undefined;
        const artwork = this.#artwork = this.querySelector<HTMLImageElement | SVGSVGElement>(ARTWORK);
        const widthAttr = artwork ? numberAttribute(artwork, 'width') : undefined;
        const width = widthAttr !== undefined && widthAttr > 0 ? widthAttr : undefined;
        if (width === undefined) this.style.removeProperty('--peel-width');
        else this.style.setProperty('--peel-width', `${width}px`);

        const rotation = numberAttribute(this, 'rotate') ?? 0;
        this.style.setProperty('--peel-rotation', `${rotation}deg`);
        const engine = this.closest(PROVIDER_TAG)?.engine ?? null;
        if (!artwork || !engine) return;

        const cut = this.getAttribute('cut');
        const border = numberAttribute(this, 'border');
        this.#dispose = mountSticker(engine, artwork, {
          anchor: this,
          width,
          rotation,
          finish: (this.getAttribute('finish') ?? undefined) as StickerFinishName | undefined,
          cut: cut !== null && ['contour', 'circle', 'rect', 'rounded'].includes(cut) ? cut as StickerCut : undefined,
          border: border === undefined ? undefined : Math.max(0, border),
          fillHoles: this.hasAttribute('fill-holes'),
          id: this.getAttribute('sticker-id') ?? undefined,
        });
      }
    });
  }
}
