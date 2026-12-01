// patrick.wtf after the International Typographic Style: one grotesque, a grid, red, black and paper white.
// Uses art() from art.js. Inter Tight stands in for Helvetica.
const RED = '#e2231a', BLACK = '#121212', PAPER = '#f5f2ea', GREY = '#8d8a84';
const GROT = '"Inter Tight", "Helvetica Neue", Helvetica, Arial, sans-serif';
function type(g, weight, size, track) { g.font = `${weight} ${size}px ${GROT}`; g.letterSpacing = (track || 0) + 'px'; g.textBaseline = 'alphabetic'; }
// set the font so `text` is exactly `width` wide; returns the size used
function fitType(g, text, weight, width, trackEm) {
  let size = 100;
  for (let i = 0; i < 3; i++) { type(g, weight, size, size * trackEm); size *= width / g.measureText(text).width; }
  type(g, weight, size, size * trackEm);
  return size;
}

const SWISS = {
  // red field, the name large and flush left at the foot, small matter on a four-column grid at the head
  'patrick-wtf-swiss-red': () => art(300, 400, (g) => {
    g.fillStyle = RED; g.fillRect(0, 0, 300, 400);
    g.textAlign = 'left'; g.fillStyle = '#fff';
    type(g, 600, 11.5, 0.1);
    g.fillText('patrick.wtf', 22, 36); g.fillText('a personal', 154, 36); g.fillText('website', 154, 50);
    g.fillRect(22, 66, 256, 1.5);
    const size = fitType(g, 'patrick', 900, 258, -0.022);
    g.fillText('patrick', 17, 372 - size * 0.86);
    g.fillStyle = BLACK; g.fillText('.wtf', 17, 372);
  }),

  // one letter, far too big for the sheet
  'patrick-wtf-swiss-p': () => art(300, 300, (g) => {
    g.fillStyle = BLACK; g.fillRect(0, 0, 300, 300);
    g.save(); g.beginPath(); g.rect(0, 0, 300, 300); g.clip();
    g.fillStyle = PAPER; type(g, 900, 372, 0); g.fillText('p', -27, 226);
    g.restore();
    g.beginPath(); g.arc(252, 206, 20, 0, 7); g.fillStyle = RED; g.fill();
    g.fillStyle = PAPER; type(g, 600, 11.5, 0.1); g.fillText('patrick', 236, 32); g.fillText('.wtf', 236, 46);
  }),

  // rings that thicken outwards and step round at both ends; one quadrant is left clear for the words
  'patrick-wtf-swiss-arcs': () => art(320, 320, (g) => {
    g.beginPath(); g.arc(160, 160, 158, 0, 7); g.fillStyle = PAPER; g.fill();
    g.strokeStyle = BLACK; g.lineCap = 'butt';
    let r = 20, w = 3;
    for (let i = 0; i < 7; i++) {
      const from = (4 + i * 10) * Math.PI / 180, to = (266 - (6 - i) * 10) * Math.PI / 180;
      g.beginPath(); g.arc(160, 160, r + w / 2, from, to); g.lineWidth = w; g.stroke();
      r += w + 5; w *= 1.5;
    }
    g.textAlign = 'left';
    g.fillStyle = RED; type(g, 700, 15, -0.1); g.fillText('patrick.wtf', 178, 84);
    g.fillStyle = BLACK; type(g, 500, 10.5, 0.1); g.fillText('a personal', 178, 100); g.fillText('website', 178, 113);
  }),

  // the whole address on the diagonal
  'patrick-wtf-swiss-diagonal': () => art(300, 300, (g) => {
    g.fillStyle = PAPER; g.fillRect(0, 0, 300, 300);
    g.save(); g.beginPath(); g.rect(0, 0, 300, 300); g.clip();
    g.translate(150, 150); g.rotate(-Math.PI / 4);
    const size = fitType(g, 'patrick.wtf', 900, 344, -0.02);
    const wa = g.measureText('patrick').width;
    g.fillStyle = BLACK; g.fillText('patrick', -172, size * 0.27);
    g.fillStyle = RED; g.fillText('.wtf', -172 + wa, size * 0.27);
    g.fillStyle = BLACK; g.fillRect(-230, -size * 0.27 - 46, 460, 12);
    g.restore();
    g.fillStyle = BLACK; type(g, 600, 10.5, 0.1); g.textAlign = 'left';
    g.fillText('patrick.wtf', 196, 262); g.fillStyle = GREY; g.fillText('a personal website', 196, 276);
  }),

  // dots that swell across a grid, one of them red; the words sit underneath
  'patrick-wtf-swiss-dots': () => art(300, 344, (g) => {
    g.fillStyle = PAPER; g.fillRect(0, 0, 300, 344);
    const n = 8, cell = 34, o = 31;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const t = (x + y) / (2 * n - 2);
      g.beginPath(); g.arc(o + x * cell, o + y * cell, 1.6 + 14.6 * t * t, 0, 7);
      g.fillStyle = x === 5 && y === 3 ? RED : BLACK; g.fill();
    }
    g.fillStyle = BLACK; g.fillRect(22, 300, 256, 1.5);
    type(g, 700, 13, -0.1); g.textAlign = 'left'; g.fillText('patrick.wtf', 22, 324);
    type(g, 500, 10.5, 0.1); g.textAlign = 'right'; g.fillStyle = GREY; g.fillText('a personal website', 278, 324);
  }),

  // the address stood on end, reading upwards, with the small matter in a column beside it
  'patrick-wtf-swiss-vertical': () => art(250, 400, (g) => {
    g.fillStyle = BLACK; g.fillRect(0, 0, 250, 400);
    g.save(); g.translate(0, 400); g.rotate(-Math.PI / 2);
    const size = fitType(g, 'patrick.wtf', 900, 358, -0.02);
    const wa = g.measureText('patrick').width, base = 28 + size * 0.74;
    g.textAlign = 'left'; g.fillStyle = PAPER; g.fillText('patrick', 20, base);
    g.fillStyle = RED; g.fillText('.wtf', 20 + wa, base);
    g.restore();
    g.fillStyle = PAPER; type(g, 600, 11.5, 0.1); g.textAlign = 'left'; g.fillText('patrick.wtf', 148, 36);
    g.fillStyle = GREY; g.fillText('a personal', 148, 52); g.fillText('website', 148, 66);
    g.fillStyle = RED; g.fillRect(148, 300, 80, 80);
  }),

  // wayfinding: a red field with an arrow, the address beside it
  'patrick-wtf-swiss-sign': () => art(424, 132, (g) => {
    g.fillStyle = PAPER; g.fillRect(0, 0, 424, 132);
    g.fillStyle = RED; g.fillRect(0, 0, 132, 132);
    g.strokeStyle = '#fff'; g.lineWidth = 15; g.lineCap = 'butt'; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(40, 92); g.lineTo(88, 44); g.stroke();
    g.beginPath(); g.moveTo(47, 40.5); g.lineTo(91.5, 40.5); g.lineTo(91.5, 85); g.stroke();
    g.textAlign = 'left'; g.fillStyle = BLACK;
    const size = fitType(g, 'patrick.wtf', 900, 250, -0.02);
    g.fillText('patrick.wtf', 152, 40 + size * 0.72);
    g.fillRect(154, 92, 250, 1.5);
    type(g, 500, 11, 0.1); g.fillText('a personal website', 154, 113);
  }),

  // nothing but the word, cut to its outline, with the full stop as a red disc
  'patrick-wtf-swiss-mark': () => {
    const probe = document.createElement('canvas').getContext('2d');
    type(probe, 900, 104, -2);
    const wa = probe.measureText('patrick').width, wb = probe.measureText('wtf').width, dot = 13;
    const W = Math.ceil(12 + wa + 5 + dot * 2 + 9 + wb + 8);
    return art(W, 132, (g) => {
      type(g, 900, 104, -2); g.textAlign = 'left'; g.fillStyle = BLACK;
      g.fillText('patrick', 12, 96);
      g.beginPath(); g.arc(12 + wa + 5 + dot, 96 - dot, dot, 0, 7); g.fillStyle = RED; g.fill();
      g.fillStyle = BLACK; g.fillText('wtf', 12 + wa + 5 + dot * 2 + 9, 96);
    });
  },

};
Object.assign(ART, SWISS);
