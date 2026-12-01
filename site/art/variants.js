// Variants of the patrick.wtf sticker. Uses art(), rrect(), poly(), INK, DISPLAY, MARKER, MONO from art.js.

// Chunky outlined lettering with a block shadow. rows: [{ size, dx, parts: [{ t, stops }] }]
function chunky(spec, scale) {
  const pad = spec.pad ?? 34, depth = spec.depth ?? 9, gap = spec.gap ?? 0;
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  const prep = (size) => { g.font = `${size}px ${spec.font}`; g.letterSpacing = (spec.track ?? 2) + 'px'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineCap = 'round'; };
  const rows = []; let W = 0, y = pad;
  for (const row of spec.rows) {
    prep(row.size);
    const parts = row.parts.map((p) => Object.assign({ w: g.measureText(p.t).width }, p));
    const m = g.measureText(row.parts.map((p) => p.t).join(''));
    const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent, w = parts.reduce((a, p) => a + p.w, 0);
    rows.push({ row, parts, asc, desc, base: y + asc });
    y += asc + desc + gap; W = Math.max(W, w + (row.dx || 0));
  }
  W += pad * 2 + depth; const H = y - gap + pad + depth;
  c.width = Math.ceil(W * scale); c.height = Math.ceil(H * scale);
  g = c.getContext('2d'); g.scale(scale, scale);
  const each = (fn) => rows.forEach((r) => { prep(r.row.size); let x = pad + (r.row.dx || 0); r.parts.forEach((p) => { fn(p, x, r); x += p.w; }); });
  // one row at a time, so a lower row sits cleanly in front of the one above it
  for (const only of rows) {
    const row = (fn) => each((p, x, r) => { if (r === only) fn(p, x, r); });
    g.strokeStyle = INK; g.fillStyle = INK;
    g.lineWidth = spec.under ?? 20; for (let i = depth; i >= 0; i--) row((p, x, r) => g.strokeText(p.t, x + i * 0.75, r.base + i));
    g.lineWidth = spec.outline ?? 15; row((p, x, r) => g.strokeText(p.t, x, r.base));
    row((p, x, r) => {
      const f = g.createLinearGradient(0, r.base - r.asc, 0, r.base + r.desc);
      p.stops.forEach((s, i) => f.addColorStop(i / (p.stops.length - 1), s));
      g.fillStyle = f; g.fillText(p.t, x, r.base);
    });
  }
  return c;
}
function widthOf(font, size, text, track) { const g = document.createElement('canvas').getContext('2d'); g.font = `${size}px ${font}`; g.letterSpacing = (track ?? 2) + 'px'; return g.measureText(text).width; }

const CREAM = ['#fffaf0', '#ffe6bd'], BERRY = ['#ff3d8b', '#ff7a1a'], SUN = ['#ffe566', '#ffae12'], PINK = ['#ff78b6', '#f0318a'], FOIL = ['#ffffff', '#ebe4ff'];

const VARIANTS = {
  // two lines, .wtf sized to sit under "atrick" so the p's tail has room
  'patrick-wtf-stacked': () => {
    const font = '"Titan One"', s1 = 104, dx = 74;
    const s2 = s1 * (widthOf(font, s1, 'patrick') - dx) / widthOf(font, s1, '.wtf');
    return chunky({ font, gap: -26, rows: [{ size: s1, parts: [{ t: 'patrick', stops: SUN }] }, { size: s2, dx, parts: [{ t: '.wtf', stops: PINK }] }] }, 2);
  },

  // comic-book burst
  'patrick-wtf-burst': () => art(400, 310, (g) => {
    const cx = 198, cy = 152, n = 15, pts = [];
    for (let i = 0; i < n * 2; i++) {
      const a = i / (n * 2) * Math.PI * 2 - 0.25, odd = i % 2;
      const k = 1 + 0.09 * Math.sin(i * 2.3) + (odd ? 0 : 0.05 * Math.cos(i * 1.1));
      pts.push([cx + Math.cos(a) * (odd ? 142 : 186) * k, cy + Math.sin(a) * (odd ? 104 : 138) * k]);
    }
    g.save(); g.translate(6, 8); poly(g, pts); g.fillStyle = INK; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); g.restore();
    poly(g, pts);
    const f = g.createRadialGradient(cx - 40, cy - 50, 20, cx, cy, 190); f.addColorStop(0, '#fff07a'); f.addColorStop(1, '#ffc21a');
    g.fillStyle = f; g.fill();
    g.save(); g.clip();                                   // halftone, fading up from the lower right
    g.fillStyle = '#ff8a1f';
    for (let y = 0; y < 310; y += 13) for (let x = (y / 13 % 2) * 6.5; x < 400; x += 13) {
      const t = (x / 400) * 0.55 + (y / 310) * 0.75 - 0.55;
      if (t > 0) { g.beginPath(); g.arc(x, y, Math.min(5.6, t * 9), 0, 7); g.fill(); }
    }
    g.restore();
    poly(g, pts); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.save(); g.translate(cx, cy); g.rotate(-0.1);
    g.font = '60px Bangers, ' + DISPLAY; g.fillStyle = INK; g.letterSpacing = '3px'; g.fillText('PATRICK', -6, -32);
    g.font = '128px Bangers, ' + DISPLAY; g.letterSpacing = '4px';
    g.lineWidth = 16; g.strokeStyle = INK; for (let i = 7; i >= 0; i--) g.strokeText('.WTF', 2 + i * 0.8, 74 + i);
    const r = g.createLinearGradient(0, -20, 0, 78); r.addColorStop(0, '#ff6a5b'); r.addColorStop(1, '#e3173f');
    g.fillStyle = r; g.fillText('.WTF', 2, 74);
    g.restore();
  }),

  // the conference name tag, filled in by hand
  'patrick-wtf-nametag': () => art(280, 186, (g) => {
    rrect(g, 2, 2, 276, 182, 20); g.fillStyle = '#e5383b'; g.fill();
    rrect(g, 14, 80, 252, 92, 9); g.fillStyle = '#fffdf7'; g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fffdf7';
    g.font = '42px ' + DISPLAY; spaced(g, 'HELLO', 140, 48, 3);
    g.font = '600 13px ' + MONO; spaced(g, 'MY NAME IS', 140, 68, 2.6);
    g.save(); g.translate(140, 141); g.rotate(-0.045); g.fillStyle = INK;
    let size = 46; g.font = size + 'px ' + MARKER;
    const w = g.measureText('patrick.wtf').width; if (w > 226) { size *= 226 / w; g.font = size + 'px ' + MARKER; }
    g.fillText('patrick.wtf', 0, 0); g.restore();
  }),

  // a shell prompt
  'patrick-wtf-terminal': () => art(404, 150, (g) => {
    rrect(g, 2, 2, 400, 146, 24);
    const f = g.createLinearGradient(0, 0, 0, 150); f.addColorStop(0, '#23262e'); f.addColorStop(1, '#14151a');
    g.fillStyle = f; g.fill();
    rrect(g, 3.5, 3.5, 397, 143, 22.5); g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.1)'; g.stroke();
    [['#ff6b63', 30], ['#ffc531', 52], ['#35cf5b', 74]].forEach(([c, x]) => { g.beginPath(); g.arc(x, 30, 6.5, 0, 7); g.fillStyle = c; g.fill(); });
    g.beginPath(); g.moveTo(30, 82); g.lineTo(46, 96); g.lineTo(30, 110); g.lineWidth = 7; g.strokeStyle = '#35cf5b'; g.stroke();
    g.font = '800 40px "JetBrains Mono", ' + MONO; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    let x = 64; g.fillStyle = '#f3f5f9'; g.fillText('patrick', x, 110); x += g.measureText('patrick').width;
    g.fillStyle = '#ff5c9a'; g.fillText('.wtf', x, 110); x += g.measureText('.wtf').width;
    g.fillStyle = '#f3f5f9'; g.fillRect(x + 8, 76, 20, 38);
  }),

  // white faces, made for the holographic finish
  'patrick-wtf-foil': () => chunky({ font: '"Bagel Fat One"', depth: 7, rows: [{ size: 118, parts: [{ t: 'patrick', stops: FOIL }, { t: '.wtf', stops: FOIL }] }] }, 2),
};
Object.assign(ART, VARIANTS);
