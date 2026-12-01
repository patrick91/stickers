// Filler artwork for the demo, drawn with the 2D canvas API and exported to PNG.
const INK = '#17161c';
const DISPLAY = '"Archivo Black", "Arial Black", Impact, sans-serif';
const MARKER = '"Permanent Marker", "Marker Felt", cursive';
const MONO = '"IBM Plex Mono", ui-monospace, Menlo, monospace';
function art(w, h, draw) {
  const k = 3, c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  const g = c.getContext('2d'); g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g); return c;
}
function poly(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
function spaced(g, text, x, y, gap) {
  const widths = [...text].map((ch) => g.measureText(ch).width);
  let cx = x - (widths.reduce((a, b) => a + b, 0) + gap * (text.length - 1)) / 2;
  g.textAlign = 'left'; [...text].forEach((ch, i) => { g.fillText(ch, cx, y); cx += widths[i] + gap; }); g.textAlign = 'center';
}
function arcText(g, text, cx, cy, r, mid, gap, flip) {
  const widths = [...text].map((ch) => g.measureText(ch).width + gap), dir = flip ? -1 : 1;
  let a = mid - dir * widths.reduce((x, y) => x + y, 0) / r / 2;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  [...text].forEach((ch, i) => { const half = widths[i] / r / 2; a += dir * half;
    g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a + dir * Math.PI / 2); g.fillText(ch, 0, 0); g.restore(); a += dir * half; });
  g.restore();
}
const ART = {
  'patrick-wtf': () => drawWordmark('"Titan One"', { a: ['#fffaf0', '#ffe6bd'], b: ['#ff3d8b', '#ff7a1a'] }, 2),
  bolt: () => art(162, 270, (g) => {
    poly(g, [[58, 12], [134, 12], [98, 106], [150, 106], [44, 258], [70, 150], [12, 150]]);
    g.lineWidth = 13; g.strokeStyle = INK; g.stroke();
    const f = g.createLinearGradient(0, 10, 0, 260); f.addColorStop(0, '#ffe566'); f.addColorStop(1, '#ffae12');
    g.fillStyle = f; g.fill();
    g.beginPath(); g.moveTo(66, 30); g.lineTo(36, 132); g.lineWidth = 7; g.strokeStyle = 'rgba(255,255,255,.6)'; g.stroke();
  }),
  planet: () => art(280, 200, (g) => {
    const ring = (front) => { g.save(); g.translate(140, 100); g.rotate(-0.28);
      if (front) { g.beginPath(); g.rect(-160, 0, 320, 80); g.clip(); }
      g.beginPath(); g.ellipse(0, 0, 122, 30, 0, 0, 7); g.lineWidth = 21; g.strokeStyle = INK; g.stroke(); g.lineWidth = 9; g.strokeStyle = '#fff1a8'; g.stroke(); g.restore(); };
    ring(false);
    g.save(); g.beginPath(); g.arc(140, 100, 64, 0, 7);
    const f = g.createLinearGradient(90, 40, 190, 160); f.addColorStop(0, '#cdb9ff'); f.addColorStop(1, '#ff9ed8');
    g.fillStyle = f; g.fill(); g.clip(); g.translate(140, 100); g.rotate(-0.28);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(-80, -42, 160, 13); g.fillRect(-80, 30, 160, 9);
    g.fillStyle = 'rgba(120,80,220,.32)'; g.fillRect(-80, -20, 160, 9); g.fillRect(-80, 46, 160, 12); g.restore();
    g.beginPath(); g.arc(140, 100, 64, 0, 7); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
    ring(true);
    g.beginPath(); g.arc(140, 100, 48, 1.05 * Math.PI, 1.4 * Math.PI); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke();
  }),
  hello: () => art(280, 186, (g) => {
    rrect(g, 2, 2, 276, 182, 20); g.fillStyle = '#e5383b'; g.fill();
    rrect(g, 14, 80, 252, 92, 9); g.fillStyle = '#fffdf7'; g.fill();
    g.textAlign = 'center'; g.fillStyle = '#fffdf7';
    g.font = '42px ' + DISPLAY; spaced(g, 'HELLO', 140, 48, 3);
    g.font = '600 13px ' + MONO; spaced(g, 'MY NAME IS', 140, 68, 2.6);
    g.save(); g.translate(140, 145); g.rotate(-0.06); g.fillStyle = INK; g.font = '54px ' + MARKER; g.fillText('Patrick', 0, 0); g.restore();
  }),
  floppy: () => art(200, 210, (g) => {
    g.beginPath(); g.moveTo(18, 8); g.lineTo(156, 8); g.lineTo(192, 44); g.arcTo(192, 202, 180, 202, 12); g.arcTo(8, 202, 8, 190, 12); g.arcTo(8, 8, 20, 8, 12); g.closePath();
    g.fillStyle = '#3567f4'; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke();
    g.fillStyle = '#c6ccd6'; g.fillRect(58, 10, 84, 56); g.lineWidth = 6; g.strokeRect(58, 10, 84, 56);
    rrect(g, 112, 20, 17, 36, 3); g.fillStyle = INK; g.fill();
    rrect(g, 34, 98, 132, 104, [8, 8, 0, 0]); g.fillStyle = '#fffdf7'; g.fill(); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(23,22,28,.22)';
    for (const y of [150, 168, 186]) { g.beginPath(); g.moveTo(48, y); g.lineTo(152, y); g.stroke(); }
    g.save(); g.translate(100, 138); g.rotate(-0.05); g.textAlign = 'center'; g.fillStyle = '#e5383b'; g.font = '27px ' + MARKER; g.fillText('ctrl + S', 0, 0); g.restore();
    rrect(g, 18, 176, 9, 14, 2); g.fillStyle = INK; g.fill();
  }),
  seal: () => art(220, 220, (g) => {
    g.beginPath(); for (let i = 0; i <= 240; i++) { const a = i / 240 * Math.PI * 2, r = 100 + 5 * Math.cos(a * 22); g.lineTo(110 + Math.cos(a) * r, 110 + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#14213d'; g.fill();
    g.strokeStyle = '#fca311'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(110, 110, 87, 0, 7); g.stroke(); g.beginPath(); g.arc(110, 110, 52, 0, 7); g.stroke();
    g.fillStyle = '#fffdf5'; g.font = '14.5px ' + DISPLAY; arcText(g, 'WORKS ON MY MACHINE', 110, 110, 70, -Math.PI / 2, 2.6, false);
    g.fillStyle = '#fca311'; g.font = '600 11.5px ' + MONO; arcText(g, '★ CERTIFIED ★', 110, 110, 70, Math.PI / 2, 3, true);
    g.beginPath(); g.moveTo(84, 111); g.lineTo(102, 130); g.lineTo(138, 88); g.lineWidth = 14; g.strokeStyle = '#fca311'; g.stroke();
  }),
};
