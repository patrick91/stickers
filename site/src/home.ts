/// <reference types="vite/client" />
// The home page arrives rendered (see prerender.mjs) and runs no React. Its stickers are
// <peel-sticker> elements, brought to life by the Web Components adapter; this wires up the rest.
import './components/lab.css';
import { defineStickerElements } from '@patrick91/stickers/web-components';

async function start() {
  const root = document.getElementById('root')!;
  // The dev server sends an empty root: render the same markup the build would have.
  if (import.meta.env.DEV && !root.hasChildNodes()) {
    const [{ createElement }, { renderToStaticMarkup }, { Lab }] = await Promise.all([
      import('react'), import('react-dom/server'), import('./components/Lab'),
    ]);
    root.innerHTML = renderToStaticMarkup(createElement(Lab));
  }

  const install = document.querySelector<HTMLElement>('.install')!;
  const copy = install.querySelector('button')!;
  let restore: ReturnType<typeof setTimeout> | undefined;
  copy.addEventListener('click', async () => {
    const command = install.querySelector('code > span:last-child')!;
    try {
      await navigator.clipboard.writeText(command.textContent!);
      copy.textContent = 'Copied';
    } catch {
      // No clipboard access: select the command so the browser's copy works.
      window.getSelection()?.selectAllChildren(command);
      copy.textContent = 'Selected';
    }
    clearTimeout(restore);
    restore = setTimeout(() => { copy.textContent = 'Copy'; }, 2000);
  });

  defineStickerElements();
  const engine = document.querySelector('peel-sticker-provider')?.engine;
  if (!engine) {
    delete document.documentElement.dataset.intro;
    return;
  }
  // With ?dial in the URL, a panel tunes how dragging feels.
  if (new URLSearchParams(location.search).has('dial')) import('./dial').then(({ dial }) => dial(engine));
  // On the dev server, a bar at the bottom plays, pauses and scrubs through the intro.
  if (import.meta.env.DEV) import('./scrub').then(({ scrub }) => scrub(() => intro(engine)));
  else if ('intro' in document.documentElement.dataset) {
    const run = intro(engine);
    const frame = (now: number) => { if (run.step(now)) requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }

  // shadows need to be heavier on the dark lid
  const shadow = () => {
    engine.opts.shadow = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shadow-strength')) || 0.55;
    engine.invalidate();
  };
  shadow();
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', shadow);
  new MutationObserver(shadow).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}

// Engine internals the intro uses. They aren't public API: it starts each sticker off the page
// through the positions persist would restore (the home page doesn't persist, so every visit starts
// from the layout), then has it follow a hidden stand-in element, its anchor, whose box it moves and
// sizes, until the sticker is back on the lid.
type Internals = { saved: Record<string, [number, number, number]>; active: unknown };
type Flyer = {
  id: string | null;
  readonly x: number; readonly y: number;
  state: string;
  baseRot: number;
  anchor: HTMLElement | null;
  ox: number; oy: number; rot: number;
  lift: number; liftV: number;
  age: number; // how far it has faded in, 0 to 1
  marked: boolean;
  contains?: () => boolean;
};
// Where a sticker is: its centre in document px, its width on screen, and how far it's turned from
// its own angle, in degrees.
type Pose = { x: number; y: number; w: number; r: number };
// inside: in the envelope with its top showing, by peek px. out: pulled straight out of it.
type Plan = { id: string; i: number; element: HTMLElement; w: number; h: number; peek: number; inside: Pose; out: Pose };
type Flight = { from: Pose; to: Pose | null; at: number; d: number }; // to null: home on the lid

// The intro's settings, in one place.
const TUNE = {
  letter: {
    x: 0,         // px right of its place
    y: 0,         // px below its place
    size: 1,      // width, relative to its usual width
    // Where there's room left of the laptop, it stands there, beside the lid's lower half.
    tilt: 8,      // degrees, clockwise
    // Otherwise it peeks in from the window's left edge, under the lid, turned further.
    peekTilt: 22, // degrees, clockwise
    peek: 0.55,   // how much of its width shows
    phonePeek: 0.35, // the same, in windows under 600 px wide
  },
  speed: 0.6, // how fast the hand works: 2 is twice as fast
  hand: 0.15, // the hand's width, as a fraction of the lid's (90 to 190 px)
  hands: 4,   // how many hands share the work, each taking the next sticker when it's free
};
// Seconds for the hand's first trip. Each trip after takes SPEEDUP of the last, down to SPEEDUP_MIN.
const TIMES = { delay: 0.15, reach: 0.13, pull: 0.1, carry: 0.22, press: 0.05 };
// The hands' pictures, one per hand in turn: Fluent Emoji's Palm Down Hand in three skins.
const HANDS = ['/hand.png', '/hand-medium-dark.png', '/hand-light.png', '/hand-medium.png'];
const SPEEDUP = 0.85, SPEEDUP_MIN = 0.75;
// The same tilts on every replay within a visit, so scrubbing back shows what played before.
const SEED = Math.random() * 1000;
const random = (i: number) => { const x = Math.sin(i * 12.9898 + SEED) * 43758.5453; return x - Math.floor(x); };
const PARK: [number, number, number] = [-100000, 0, 0]; // off the page, until it's put in the envelope

// The page opens with an envelope under the left of the lid, out of sight until the visitor
// scrolls, holding the lid's stickers, shrunk where they must be to fit inside it. Once they're all
// in, a few hands take them out one at a time each, left to right, and press each one down where it
// belongs, a little faster each time. Until then they can't be grabbed.
// Its caller moves it on with step(now), in ms, until that returns false; stop() ends it at once,
// with every sticker back home.
function intro(engine: NonNullable<HTMLElementTagNameMap['peel-sticker-provider']['engine']>) {
  const { saved } = engine as unknown as Internals;
  const { letter } = TUNE;
  const residue = engine.opts.residue;
  engine.opts.residue = 0; // no marks at the empty spots while the stickers are away

  const lid = document.querySelector<HTMLElement>('.lid')!;
  const box = lid.getBoundingClientRect();
  const text = document.querySelector('.lede')!.getBoundingClientRect();
  // Its turned width, W across and 0.62 W high, is W * spread.
  const spread = (deg: number) => Math.cos(deg * Math.PI / 180) + 0.62 * Math.abs(Math.sin(deg * Math.PI / 180));
  // Beside the lid when the room left of it fits a letter at least 260 px wide, all of it in view.
  const side = Math.min(420, (box.left - 32) / spread(letter.tilt));
  const beside = side >= 260;
  const deg = beside ? letter.tilt : letter.peekTilt, tilt = deg * Math.PI / 180;
  const W = Math.round((beside ? side : Math.max(Math.min(240, innerWidth * 0.4), Math.min(box.width * 0.3, 380))) * letter.size);
  const H = Math.round(W * 0.62), flap = Math.round(H * 0.6), m = 12;
  const reach = W / 2 * Math.cos(tilt) + H / 2 * Math.abs(Math.sin(tilt)); // from its middle to its far corners, across
  // Its middle: beside the lid, its corners 16 px from it and its bottom level with the lid's; or
  // under the lid, out past the window's left edge by all but `peek` of it, its open flap reaching
  // up over the lid's bottom edge, behind the stickers.
  const cx = scrollX + letter.x + (beside ? box.left - 16 - reach : reach * (2 * (innerWidth < 600 ? letter.phonePeek : letter.peek) - 1));
  const cy = scrollY + letter.y + (beside ? box.bottom - H / 2 - 24 : box.bottom + flap * 0.35 + H / 2);
  const env = envelope(cx - W / 2, cy - H / 2, W, H, flap, deg);
  // The stickers go only where the letter shows: right of the window's left edge, along its mouth.
  const u0 = Math.max(m, Math.min(W / 2, (scrollX + 24 - cx - H / 2 * Math.sin(tilt)) / Math.cos(tilt) + W / 2));
  const room = W - m - u0;

  // Spread across the envelope in the order the hands take them, left to right, each at its own
  // angle and height. One too big to fit is shrunk: no wider than the envelope, and deep enough in
  // it that its bottom stays inside.
  // They're taken from each quarter of the lid in turn, top left, bottom right, top right, bottom
  // left, in no order within a quarter, so the hands fill it all at once rather than left to right.
  const quarters: { element: HTMLElement; r: DOMRect }[][] = [[], [], [], []];
  for (const element of lid.querySelectorAll<HTMLElement>('peel-sticker')) {
    const r = element.getBoundingClientRect();
    const right = r.left + r.width / 2 > box.left + box.width / 2, low = r.top + r.height / 2 > box.top + box.height / 2;
    quarters[right ? (low ? 1 : 2) : (low ? 3 : 0)].push({ element, r });
  }
  quarters.forEach((q, j) => {
    for (let i = 0; i < q.length; i++) {
      const k = i + Math.floor(random(100 * (j + 1) + i) * (q.length - i));
      [q[i], q[k]] = [q[k], q[i]];
    }
  });
  const found: { element: HTMLElement; r: DOMRect }[] = [];
  const total = quarters.reduce((n, q) => n + q.length, 0);
  for (let i = 0; found.length < total; i++) for (const q of quarters) if (q[i]) found.push(q[i]);
  const plans = found.map(({ element, r }, i): Plan => {
    const spin = (random(i) - 0.5) * 16;
    const a = ((Number(element.getAttribute('rotate')) || 0) + spin) * Math.PI / 180;
    const c = Math.abs(Math.cos(a)), n = Math.abs(Math.sin(a));
    const k = Math.min(1, room / (c * r.width + n * r.height), (H - m) / (0.6 * (n * r.width + c * r.height)));
    const wide = (c * r.width + n * r.height) * k, tall = (n * r.width + c * r.height) * k;
    const peek = Math.max(tall - (H - m), Math.min(tall * (0.25 + 0.08 * (i % 3)), 26 + 12 * (i % 3)));
    const f = found.length > 1 ? i / (found.length - 1) : 0.5;
    const u = u0 + wide / 2 + f * (room - wide), v = tall / 2 - peek; // centre, in the envelope's frame
    const pose = (at: { x: number; y: number }): Pose => ({ ...at, w: r.width * k, r: spin + deg });
    return {
      id: element.getAttribute('sticker-id')!, i, element, w: r.width, h: r.height, peek,
      inside: pose(env.toWorld(u, v)),
      out: pose(env.toWorld(u, v - (tall - peek) - 12)),
    };
  });
  for (const p of plans) saved[p.id] = PARK;
  const byId = new Map(plans.map((p) => [p.id, p]));
  const home = (p: Plan): Pose => {
    const r = p.element.getBoundingClientRect();
    return { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY, w: r.width, r: 0 };
  };

  // The stand-ins. The engine puts a sticker at the centre of its anchor, scaled to its width.
  const stand = new Map<Flyer, { el: HTMLElement; pose: Pose; p: Plan }>();
  const put = (s: Flyer, pose: Pose) => {
    const st = stand.get(s)!;
    st.pose = pose;
    st.el.style.cssText = `position: absolute; visibility: hidden; pointer-events: none; height: 0; left: ${pose.x - pose.w / 2}px; top: ${pose.y}px; width: ${pose.w}px;`;
    s.ox = s.oy = 0; s.rot = s.baseRot + pose.r * Math.PI / 180;
  };
  const attach = (s: Flyer, p: Plan) => {
    const el = document.createElement('div');
    document.body.append(el);
    stand.set(s, { el, pose: p.inside, p });
    put(s, p.inside);
    s.anchor = el;
    s.contains = () => false; // can't be grabbed until it's on the lid
  };
  const release = (s: Flyer) => {
    const st = stand.get(s)!;
    s.anchor = st.p.element; s.ox = s.oy = 0; s.rot = s.baseRot; s.marked = true;
    delete s.contains;
    st.el.remove();
    stand.delete(s);
  };
  const where = (s: Flyer, p: Plan) => stand.get(s)?.pose ?? home(p);

  const flights = new Map<Flyer, Flight>();
  const fly = (s: Flyer, to: Pose | null, d: number) => flights.set(s, { from: where(s, stand.get(s)!.p), to, at: clock, d });
  const stickers = new Map<string, Flyer>();
  const taken: Flyer[] = []; // out of the envelope, in the order the hand took them
  const ready: Job[] = []; // in the envelope, waiting for a hand, in the order they're taken
  // Each hand starts a moment after the one before, from its own spot above the envelope: every
  // other one mirrored, reaching in from the right, and each with its own skin.
  const hands = Array.from({ length: TUNE.hands }, (_, j) => placer(
    box, env.toWorld(j % 2 ? W - m - 30 - 50 * (j >> 1) : u0 + 30 + 50 * (j >> 1), -40 - 30 * j), ready, 0.12 * j,
    HANDS[j % HANDS.length], j % 2 === 1,
    fly, (s) => flights.has(s), (s) => taken.push(s), where));
  // The engine draws engine.stickers in order, the last on top. In the envelope the next one out is
  // on top, and each one taken out goes above them all, so the lid ends up stacked in that order.
  const layer = () => {
    const all = engine.stickers as unknown as Flyer[];
    const inside = [...stickers.values()].filter((s) => !taken.includes(s)).sort((a, b) => byId.get(b.id!)!.i - byId.get(a.id!)!.i);
    const rest = all.filter((s) => !stickers.has(s.id ?? '') || stickers.get(s.id!) !== s);
    // A sticker someone is dragging stays on top of them all.
    const held = (engine as unknown as Internals).active as Flyer | null;
    all.splice(0, all.length, ...[...rest, ...inside, ...taken].filter((s) => s !== held), ...(held ? [held] : []));
  };
  let begin = 0, clock = 0;
  let go = 0; // when they're all in the envelope
  const admit = (s: Flyer, p: Plan) => {
    delete saved[p.id];
    attach(s, p);
    s.age = 1; s.lift = 0; s.liftV = 0; // already in the envelope: no fading in or dropping onto the page
    ready.push({ s, p });
    ready.sort((a, b) => a.p.i - b.p.i);
  };

  const step = (now: number) => {
    begin ||= now; clock = now;
    for (const s of engine.stickers as unknown as Flyer[]) {
      const p = s.id ? byId.get(s.id) : undefined;
      if (!p || stickers.has(p.id)) continue;
      stickers.set(p.id, s);
      if (go) admit(s, p);
    }
    // Once every sticker has loaded, or after 4 s with the ones that have, the envelope shows with
    // them all in it at once, none fading in. Until then they wait off the page.
    if (!go && (stickers.size === plans.length || now - begin > 4000)) {
      go = now;
      for (const [id, s] of stickers) admit(s, byId.get(id)!);
      env.show();
      delete document.documentElement.dataset.intro;
    }
    for (const [s, f] of flights) {
      const to = f.to ?? home(stand.get(s)!.p);
      const t = Math.min(1, (now - f.at) / (1000 * f.d)), e = t * t * (3 - 2 * t);
      const mix = (k: keyof Pose) => f.from[k] + (to[k] - f.from[k]) * e;
      put(s, { x: mix('x'), y: mix('y'), w: mix('w'), r: mix('r') });
      if (!f.to && t < 0.8) { s.lift = engine.opts.liftHeight; s.liftV = 0; } // then the engine sets it down
      if (t >= 1) {
        flights.delete(s);
        if (!f.to) release(s); // on the lid: its own element anchors it again
      }
    }
    const placing = go && now > go + 1000 * TIMES.delay / TUNE.speed ? hands.map((hand) => hand.step(now)).some(Boolean) : true;
    layer();
    engine.invalidate();
    const missing = stickers.size < plans.length && now - begin < 8000;
    if ((missing || placing || flights.size) && now - begin < 20000) return true;
    finish();
    return false;
  };
  let done = false;
  const finish = (now = false) => {
    done = true;
    for (const hand of hands) hand.remove(now);
    env.remove(now);
    flights.clear();
    for (const p of plans) { const s = stickers.get(p.id); if (s && !taken.includes(s)) taken.push(s); }
    layer();
    for (const s of [...stand.keys()]) release(s);
    for (const p of plans) delete saved[p.id];
    engine.opts.residue = residue;
    delete document.documentElement.dataset.intro;
    engine.invalidate();
  };
  return { step, stop: () => { if (!done) finish(true); } };
}

// A hand: it pinches one sticker at a time by the part showing out of the envelope, pulls it
// straight out, carries it home and presses it down, then reaches for the next.
type Job = { s: Flyer; p: Plan };
// ready: the queue the hands share. delay: seconds before this hand starts. mirrored: a left hand,
// which grips the top right instead.
function placer(
  lid: DOMRect, rest: { x: number; y: number }, ready: Job[], delay: number, src: string, mirrored: boolean,
  fly: (s: Flyer, to: Pose | null, d: number) => void, flying: (s: Flyer) => boolean,
  take: (s: Flyer) => void, where: (s: Flyer, p: Plan) => Pose,
) {
  const size = Math.min(190, Math.max(90, lid.width * TUNE.hand));
  const el = document.createElement('img');
  el.src = src;
  el.alt = '';
  el.width = el.height = size;
  // Above the sticker canvas (z-index 30) and the envelope, below the header and theme switch (40).
  el.style.cssText = 'position: absolute; z-index: 35; left: 0; top: 0; pointer-events: none; transform-origin: 93% 51%; will-change: transform; opacity: 0; transition: opacity 0.2s;';
  document.body.append(el);
  let at = rest;
  // Fingertips are at (93%, 51%) of the emoji, the transform's origin, so mirroring keeps them there.
  const pose = (x: number, y: number, scale = 1) =>
    `translate(${x - 0.93 * size}px, ${y - 0.51 * size}px) scale(${mirrored ? -scale : scale}, ${scale})`;
  const put = (x: number, y: number, scale = 1) => {
    at = { x, y };
    el.style.transform = pose(x, y, scale);
  };
  // Once there's nothing left for it, it lifts off the lid and draws back the way its wrist points,
  // fading as it goes.
  let leaving: Animation | undefined;
  const leave = () => {
    const back = mirrored ? 1 : -1;
    leaving = el.animate(
      [{ transform: el.style.transform, opacity: el.style.opacity || 0 },
        { transform: pose(at.x + back * size * 0.9, at.y - size * 0.5, 1.1), opacity: 0 }],
      { duration: 450, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' });
  };
  put(rest.x, rest.y);
  // Near the sticker's top left (or right), however it's turned: in the envelope, on the part that shows.
  const grip = (s: Flyer, p: Plan) => {
    const pose = where(s, p), k = pose.w / p.w;
    const c = Math.abs(Math.cos(s.rot)), n = Math.abs(Math.sin(s.rot));
    const across = k * (c * p.w + n * p.h) / 2, down = k * (n * p.w + c * p.h) / 2;
    return { x: pose.x + (mirrored ? 0.4 : -0.4) * across, y: pose.y - down + p.peek / 2 };
  };
  const ease = (t: number) => t * t * (3 - 2 * t);

  let job: Job | undefined;
  let phase: 'wait' | 'reach' | 'pull' | 'carry' | 'press' = 'wait';
  let since = 0, from = at, count = 0, begun = 0;

  return {
    /** Moves the hand; false once it has nothing left to do. */
    step(now: number) {
      if (leaving) return false;
      begun ||= now;
      if (phase === 'wait' && now - begun < 1000 * delay / TUNE.speed) return true;
      // Each trip is a little quicker than the last.
      const q = Math.max(SPEEDUP_MIN, Math.pow(SPEEDUP, count)) / TUNE.speed;
      if (phase === 'wait') {
        job = ready.shift();
        if (!job) { leave(); return false; }
        phase = 'reach'; since = now; from = at;
        el.style.opacity = '1';
      }
      const { s, p } = job!;
      if (phase === 'reach') {
        const k = Math.min(1, (now - since) / (1000 * TIMES.reach * q)), e = ease(k), g = grip(s, p);
        put(from.x + (g.x - from.x) * e, from.y + (g.y - from.y) * e);
        if (k >= 1) { take(s); fly(s, p.out, TIMES.pull * q); phase = 'pull'; }
      } else if (phase === 'pull' || phase === 'carry') {
        const g = grip(s, p);
        put(g.x, g.y);
        if (flying(s)) return true;
        if (phase === 'pull') { fly(s, null, TIMES.carry * q); phase = 'carry'; } else { phase = 'press'; since = now; from = g; }
      } else {
        const k = Math.min(1, (now - since) / (1000 * TIMES.press * q));
        put(from.x, from.y, 1 - 0.1 * Math.sin(Math.PI * k));
        if (k >= 1) { phase = 'wait'; count++; }
      }
      return true;
    },
    remove(now = false) {
      if (now) return el.remove();
      if (leaving) return void leaving.finished.then(() => el.remove(), () => el.remove());
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 250);
    },
  };
}

// A white envelope, open, its front's top-left corner at (left, top) in document px, w by h, turned
// by tilt degrees about its middle: its flap stands open above it and the front's top edge dips to
// a V in the middle. Its back is under the sticker canvas (z-index 30) and its front over it, so a
// sticker in it shows only above the front. It's hidden until show(), and fades once it's empty.
function envelope(left: number, top: number, w: number, h: number, flap: number, tilt: number) {
  const part = (z: number, y: number, height: number, svg: string, filter = 'none') => {
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    // Both parts turn about the middle of the front.
    el.style.cssText = `position: absolute; z-index: ${z}; left: ${left}px; top: ${y}px; width: ${w}px; height: ${height}px; pointer-events: none; filter: ${filter}; transform-origin: ${w / 2}px ${top + h / 2 - y}px; transform: rotate(${tilt}deg); visibility: hidden;`;
    el.innerHTML = `<svg width="${w}" height="${height}" viewBox="0 0 ${w} ${height}" style="display: block">${svg}</svg>`;
    document.body.append(el);
    return el;
  };
  const edge = 'stroke="rgba(20, 24, 30, 0.12)" stroke-width="1" stroke-linejoin="round"';
  const v = h * 0.48; // how far the front's top edge dips in the middle
  const r = 8, band = Math.max(5, Math.round(w * 0.014)); // corner radius, airmail stripe width
  // The flap, its tip rounded: points a short way along each edge from the tip.
  const tip = (f: number) => [w / 2 - f * w / 2, 2 + f * (flap - 2)];
  const [lx, ly] = tip(0.07), [rx] = [w - lx];
  const front = `M0 0 L${w / 2} ${v} L${w} 0 L${w} ${h - r} Q${w} ${h} ${w - r} ${h} L${r} ${h} Q0 ${h} 0 ${h - r} Z`;
  // A red seal with a white star, which held the flap shut, on its tip.
  const sr = Math.min(20, w * 0.04), sx = w / 2, sy = 2 + flap * 0.24;
  const star = Array.from({ length: 10 }, (_, i) => {
    const d = i % 2 ? sr * 0.24 : sr * 0.55, a = -Math.PI / 2 + i * Math.PI / 5;
    return `${(sx + d * Math.cos(a)).toFixed(1)},${(sy + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  const parts = [
    // the back of the envelope, the same paper as the flap folded open above it, a little shaded inside
    part(29, top - flap, h + flap, `
      <defs>
        <linearGradient id="env-flap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" /><stop offset="1" stop-color="#e9eaeb" /></linearGradient>
        <linearGradient id="env-inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4e5e6" /><stop offset="0.6" stop-color="#f1f1f0" /></linearGradient>
      </defs>
      <path d="M1 ${flap} L${lx} ${ly} Q${w / 2} 2 ${rx} ${ly} L${w - 1} ${flap} Z" fill="url(#env-flap)" ${edge} />
      <rect x="0.5" y="${flap}" width="${w - 1}" height="${h - 0.5}" rx="${r}" fill="url(#env-inside)" ${edge} />
      <circle cx="${sx}" cy="${sy + 1.5}" r="${sr}" fill="rgba(60, 10, 12, 0.25)" />
      <circle cx="${sx}" cy="${sy}" r="${sr}" fill="#e5484d" />
      <circle cx="${sx}" cy="${sy}" r="${sr * 0.78}" fill="none" stroke="rgba(255, 255, 255, 0.55)" stroke-width="1" stroke-dasharray="2 2" />
      <polygon points="${star}" fill="#fff" />`,
      'drop-shadow(0 10px 18px rgba(10, 12, 16, 0.2))'),
    // the front, its top edge dipping to a V in the middle, so the stickers inside show through it:
    // paper with a little grain, the creases of its folds, and airmail stripes round the edge
    part(31, top, h, `
      <defs>
        <linearGradient id="env-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" /><stop offset="1" stop-color="#f0f0ee" /></linearGradient>
        <pattern id="env-air" width="${band * 5}" height="${band * 5}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="${band * 1.6}" height="${band * 5}" fill="#e5484d" /><rect x="${band * 2.5}" width="${band * 1.6}" height="${band * 5}" fill="#2f6fdb" />
        </pattern>
        <clipPath id="env-front"><path d="${front}" /></clipPath>
        <filter id="env-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.06 0" /></filter>
      </defs>
      <path d="${front}" fill="url(#env-paper)" />
      <g clip-path="url(#env-front)">
        <rect width="${w}" height="${h}" filter="url(#env-grain)" />
        <path d="M${band} ${h - band} L${w / 2} ${h * 0.58} L${w - band} ${h - band}" fill="none" stroke="rgba(20, 24, 30, 0.07)" stroke-width="1" />
        <rect width="${band}" height="${h}" fill="url(#env-air)" />
        <rect x="${w - band}" width="${band}" height="${h}" fill="url(#env-air)" />
        <rect y="${h - band}" width="${w}" height="${band}" fill="url(#env-air)" />
      </g>
      <path d="M0.5 0.5 L${w / 2} ${v} L${w - 0.5} 0.5" fill="none" stroke="#ffffff" stroke-width="1.5" />
      <path d="${front}" fill="none" ${edge} />`,
      'drop-shadow(0 -3px 5px rgba(10, 12, 16, 0.16))'),
  ];
  const a = tilt * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), cx = left + w / 2, cy = top + h / 2;
  return {
    /** A point given in the front's own frame, from its top-left corner, in document px. */
    toWorld(u: number, v: number) {
      const du = u - w / 2, dv = v - h / 2;
      return { x: cx + du * c - dv * n, y: cy + du * n + dv * c };
    },
    show() { parts.forEach((el) => { el.style.visibility = ''; }); },
    remove(now = false) {
      if (now) return parts.forEach((el) => el.remove());
      const fade = parts.map((el) => el.animate(
        [{ opacity: 1, transform: `rotate(${tilt}deg)` }, { opacity: 0, transform: `rotate(${tilt}deg) translateY(24px)` }],
        { duration: 350, easing: 'ease-in', fill: 'forwards' }));
      fade[0].finished.then(() => parts.forEach((el) => el.remove()));
    },
  };
}

start();
