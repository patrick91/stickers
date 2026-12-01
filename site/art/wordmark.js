// Draws the original patrick.wtf wordmark (chunky lettering with a block shadow).
function drawWordmark(font, colours, scale) {
  const INK = '#17161c';
  const size = 112, pad = 34, depth = 9;
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  const setup = () => { g.font = `${size}px ${font}`; g.letterSpacing = (colours.track || 2) + 'px'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineCap = 'round'; };
  setup();
  const a = 'patrick', b = '.wtf';
  const wa = g.measureText(a).width, wb = g.measureText(b).width;
  const m = g.measureText(a + b);
  const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
  const W = wa + wb + pad * 2 + depth, H = asc + desc + pad * 2 + depth;
  c.width = Math.ceil(W * scale); c.height = Math.ceil(H * scale);
  g = c.getContext('2d'); g.scale(scale, scale); setup();
  const x = pad, y = pad + asc;
  const each = (fn) => { fn(a, x); fn(b, x + wa); };
  // block shadow
  g.fillStyle = INK; g.strokeStyle = INK; g.lineWidth = 20;
  for (let i = depth; i >= 0; i--) each((t, tx) => { g.strokeText(t, tx + i * 0.75, y + i); });
  // outline
  g.lineWidth = 15; each((t, tx) => g.strokeText(t, tx, y));
  // faces
  const grad = (stops) => { const f = g.createLinearGradient(0, y - asc, 0, y + desc); stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s)); return f; };
  g.fillStyle = grad(colours.a); g.fillText(a, x, y);
  g.fillStyle = grad(colours.b); g.fillText(b, x + wa, y);
  return c;
}
if (typeof module !== 'undefined') module.exports = drawWordmark;
