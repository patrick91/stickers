/*
 * sticker-engine.js — peelable, draggable stickers for a whole scrolling page. No dependencies.
 *
 * One WebGL2 canvas is laid over the document. Every sticker is drawn on it, anchored to an
 * element in your layout, so stickers scroll, wrap and resize with the page. A visitor can peel
 * one off, carry it anywhere on the page and stick it down again.
 *
 *   const engine = new StickerEngine();
 *   engine.add({ image: loadedImg, anchor: someElement, width: 160, rotation: -6, finish: 'gloss' });
 *
 * `image` is anything drawImage() accepts, with a transparent background. The white die-cut
 * border, the bevel, the shadows and the hit area all come from its alpha channel.
 *
 * How one sticker is drawn (a single fragment shader, per pixel):
 *   shadow     contact shadow, lift shadow, and the shadow of the peeled flap
 *   vinyl      white die-cut shape = artwork alpha grown by `border` (a distance field)
 *   ink        the artwork
 *   vinyl      ...or another stock: holographic, clear, glitter, mirror, brushed metal, kraft, and so on
 *   laminate   gloss bands mirrored from a virtual ceiling
 *   residue    under all of that, at the spot a sticker was first stuck: the faint ghost it leaves behind
 *   the flap   everything beyond the fold line, wrapped round a cylinder of radius R and laid
 *              back over the sticker, adhesive side up
 */

const VERT = `#version 300 es
in vec2 aPos;
uniform vec4 uRect;
uniform mat3 uM;
uniform vec2 uView;
out vec2 vL;
out vec2 vP;
void main() {
  vec2 l = mix(uRect.xy, uRect.zw, aPos);
  vec3 p = uM * vec3(l, 1.0);
  vL = l;
  vP = p.xy;
  vec2 c = p.xy / uView * 2.0 - 1.0;
  gl_Position = vec4(c.x, -c.y, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vL;                 // sticker-local position, css px, origin at centre
in vec2 vP;                 // page position, css px
out vec4 fragColor;

uniform sampler2D uArt;     // artwork, premultiplied
uniform sampler2D uSdf;     // r: signed distance to die-cut edge (px, <0 inside), gb: outward gradient
uniform sampler2D uMirror;  // optional, unpremultiplied reflection frame
uniform vec3 uMirrorMap;    // source UV per local px on each axis, and horizontal direction (0 = off)
uniform vec2 uSize;         // local size covered by the textures
uniform vec3 uFold;         // fold line: n.xy (unit, points at the peeled side), offset
uniform float uR;           // curl radius
uniform float uLift;        // height of the whole sticker above the page
uniform vec2 uSh;           // shadow offset per unit of height (local space)
uniform vec3 uL;            // light direction (local space, z up)
uniform vec2 uRot;          // cos, sin of local -> page rotation
uniform vec2 uOff;          // canvas px -> viewport px
uniform vec2 uEnv;          // environment shift (pointer parallax)
uniform vec4 uFin;          // gloss, material kind, grain, show-through
uniform vec3 uPtr;          // pointer in viewport px, and whether there is one
uniform float uGlow;        // how dark the surroundings are, 0..1
uniform float uHdr;         // how much brighter than white a glowing sticker shines, 1 on SDR screens
uniform float uTrim;        // 1: no border, so the sticker ends exactly where the artwork does
uniform vec3 uPaper;
uniform vec3 uBack;
uniform float uShadow;
uniform float uAlpha;
uniform vec4 uLay;          // layer switches: shadow, vinyl, ink, laminate
uniform float uPx;          // local px per device px
uniform float uSeed;
uniform float uMark;          // > 0: draw what the sticker left behind instead of the sticker
uniform float uGround;        // brightness of the surface under it, 0..1

const float PI = 3.14159265359;
const float RISE = 0.2;     // how steeply the loose flap climbs away from the fold
const vec3 GLOW = vec3(0.32, 1.0, 0.48);   // phosphor green
const float HALO = 48.0;    // how far a glowing sticker's light reaches over the page, px

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

vec3 shape(vec2 q) {
  vec2 uv = q / uSize + 0.5;
  vec2 cuv = clamp(uv, 0.0, 1.0);
  vec3 t = texture(uSdf, cuv).rgb;
  t.r += length((uv - cuv) * uSize);
  return t;
}
float cover(float d) { return clamp(0.5 - d / (1.5 * uPx), 0.0, 1.0); }
float soft(float d, float w) { return 1.0 - smoothstep(-w, w, d); }

// Distance along the sheet (measured from the fold line) of the adhesive-side point
// seen at signed distance x from the fold line.
float upperDist(float x, float R) {
  return x <= 0.0 ? PI * R - x : R * (PI - asin(clamp(x / R, 0.0, 1.0)));
}
float flapHeight(float d, float R) {
  return d < PI * R ? R * (1.0 - cos(d / R)) : 2.0 * R + RISE * (d - PI * R);
}
float flapOcc(vec2 a, float w, float R, out float d) {
  vec2 n = uFold.xy;
  float x = dot(a, n) - uFold.z;
  d = upperDist(x, R);
  vec2 m = a - n * x + n * d;
  return soft(shape(m).r, w) * (1.0 - smoothstep(R - w, R + w, x));
}
// Shadow the flap casts on a receiver that sits 'below' px under the flat part.
float flapShadow(vec2 r, float below, float R) {
  float d;
  flapOcc(r - uSh * (2.0 * R + below), 1.0, R, d);
  float z = min(flapHeight(d, R), 2.0 * R + 46.0) + below;
  float c = flapOcc(r - uSh * z, 1.0 + 0.3 * z, R, d);
  return c * mix(1.0, 0.6, clamp(z / 70.0, 0.0, 1.0));
}
float lowerOcc(vec2 a, float w, float R) {
  float x = dot(a, uFold.xy) - uFold.z;
  return soft(shape(a).r, w) * (1.0 - smoothstep(-w, w, x - R * 0.6));
}

vec2 toPage(vec2 v) { return vec2(uRot.x * v.x - uRot.y * v.y, uRot.y * v.x + uRot.x * v.y); }

// Where the mirror reflection of the viewer's line of sight lands on a virtual ceiling.
vec2 ceilingHit(vec3 N, float height) {
  vec3 Rv = vec3(2.0 * N.z * N.xy, 2.0 * N.z * N.z - 1.0);
  return vP + uOff + toPage(Rv.xy) / max(Rv.z, 0.22) * height + uEnv;
}

float fbm(vec2 p) {
  float a = 0.5, f = 0.0;
  for (int i = 0; i < 4; i++) { f += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.1; a *= 0.5; }
  return f / 0.9375;
}
vec3 spectrum(float t) { return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }

// The stock a sticker is cut from: its colour at material point m. glint is light it throws
// back on top of that (sparkles, retroreflection, glow). Ink is printed over it and is not opaque.
vec3 stock(int kind, vec2 m, vec3 Nw, out vec3 glint) {
  glint = vec3(0.0);
  if (kind == 0 || kind == 2) return uPaper;
  vec2 hh = ceilingHit(Nw, 1500.0) + uEnv * 1.6;
  if (kind == 1) {                                         // holographic: slow liquid colour that drifts with the view
    vec2 w = m * 0.012 + uSeed;
    float flow = fbm(w + 1.6 * vec2(fbm(w * 1.4 + 3.1), fbm(w * 1.4 + 8.7)));
    float ph = flow * 1.7 + dot(hh, vec2(0.8, 0.6)) / 560.0;
    return vec3(0.74, 0.8, 0.9) + vec3(0.26, 0.22, 0.14) * cos(6.28318 * (ph + vec3(0.0, 0.3, 0.62)));
  }
  if (kind == 3) {                                         // glitter: silver with coloured specks that wink on and off
    vec2 g = m / 7.4, id = floor(g), f = fract(g);
    float r0 = hash(id + uSeed), r1 = hash(id + uSeed + 4.7), r2 = hash(id + uSeed + 9.1);
    float rad = 0.2 + 0.24 * r0;
    float spot = (1.0 - smoothstep(rad * 0.6, rad, length(f - 0.25 - 0.5 * vec2(r1, r2)))) * step(0.34, hash(id + uSeed + 2.2));
    float tw = 0.5 + 0.5 * cos(6.28318 * (r0 * 5.0 + dot(hh, vec2(0.6, -0.8)) / 170.0));
    vec3 hue = spectrum(m.y / 170.0 + r1 * 0.22 + dot(hh, vec2(0.2, 0.5)) / 900.0);
    glint = spot * (0.16 + 0.84 * tw * tw) * mix(vec3(1.0), hue, 0.86);
    return vec3(0.7, 0.71, 0.73) + 0.14 * (0.5 + 0.5 * cos(6.28318 * dot(hh, vec2(0.8, 0.6)) / 700.0));
  }
  if (kind == 4) {                                         // mirror: chrome, a soft room bent by every ripple
    vec2 hit = ceilingHit(normalize(Nw + vec3(Nw.xy * 1.6, 0.0)), 460.0);
    float room = 0.5 + 0.5 * sin(hit.x * 0.0046 + 1.1 * sin(hit.y * 0.0042));
    // a sheet this thin is never flat, so some of the room's dark always lands on it somewhere
    float bow = 0.5 + 0.5 * sin(dot(m, vec2(0.013, 0.024)) + dot(hit, vec2(0.004, 0.0028)) + uSeed);
    vec3 chrome = mix(vec3(0.46, 0.51, 0.6), vec3(0.98, 0.99, 1.0), smoothstep(0.18, 0.82, 0.45 * room + 0.55 * bow));
    if (uMirrorMap.z == 0.0) return chrome;
    // An upright, cover-fit image for the flat part; the peel bends it towards the chrome.
    vec2 uv = 0.5 + toPage(vL) * uMirrorMap.xy * 0.90 + toPage(Nw.xy) * 0.56;
    uv.x = 0.5 + (uv.x - 0.5) * uMirrorMap.z;
    float inset = min(min(uv.x, uv.y), 1.0 - max(uv.x, uv.y));
    vec4 frame = textureLod(uMirror, uv, 0.0);           // no mipmaps; and this runs only where the sticker is
    return mix(chrome, frame.rgb * 0.95 + 0.015, frame.a * 0.96 * smoothstep(-0.06, 0.01, inset));
  }
  if (kind == 5) {                                         // pixie dust: fine shimmer over bands of pastel
    vec2 id = floor(m * 1.15);
    float r0 = hash(id + uSeed), r1 = hash(id + uSeed + 5.5);
    float tw = pow(0.5 + 0.5 * cos(6.28318 * (r1 * 6.0 + dot(hh, vec2(0.7, -0.6)) / 110.0)), 5.0);
    glint = vec3(tw * step(0.55, r0) * 0.55);
    return mix(vec3(0.84), spectrum(m.y / 150.0 + uSeed * 0.1 + dot(hh, vec2(0.3, 0.9)) / 800.0), 0.42) * (0.84 + 0.22 * r0);
  }
  if (kind == 6) {                                         // brushed aluminium: long grain, highlight smeared across it
    float grain = 0.6 * vnoise(vec2(m.x * 0.03, m.y * 2.4) + uSeed) + 0.4 * vnoise(vec2(m.x * 0.1, m.y * 5.5) + uSeed * 2.0);
    float band = 0.5 + 0.5 * cos(6.28318 * dot(ceilingHit(Nw, 540.0), toPage(vec2(0.0, 1.0))) / 430.0 + (grain - 0.5) * 1.4);
    return vec3(0.62, 0.64, 0.67) * (0.82 + 0.26 * grain) + 0.24 * band * band;
  }
  if (kind == 7) {                                         // prismatic: tiles of eight facets, each leaning its own way
    vec2 g = m / 15.0, id = floor(g), f = fract(g) - 0.5;
    float facet = floor((atan(f.y, f.x) / 6.28318 + 0.5 + mod(id.x + id.y, 2.0) * 0.0625) * 8.0) / 8.0;
    vec2 lean = vec2(cos(6.28318 * facet), sin(6.28318 * facet));
    vec2 h2 = ceilingHit(normalize(Nw + vec3(lean * 0.2, 0.0)), 800.0) + uEnv * 1.2;
    float t = dot(h2, vec2(0.8, 0.6)) / 460.0;
    return mix(vec3(0.6), vec3(0.98), 0.5 + 0.5 * cos(6.28318 * t)) * mix(vec3(1.0), spectrum(t * 0.6 + facet), 0.12);
  }
  if (kind == 8) {                                         // reflective: glass beads throw light straight back at its source, the pointer
    float bead = hash(floor(m * 1.7) + uSeed);
    vec2 d = vP + uOff - uPtr.xy;
    glint = vec3(uPtr.z * exp(-dot(d, d) / 26000.0) * (0.35 + 0.75 * bead));
    return vec3(0.84, 0.85, 0.86) * (0.9 + 0.14 * bead);
  }
  if (kind == 9) {                                         // kraft paper: brown, fibrous, flecked
    float fibre = 0.55 * fbm(vec2(m.x * 0.45, m.y * 0.07) + uSeed) + 0.45 * fbm(m * 0.8 + uSeed + 5.0);
    return vec3(0.74, 0.57, 0.38) * (0.86 + 0.26 * fibre) - 0.1 * step(0.985, hash(floor(m * 1.2) + uSeed));
  }
  // glow in the dark: light green by day. At night it gives back little of the room's light and has its own, never quite even
  glint = uGlow * GLOW * 0.62 * (0.93 + 0.08 * vnoise(m * 0.028 + uSeed) + 0.06 * vnoise(m * 0.075 - uSeed));
  return mix(vec3(0.82, 0.95, 0.78), vec3(0.36, 0.4, 0.36), uGlow);
}

// How much of the phosphor's light the ink around material point p lets out, 0..1.
float glowNear(vec2 p, float lod) {
  vec4 ink = textureLod(uArt, p / uSize + 0.5, lod);
  vec3 through = uTrim > 0.5 ? ink.rgb / max(ink.a, 0.05) : ink.rgb + 1.0 - ink.a;   // borderless: the stock ends with the artwork
  return min(min(through.r, through.g), through.b);
}

// raw is the artwork at m, sampled by the caller: this runs only for pixels the sticker covers,
// and a mipmapped lookup needs every pixel of its 2x2 block to take part.
vec4 shadeFront(vec2 m, vec3 N, vec3 s, vec4 raw, float flapSh) {
  int kind = int(uFin.y + 0.5);
  // the laminate is never perfectly flat
  vec2 wv = vec2(vnoise(m * 0.03 + uSeed), vnoise(m * 0.03 + uSeed + 31.7)) - 0.5;
  vec3 Nw = normalize(N + vec3(wv * 0.05, 0.0));

  vec3 glint;
  vec3 mat = stock(kind, m, Nw, glint);
  vec4 ink = raw * uLay.z;
  vec3 through = ink.rgb + 1.0 - ink.a;                    // what the ink lets through of the stock beneath
  // borderless: the artwork's own edge is the cut, so a soft edge pixel is less sticker, not thinner ink
  float body = mix(1.0, raw.a, uTrim);
  if (uTrim > 0.5) through = mix(vec3(1.0), raw.rgb / max(raw.a, 0.001), uLay.z);
  vec4 c = mix(ink, vec4(mat * through, 1.0) * body, uLay.y);
  glint *= through * uLay.y;
  float bare = min(min(through.r, through.g), through.b);  // 1 where the ink lets all of the stock through: none, or white
  // clear film: only the ink is really there, and with no white underneath it the page shows through it too
  if (kind == 2) c = ink * mix(1.0, 0.62, uLay.y) + vec4(vec3(0.045), 0.05) * (1.0 - ink.a) * uLay.y * (1.0 - uTrim);

  float dif = dot(Nw, uL) / uL.z;
  float lit = mix(1.0, clamp(dif, 0.3, 1.5), 0.55);
  // die-cut edge catches or loses light depending on which way it faces
  float edge = smoothstep(-2.2, -0.2, s.r);
  float facing = dot(s.gb, normalize(uL.xy));
  lit *= 1.0 + edge * (0.10 * facing - 0.03);
  lit *= 1.0 - 0.5 * flapSh;
  if (kind == 10) lit = mix(lit, 1.0, 0.7 * uGlow * bare); // glowing stock is not at the mercy of the room
  vec3 rgb = c.rgb * lit + glint * c.a;
  // and its light blooms over the ink next to it
  if (kind == 10) rgb += uGlow * GLOW * 0.3 * glowNear(m, 4.5) * (1.0 - bare) * uLay.y * c.a;

  rgb += (hash(floor(m * 2.0) + uSeed) - 0.5) * uFin.z * c.a;

  // gloss: soft strip lights on the ceiling, mirrored in the laminate
  vec2 hit = ceilingHit(Nw, 540.0);
  float b1 = pow(0.5 + 0.5 * cos(6.28318 * dot(hit, vec2(0.78, 0.62)) / 640.0), 5.0);
  float b2 = 0.62 + 0.38 * cos(6.28318 * dot(hit, vec2(-0.55, 0.83)) / 1500.0 + 1.3);
  float b3 = 0.5 + 0.5 * cos(6.28318 * dot(hit, vec2(0.78, 0.62)) / 1280.0 + 2.2);
  float fres = pow(1.0 - Nw.z, 2.0);
  float g = uFin.x * uLay.w * (b1 * b2 * 0.24 + b3 * 0.05 + fres * (0.2 + 0.5 * b1));
  float film = uLay.w * max(body - c.a, 0.0);              // bare laminate: clear stock, or the top layer of the exploded view
  float clear = kind == 2 ? 1.0 : 0.0;
  float a = c.a + film * clamp(mix(0.1, 0.03, clear) + g * 2.0 + 0.16 * edge, 0.0, 1.0);
  rgb += g * (c.a - rgb) + film * (vec3(0.07, 0.09, 0.11) * mix(1.0, 0.35, clear) + g * 2.0 + edge * (0.1 + 0.08 * facing));
  // on an HDR screen the phosphor shines brighter than the page's white
  if (kind == 10) rgb += (uHdr - 1.0) * glint * c.a;
  return vec4(rgb, a);
}

vec4 shadeBack(vec2 m, vec3 N) {
  float dif = dot(N, uL) / uL.z;
  float lit = mix(0.7, 1.0, clamp(dif, 0.0, 1.0)) + 0.07 * clamp(dif - 1.0, 0.0, 1.0);
  lit *= mix(0.76, 1.0, smoothstep(0.0, 0.6, N.z));
  vec4 art = texture(uArt, m / uSize + 0.5);
  vec3 hv = normalize(uL + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, hv), 0.0), 18.0) * 0.06;
  if (int(uFin.y + 0.5) == 2) {                            // clear film from behind: the print, a little milky, and frosted adhesive
    vec4 o = vec4((art.rgb * 0.84 + 0.1 * art.a) * lit, art.a);
    o += vec4(vec3(0.8, 0.84, 0.88), 1.0) * 0.17 * (1.0 - art.a) * (1.0 - uTrim);
    o.rgb += spec * 2.0;
    return o;
  }
  vec3 c = uBack * lit;
  c *= mix(vec3(1.0), art.rgb + (1.0 - art.a), uFin.w);
  c += (hash(floor(m * 1.7) + uSeed) - 0.5) * 0.02;
  return vec4(c + spec, 1.0) * mix(1.0, art.a, uTrim);
}

// What a sticker leaves behind, as on a laptop lid: a soft, even ghost of its shape, a touch
// stronger where the edge sat and where the print was dark, so you can tell which one it was.
vec4 residue(vec2 q) {
  vec3 s = shape(q);
  float depth = -s.r;
  float inside = smoothstep(0.6, 5.5, depth);            // soft edge, kept wholly under the sticker
  if (inside <= 0.0) return vec4(0.0);
  float rim = 1.0 - smoothstep(3.0, 15.0, depth);
  float cloud = fbm(q * 0.022 + uSeed);                  // slow unevenness, like a lid that has seen some use
  vec4 art = textureLod(uArt, q / uSize + 0.5, 3.0);     // the artwork, well out of focus
  float ink = art.a - dot(art.rgb, vec3(0.299, 0.587, 0.114));
  float light = step(0.45, uGround);                     // pale ground darkens, dark ground lightens
  float amount = (0.03 + 0.02 * rim + 0.024 * ink) * (0.78 + 0.44 * cloud) * mix(1.35, 1.0, light);
  vec3 tone = mix(vec3(0.93, 0.93, 0.95), vec3(0.36, 0.37, 0.4), light);
  return vec4(tone, 1.0) * amount * inside;
}

void main() {
  if (uMark > 0.0) { fragColor = residue(vL) * uMark * uAlpha; return; }
  vec2 n = uFold.xy;
  float R = max(uR, 0.001);
  vec2 q = vL;
  float x = dot(q, n) - uFold.z;        // > 0 on the peeled side of the fold line
  vec2 qf = q - n * x;
  float t = clamp(x / R, 0.0, 1.0);
  float ct = sqrt(1.0 - t * t);
  float rim = x <= 0.0 ? 1.0 : 1.0 - smoothstep(R - 1.5 * uPx, R, x);

  // lower sheet: still flat, or the first quarter turn of the curl (printed side up)
  vec2 mL = x <= 0.0 ? q : qf + n * (R * asin(t));
  vec3 nL = x <= 0.0 ? vec3(0.0, 0.0, 1.0) : vec3(-n * t, ct);
  vec3 sL = shape(mL);
  float cL = cover(sL.r);
  vec4 raw = texture(uArt, mL / uSize + 0.5);

  float H = max(uLift, 0.0);
  // upper sheet: the rest of the curl and the loose flap (adhesive side up). A sticker lying flat
  // has its fold line far off (see _draw), so it has neither, and casts no flap shadow.
  vec4 back = vec4(0.0);
  float s3 = 0.0, flapSh = 0.0;
  if (uFold.z < 5e4) {
    float dU = upperDist(x, R);
    vec2 mU = qf + n * dU;
    float slope = RISE * smoothstep(0.0, 2.0 * R, -x);
    vec3 nU = x <= 0.0 ? normalize(vec3(n * slope, 1.0)) : vec3(n * t, ct);
    float cU = cover(shape(mU).r) * uLay.y;
    back = shadeBack(mU, nU) * cU;
    s3 = flapShadow(q, H, R) * 0.38;
    flapSh = flapShadow(q, 0.0, R) * uLay.x;
  }

  float s1 = lowerOcc(q - uSh * (H + 1.2), 1.3 + 0.5 * H, R) * mix(0.42, 0.27, clamp(H / 24.0, 0.0, 1.0));
  float s2 = lowerOcc(q, 3.5 + 0.5 * H, R) * 0.13 * (1.0 - clamp(H / 14.0, 0.0, 1.0));
  float sh = 1.0 - (1.0 - s1) * (1.0 - s2) * (1.0 - s3);
  int kind = int(uFin.y + 0.5);
  if (kind == 2) sh *= mix(0.3, 1.0, textureLod(uArt, (q - uSh * (H + 1.2)) / uSize + 0.5, 2.5).a);   // clear film barely casts one
  vec4 col = vec4(0.0, 0.0, 0.0, sh * uShadow * uLay.x);

  // most of the quad is shadow or nothing: shade the sticker only where it covers the pixel
  vec4 sheet = vec4(0.0);
  if (cL > 0.0) sheet = shadeFront(mL, nL, sL, raw, flapSh) * cL;
  sheet = (sheet * (1.0 - back.a) + back) * rim;
  // its light spills onto the page: a tight rim and a wide faint one, as much as the ink at the
  // nearest edge lets out, and only from the part still stuck down: the shape on this side of the fold
  // (sL follows the curl, so past it every pixel would map back inside the sticker and glow in full).
  // It shines from the printed side, so this is faint: enough to tell it is lit, not enough to light the page
  if (kind == 10) {
    float d = max(max(shape(q).r, x), 0.0);
    // the nearest point of the edge, found from inside the distance field: past it the gradient is only an echo
    vec2 cq = clamp(q, -0.5 * uSize, 0.5 * uSize);
    vec3 sc = texture(uSdf, cq / uSize + 0.5).rgb;
    vec2 e = cq - sc.gb * max(sc.r, 0.0);
    float near = 0.065 * exp(-d / 4.5) * glowNear(e - sc.gb * 4.0, 4.0);
    // the far light is the whole sticker's: its artwork in a handful of texels, so nothing in it can make a seam
    vec2 ts = vec2(textureSize(uArt, 0));
    float far = 0.03 * exp(-d / 16.0) * (1.0 - smoothstep(0.5 * HALO, HALO, d)) * glowNear(cq, log2(max(ts.x, ts.y)) - 1.5);
    // a layer over the shadow, as opaque as its brightest channel: a premultiplied pixel brighter than its
    // alpha is not a colour, and a browser that clips it to one leaves the light only where the shadow is
    vec3 light = uGlow * GLOW * (near + far) * uLay.y;
    float la = max(light.r, max(light.g, light.b));
    col = vec4(light, la) + col * (1.0 - la);
  }
  col = col * (1.0 - sheet.a) + sheet;
  fragColor = col * uAlpha;
}`;

// ---------------------------------------------------------------- maths

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const INF = 1e20;

// A selector that finds an element again after a reload: child positions up from the nearest id.
function pathTo(el) {
  const parts = [];
  for (let n = el; n && n.parentElement; n = n.parentElement) {
    if (n.id) { parts.unshift('#' + CSS.escape(n.id)); break; }
    if (n === document.body) { parts.unshift('body'); break; }
    parts.unshift(`:nth-child(${Array.prototype.indexOf.call(n.parentElement.children, n) + 1})`);
  }
  const path = parts.join('>');
  return findPath(path) === el ? path : null;
}
function findPath(path) { try { return document.querySelector(path); } catch (_) { return null; } }

// Felzenszwalb & Huttenlocher squared distance transform, one line at a time.
function edt1d(grid, offset, stride, n, f, v, z) {
  // A line of one value comes out unchanged. Outside the artwork's box most lines are.
  let same = 1;
  while (same < n && grid[offset + same * stride] === grid[offset]) same++;
  if (same === n) return;
  v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = grid[offset];
  for (let q = 1, k = 0, s = 0; q < n; q++) {
    f[q] = grid[offset + q * stride];
    const q2 = q * q;
    do { const r = v[k]; s = (f[q] - f[r] + q2 - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = INF;
  }
  for (let q = 0, k = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const r = v[k], d = q - r;
    grid[offset + q * stride] = f[r] + d * d;
  }
}
function edt(grid, w, h) {
  const n = Math.max(w, h);
  const f = new Float64Array(n), z = new Float64Array(n + 1), v = new Uint16Array(n);
  for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
  for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
}
// Signed distance (in cells, negative inside) from an anti-aliased coverage map. Growing the shape by
// `grow` cells or shrinking it by `shrink` needs the distance right only that far from the edge, and
// given a cell or more, each makes it exact there rather than next to the edge. Growing needs no
// distance inside, so cells inside read 0, and it takes one distance transform rather than two.
function signedDistance(cov, w, h, grow = 0, shrink = 0) {
  const n = w * h, outer = new Float64Array(n), inner = new Float64Array(n), out = new Float32Array(n);
  const far = grow >= 1, deep = shrink >= 1;
  for (let i = 0; i < n; i++) {
    let a = cov[i];
    // Only a pixel with a neighbour across the 0.5 line holds the edge. Anything else, such as the
    // middle of artwork drawn at 98% opacity, is wholly inside or outside, however soft its alpha.
    const x = i % w, side = a >= 0.5;
    if ((x === 0 || (cov[i - 1] >= 0.5) === side) && (x === w - 1 || (cov[i + 1] >= 0.5) === side) &&
        (i < w || (cov[i - w] >= 0.5) === side) && (i >= n - w || (cov[i + w] >= 0.5) === side)) a = side ? 1 : 0;
    if (a >= 1) { outer[i] = 0; inner[i] = INF; }
    else if (a <= 0) { outer[i] = INF; inner[i] = 0; }
    else {
      // The edge is d past this cell's middle, so a point r further out is r + d from the edge, and
      // one r further in is r - d. The transform reads sqrt(r² + seed): a seed of d² is right next
      // to the cell, but far off it drops d, and an outline grown or shrunk that far follows the
      // cells, with a bump at each one. Seeds of 2·grow·d − d² and −2·shrink·d − d² are right where
      // r + d = grow and r − d = shrink.
      const d = 0.5 - a;
      outer[i] = far ? 2 * grow * d - d * d : d > 0 ? d * d : 0;
      inner[i] = deep ? -2 * shrink * d - d * d : d < 0 ? d * d : 0;
    }
  }
  edt(outer, w, h);
  if (far) { for (let i = 0; i < n; i++) out[i] = Math.sqrt(Math.max(0, outer[i])); return out; }
  edt(inner, w, h);
  for (let i = 0; i < n; i++) out[i] = Math.sqrt(outer[i]) - Math.sqrt(Math.max(0, inner[i]));
  return out;
}

// Background connected to an edge is outside the sticker. The other clear areas
// are holes: make them stock without touching the artwork texture.
export function fillEnclosedCoverage(cov, width, height) {
  const outside = new Uint8Array(cov.length), queue = new Uint32Array(cov.length);
  let tail = 0;
  function visit(i) {
    if (outside[i] || cov[i] >= 1) return;
    outside[i] = 1;
    queue[tail++] = i;
  }

  for (let x = 0; x < width; x++) {
    visit(x);
    visit((height - 1) * width + x);
  }
  for (let y = 1; y < height - 1; y++) {
    visit(y * width);
    visit(y * width + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const i = queue[head], x = i % width;
    if (x > 0) visit(i - 1);
    if (x + 1 < width) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i + width < cov.length) visit(i + width);
  }

  // Visit the outer anti-aliased fringe too, so only the inner bevels disappear.
  for (let i = 0; i < cov.length; i++) if (!outside[i]) cov[i] = 1;
}

function convexHull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of pts) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  lo.pop(); up.pop();
  return lo.concat(up);
}

// kind: 0 vinyl, 1 holographic, 2 transparent, 3 glitter, 4 mirror, 5 pixie dust, 6 brushed aluminium,
// 7 prismatic, 8 reflective, 9 kraft, 10 glow in the dark. tack: 0 lifts easily ... 1 clings.
const FINISHES = {
  gloss: { kind: 0, gloss: 1, grain: 0.012 },
  matte: { kind: 0, gloss: 0.16, grain: 0.04 },
  holo: { kind: 1, gloss: 0.85, grain: 0.01 },
  transparent: { kind: 2, gloss: 1.1, grain: 0 },
  glitter: { kind: 3, gloss: 0.7, grain: 0.01 },
  mirror: { kind: 4, gloss: 1.3, grain: 0 },
  pixie: { kind: 5, gloss: 0.6, grain: 0.02 },
  brushed: { kind: 6, gloss: 0.45, grain: 0.012 },
  prismatic: { kind: 7, gloss: 0.8, grain: 0.008 },
  reflective: { kind: 8, gloss: 0.3, grain: 0.03 },
  kraft: { kind: 9, gloss: 0.05, grain: 0.05, back: [0.84, 0.73, 0.57] },
  glow: { kind: 10, gloss: 0.8, grain: 0.012 },
  'low-tack': { kind: 0, gloss: 1, grain: 0.012, tack: 0 },
  'hi-tack': { kind: 0, gloss: 1, grain: 0.012, tack: 1 },
};
FINISHES.vinyl = FINISHES.gloss;

// ---------------------------------------------------------------- sticker

// Firefox 162 fits a viewBox-only SVG into 300 × 150 before stretching it to the drawImage
// destination. Test a known square once: transparent margins on real artwork can be intentional.
let svgProbe;
async function squeezesSvg() {
  const image = new Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>',
  );
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 8;
  const g = canvas.getContext('2d');
  g.drawImage(image, 0, 0, 8, 8);
  const row = g.getImageData(0, 4, 8, 1).data;
  return !row[3] && row[4 * 4 + 3] > 0;
}

export class Sticker {
  constructor(engine, def) {
    this.engine = engine;
    this.id = def.id || null;
    this.width = def.width || 160;
    this.border = def.border == null ? 7 : def.border;
    const named = typeof def.finish === 'string' ? def.finish : def.finish && def.finish.base;
    this.finish = Object.assign({}, FINISHES.gloss, FINISHES[named], typeof def.finish === 'object' ? def.finish : null);
    this.tack = this.finish.tack == null ? 0.5 : clamp(this.finish.tack, 0, 1);
    this.cut = def.cut || 'contour';
    this.fillHoles = this.cut === 'contour' && def.fillHoles === true;
    this.paper = def.paper || [0.992, 0.992, 0.984];
    this.back = def.back || this.finish.back || [0.925, 0.92, 0.905];
    this.showThrough = def.showThrough || 0;
    this.anchor = def.anchor || null;
    this.baseRot = (def.rotation || 0) * Math.PI / 180;
    const off = def.offset || [0, 0, 0];
    this.ox = off[0] || 0; this.oy = off[1] || 0;          // where the visitor left it, relative to home
    this.rot = this.baseRot + (off[2] || 0) * Math.PI / 180;
    this.hx = def.x || 0; this.hy = def.y || 0;            // home: centre of the anchor element, document px
    // Where a visitor dropped it, as a point inside the element it landed on, so it stays there as
    // the page reflows. onPath finds that element again after a reload; ox, oy are the fallback.
    this.onPath = typeof off[3] === 'string' ? off[3] : null;
    this.onAt = this.onPath && Number.isFinite(off[4]) && Number.isFinite(off[5]) ? [off[4], off[5]] : null;
    if (!this.onAt) this.onPath = null;
    this.on = null;
    this.x = this.hx + this.ox; this.y = this.hy + this.oy;
    this.scale = 1;
    this.hidden = false;
    // It leaves a mark at home only once it has been stuck there: not when the page starts it
    // somewhere else, until reset() sends it home. See add() for one persist puts back.
    this.marked = !(this.ox || this.oy || off[2]);
    this.age = engine.reduced ? 1 : 0;
    this.seed = Math.random() * 50;

    this.state = 'idle';             // idle | peel | held | fly
    this.lift = engine.reduced ? 0 : 20; this.liftV = 0;
    this.fx = 0; this.fy = 0; this.fvx = 0; this.fvy = 0;   // fold vector: direction * peeled length (local)
    this.nx = 1; this.ny = 0;
    this.gx = 0; this.gy = 0;        // grabbed point (local)
    this.p0x = 0; this.p0y = 0;
    this.floor = 0; this.floorNx = 0; this.floorNy = 0;
    this.pvx = 0; this.pvy = 0; this.pvvx = 0; this.pvvy = 0; this.lagX = 0; this.lagY = 0;
    this.rotV = 0; this.rot0 = this.rot;
    this.hint = null;
    this.pose = null;                // see _step
    this.ground = 1;                 // brightness of the page under its home, for the residue mark
    this.fly = null;

    this.shape = null;
    this.setImage(def.image);
  }

  /** Offset from home as [dx, dy, extra rotation in degrees], then, once dropped on the page, [element path, x, y] within that element. */
  get offset() {
    const o = [Math.round(this.ox), Math.round(this.oy), Math.round((this.rot - this.baseRot) * 1800 / Math.PI) / 10];
    if (this.onPath) o.push(this.onPath, Math.round(this.onAt[0] * 1e4) / 1e4, Math.round(this.onAt[1] * 1e4) / 1e4);
    return o;
  }

  setImage(image) {
    const iw = image.naturalWidth || image.videoWidth || image.width, ih = image.naturalHeight || image.videoHeight || image.height;
    const engine = this.engine, src = image instanceof HTMLImageElement ? image.currentSrc || image.src : '';
    // Stickers cut the same way from the same image file share one shape: its outline and both textures.
    const key = src ? [src, image.crossOrigin, iw, ih, this.width, this.border, this.cut, this.fillHoles].join(' ') : null;
    let shape = key && engine._shapes.get(key);
    if (!shape) {
      const w = this.width, h = w * ih / iw;
      // _buildShape grows the outline by up to 1.7 × border before rounding it back to border, so leave
      // room for all of it: an outline that reaches the texture's edge is cut flat there.
      const pad = Math.ceil(this.border * 1.7) + 10;
      const W = w + pad * 2, H = h + pad * 2;
      const ts = Math.min(engine.texScale, 2048 / Math.max(W, H));
      const cv = document.createElement('canvas');
      cv.width = Math.round(W * ts); cv.height = Math.round(H * ts);
      const g = cv.getContext('2d');
      g.imageSmoothingQuality = 'high';
      shape = { key, refs: 0, w, h, W, H, canvas: cv, texArt: null, texSdf: null };
      const draw = source => {
        g.drawImage(source, pad * ts, pad * ts, w * ts, h * ts);
        this._buildShape(shape, source);
        engine._upload(shape);
      };
      draw(image);
      if (key) engine._shapes.set(key, shape);
      // Firefox reports a natural width of 300 and derives the height from the viewBox. A 2:1
      // image already fits. ImageBitmap rasterizes at the requested size without a second fetch.
      if (src && image.naturalWidth === 300 && ih !== 150 && typeof createImageBitmap === 'function') {
        svgProbe ??= squeezesSvg().catch(() => false);
        svgProbe.then(async squeezed => {
          if (!squeezed || !shape.refs || !engine.ok || (image.currentSrc || image.src) !== src) return;
          const bitmap = await createImageBitmap(image, {
            resizeWidth: Math.max(1, Math.round(w * ts)), resizeHeight: Math.max(1, Math.round(h * ts)),
          }).catch(() => null);
          if (!bitmap) return;
          try {
            if (!shape.refs || !engine.ok) return;
            g.clearRect(0, 0, cv.width, cv.height);
            draw(bitmap);
          } finally {
            bitmap.close();
          }
        });
      }
    }
    shape.refs++;
    if (this.shape) engine._unref(this.shape);
    this.shape = shape;
    const { w, h } = shape;
    this.w = w; this.h = h; this.W = shape.W; this.H = shape.H;
    this.rMax = clamp(Math.min(w, h) * 0.09, 7, 22) * this.byTack(1.5, 1, 0.8);
    this.hoverLift = clamp(Math.min(w, h) * 0.1, 8, 17) * this.byTack(1.8, 1, 0.45);
    engine.invalidate();
  }

  /** A value for a low-tack, an ordinary and a hi-tack sticker, blended by this one's tack. */
  byTack(low, mid, high) { const t = this.tack; return t < 0.5 ? low + (mid - low) * t * 2 : mid + (high - mid) * (t - 0.5) * 2; }

  // Die-cut outline: grow the artwork's alpha by `border`, rounding inside corners too.
  _buildShape(shape, image) {
    const { canvas, w, h, W, H } = shape;
    // A borderless cut runs right along the artwork's edge, so it needs a finer outline than a bordered
    // one. A long, thin sticker gets as many cells as a 4:3 one, rather than a few rows of large ones.
    const side = this.border <= 0 ? 420 : 240, cw = canvas.width, ch = canvas.height;
    const k = Math.min(1, Math.max(side / Math.max(cw, ch), side * Math.sqrt(0.75 / (cw * ch))));
    const gw = Math.max(8, Math.round(canvas.width * k)), gh = Math.max(8, Math.round(canvas.height * k));
    const small = document.createElement('canvas');
    small.width = gw; small.height = gh;
    const g = small.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, 0, 0, gw, gh);
    const px = g.getImageData(0, 0, gw, gh).data;        // throws for a cross-origin image served without CORS
    const n = gw * gh, cell = W / gw;
    const cov = new Float32Array(n);
    for (let i = 0; i < n; i++) cov[i] = px[i * 4 + 3] / 255;
    // Firefox 115 silently skips SVGs without intrinsic dimensions. Check the pixels before a
    // geometric cut replaces their alpha, so the loader can retry instead of caching a blank sticker.
    if (image instanceof HTMLImageElement && !image.naturalWidth && !cov.some(alpha => alpha > 0)) {
      throw new DOMException('Image without intrinsic dimensions drew no pixels', 'InvalidStateError');
    }
    if (this.cut !== 'contour') {
      // cut to a plain shape that fills the artwork's box, whatever the artwork's own outline
      const rx = w / 2, ry = h / 2, corner = this.cut === 'rounded' ? Math.min(rx, ry) * 0.24 : 0;
      for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
        const lx = ((x + 0.5) / gw - 0.5) * W, ly = ((y + 0.5) / gh - 0.5) * H;
        let d;
        if (this.cut === 'circle') d = (Math.hypot(lx / rx, ly / ry) - 1) * Math.min(rx, ry);
        else { const qx = Math.abs(lx) - rx + corner, qy = Math.abs(ly) - ry + corner; d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - corner; }
        cov[y * gw + x] = clamp(0.5 - d / cell, 0, 1);
      }
    }
    const round = this.border <= 0 ? 0 : Math.max(2, this.border * 0.7);   // with no border there is nothing to round into
    const grow = (this.border + round) / cell;
    const d1 = signedDistance(cov, gw, gh, grow);
    for (let i = 0; i < n; i++) cov[i] = clamp(0.5 - d1[i] + grow, 0, 1);
    if (this.fillHoles) fillEnclosedCoverage(cov, gw, gh);
    const d2 = signedDistance(cov, gw, gh, 0, round / cell);
    const sd = new Float32Array(n);
    // A borderless contour normally clips to artwork alpha. Filled holes need the stock mask instead.
    const trim = shape.trim = this.border <= 0 && this.cut === 'contour' && !this.fillHoles;
    const inset = trim ? -0.8 : 0;
    for (let i = 0; i < n; i++) sd[i] = d2[i] * cell + round + inset;

    const tex = new Float32Array(n * 4), edge = [];
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      const l = sd[y * gw + Math.max(0, x - 1)], r = sd[y * gw + Math.min(gw - 1, x + 1)];
      const u = sd[Math.max(0, y - 1) * gw + x], d = sd[Math.min(gh - 1, y + 1) * gw + x];
      const dx = r - l, dy = d - u, len = Math.sqrt(dx * dx + dy * dy) || 1;   // Math.hypot is several times slower
      tex[i * 4] = sd[i]; tex[i * 4 + 1] = dx / len; tex[i * 4 + 2] = dy / len;
      if (sd[i] <= 0 && (l > 0 || r > 0 || u > 0 || d > 0))
        edge.push([((x + 0.5) / gw - 0.5) * W, ((y + 0.5) / gh - 0.5) * H]);
    }
    Object.assign(shape, { sd, gw, gh, sdfTex: tex, hull: convexHull(edge), reach: Math.hypot(W, H) / 2 });
  }

  // Signed distance and outward direction at a local point.
  sample(lx, ly) {
    const { gw, gh, sd } = this.shape;
    const at = (x, y) => {
      const fx = clamp((x / this.W + 0.5) * gw - 0.5, 0, gw - 1.001), fy = clamp((y / this.H + 0.5) * gh - 0.5, 0, gh - 1.001);
      const ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, i = iy * gw + ix;
      return (sd[i] * (1 - tx) + sd[i + 1] * tx) * (1 - ty) + (sd[i + gw] * (1 - tx) + sd[i + gw + 1] * tx) * ty;
    };
    const out = Math.hypot(Math.max(0, Math.abs(lx) - this.W / 2), Math.max(0, Math.abs(ly) - this.H / 2));
    const e = 2;
    return [at(lx, ly) + out, at(lx + e, ly) - at(lx - e, ly), at(lx, ly + e) - at(lx, ly - e)];
  }

  // Furthest the die-cut shape reaches in direction (nx, ny).
  support(nx, ny) {
    let m = -INF;
    for (const p of this.shape.hull) { const d = p[0] * nx + p[1] * ny; if (d > m) m = d; }
    return m;
  }

  // The way to lift edge point (px, py), closest to its outward normal (nx, ny), in which that point is
  // within `slack` of the outermost: a lift starts at the outermost point, so straight along the normal a
  // part reaching further, such as the bowl of a d, would lift instead. Better still is a way in which no
  // other part reaches into the `depth` that lifts. Null for a point deep in a notch.
  liftFrom(px, py, nx, ny, slack, depth) {
    let fallback = null;
    for (let i = 0; i <= 24; i++) for (const a of i ? [i, -i] : [0]) {
      const t = a * Math.PI / 48, c = Math.cos(t), n = Math.sin(t), mx = c * nx - n * ny, my = n * nx + c * ny;
      const top = this.support(mx, my);
      if (top - (px * mx + py * my) > slack) continue;
      fallback = fallback || [mx, my];
      let other = -INF;
      for (const q of this.shape.hull) if (Math.hypot(q[0] - px, q[1] - py) > 3 * depth) other = Math.max(other, q[0] * mx + q[1] * my);
      if (other <= top - depth) return [mx, my];
    }
    return fallback;
  }

  radius(tau) { return this.rMax * (1 - Math.exp(-tau / (2.4 * this.rMax))); }
  get tau() { return Math.hypot(this.fx, this.fy); }
  get size() { return this.scale; }
  get renderSize() { return this.scale * (1 + 0.0035 * this.lift); }

  toLocal(px, py) {
    const c = Math.cos(this.rot), s = Math.sin(this.rot), k = this.renderSize;
    const dx = (px - this.x) / k, dy = (py - this.y) / k;
    return [c * dx + s * dy, -s * dx + c * dy];
  }
  toLocalVec(dx, dy) {
    const c = Math.cos(this.rot), s = Math.sin(this.rot), k = this.size;
    return [(c * dx + s * dy) / k, (-s * dx + c * dy) / k];
  }
  contains(px, py, slop) {
    if (this.hidden || this.age < 0.5) return false;
    const l = this.toLocal(px, py);
    if (Math.abs(l[0]) > this.W / 2 + 12 || Math.abs(l[1]) > this.H / 2 + 12) return false;
    return this.sample(l[0], l[1])[0] <= (slop || 0);
  }
  // Close enough to the die-cut edge to get a fingernail under it.
  nearEdge(px, py, slop) {
    const l = this.toLocal(px, py);
    return this.sample(l[0], l[1])[0] >= -(Math.max(10, Math.min(this.w, this.h) * 0.25) + (slop || 0));
  }
}

// ---------------------------------------------------------------- engine

const DEFAULTS = {
  light: [-0.38, -0.56, 0.74],     // direction to the light (x right, y down, z towards the viewer)
  shadowSlope: [0.3, 0.52],        // shadow offset per px of height
  shadow: 0.55,                    // shadow opacity; raise it on dark pages
  maxDpr: 2,
  detachAt: 0.74,                  // fraction of the sticker that must be peeled before it lets go
  liftHeight: 15,
  swing: 50,                       // most a held sticker turns as the pointer moves, in degrees; 0 keeps it straight
  swingStrength: 3.95,             // how far a given pointer speed turns it
  swingSpring: 17.5,               // how quickly it turns back, per second
  swingDamping: 0.45,              // how much it overshoots on the way back: 1 doesn't, lower wobbles
  swingSmoothing: 35.5,            // how quickly the swing follows the pointer's speed, per second; lower is lazier
  catchUp: 14,                     // how quickly a sticker reaches the pointer after it comes off, per second
  liftSpring: 17,                  // how quickly a grabbed sticker rises to liftHeight, per second
  dropSpring: 25,                  // how quickly a dropped sticker settles back down, per second
  hoverPeel: true,                 // an edge lifts towards a hovering mouse
  peelFrom: 'edge',                // 'edge': a peel starts near the edge, and the middle lets clicks through; 'anywhere'
  touchHold: 170,                  // ms a finger must rest on a sticker before it grabs (0 = at once, but then it blocks scrolling)
  zIndex: 30,
  overscan: 240,                   // px the canvas extends above and below the viewport
  persist: null,                   // localStorage key; stickers with an id remember where they were left
  residue: 1,                      // strength of the mark a sticker leaves where it was first stuck; 0 turns it off
  gyroscope: false,                // highlights slide as a phone or tablet tilts; iOS asks for permission on the first tap
  hdr: 2.5,                        // on an HDR screen, how many times brighter than white a glowing sticker shines; 1 turns it off
};

export class StickerEngine {
  constructor(options) {
    this.opts = Object.assign({}, DEFAULTS, options);
    this.stickers = [];
    this._shapes = new Map();          // shared shapes by artwork and cut, see Sticker#setImage
    this.pointer = { cx: 0, cy: 0, x: 0, y: 0, type: 'mouse', seen: false };
    this.env = { x: 0, y: 0 };
    this.tilt = { x: 0, y: 0, rest: null };
    this.mirror = { texture: null, source: null, width: 0, height: 0, flipX: false };
    this.active = null; this.hover = null; this.pointerId = null; this.pending = null;
    this.explode = 0; this.explodeTarget = 0;
    this.onHover = null; this.onChange = null;
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.dpr = Math.min(this.opts.maxDpr, window.devicePixelRatio || 1);
    this.texScale = Math.max(2, this.dpr) * 1.3;
    this.win = { top: 0, w: 0, h: 0 };
    this.docW = 1; this.docH = 1; this.origin = { x: 0, y: 0 };
    this._tx = 0; this._ty = 0; this._vw = 0; this._vh = 0;
    this._dirty = true; this._raf = 0; this._off = []; this._eatClick = false; this._redraw = true; this._lit = false;
    this.saved = {};
    if (this.opts.persist) { try { this.saved = JSON.parse(localStorage.getItem(this.opts.persist) || '{}') || {}; } catch (_) {} }

    const z = this.opts.zIndex;
    const cv = this.canvas = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;display:block;z-index:${z}`;
    // While the pointer is over a sticker this invisible sheet takes the events, so the page underneath does not react.
    const ct = this.catcher = document.createElement('div');
    ct.setAttribute('aria-hidden', 'true');
    ct.style.cssText = `position:fixed;inset:0;z-index:${z};pointer-events:none;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none`;

    const gl = this.gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
    this.ok = !!gl;
    this._tick = this._tick.bind(this);
    if (!gl) return;
    // HDR screens: a half-float buffer the browser doesn't clip at white. Without tone mapping it would only cost memory.
    this._hdr = this.opts.hdr > 1 && !!gl.drawingBufferToneMapping && !!window.matchMedia
      && window.matchMedia('(dynamic-range: high)').matches && !!gl.getExtension('EXT_color_buffer_float');
    if (this._hdr) {
      gl.drawingBufferStorage(gl.RGBA16F, cv.width, cv.height);   // kept when the canvas is resized
      gl.drawingBufferToneMapping({ mode: 'extended' });
    }
    document.body.append(cv, ct);
    try {
      this._initGL();
      this._listen();
      this.invalidate();
    } catch (error) {
      this.destroy();
      throw error;
    }
  }

  destroy() {
    // Nothing will draw the stickers restoreStickersScript() hid, so the page shows them again.
    document.getElementById('peel-stickers-restoring')?.remove();
    cancelAnimationFrame(this._raf);
    clearTimeout(this._holdTimer);
    for (const off of this._off) off();
    this._off = [];
    if (this._ro) this._ro.disconnect();
    this.mirror.source = null;
    if (this.gl) {
      this.gl.deleteTexture(this.mirror.texture);
      const shapes = new Set(this._shapes.values());
      for (const s of this.stickers) shapes.add(s.shape);
      for (const shape of shapes) this._free(shape);
      const lose = this.gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
    this.stickers = [];
    this.canvas.remove(); this.catcher.remove();
    this._selectable(true);
    this.ok = false;
  }

  _initGL() {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; this.u[name] = gl.getUniformLocation(p, name); }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(p, 'aPos');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1i(this.u.uArt, 0); gl.uniform1i(this.u.uSdf, 1);
    gl.uniform1i(this.u.uMirror, 2);
    this._maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const mirror = this.mirror;
    mirror.texture = gl.createTexture();
    mirror.width = mirror.height = 0;
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mirror.texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (mirror.source) this.setMirrorSource(mirror.source, { flipX: mirror.flipX });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  _upload(shape) {
    const gl = this.gl;
    if (!gl) return;
    if (!shape.texArt) { shape.texArt = gl.createTexture(); shape.texSdf = gl.createTexture(); }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, shape.texArt);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, shape.canvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, shape.texSdf);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, shape.gw, shape.gh, 0, gl.RGBA, gl.FLOAT, shape.sdfTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    shape.sdfTex = null;
    this.invalidate();
  }

  // A shape no sticker uses any more is kept until the next frame, so artwork that is removed and
  // added again at once, as a framework does when a prop changes, finds it still there.
  _unref(shape) {
    if (--shape.refs > 0) return;
    if (shape.key) this.invalidate(); else this._free(shape);
  }
  _free(shape) { if (this.gl) { this.gl.deleteTexture(shape.texArt); this.gl.deleteTexture(shape.texSdf); } }

  // ------------------------------------------------------------ public

  /** Add a sticker. `image` must be loaded; `anchor` is the element whose centre is the sticker's home. */
  add(def) {
    const saved = def.id && this.saved[def.id];
    const s = new Sticker(this, saved ? Object.assign({}, def, { offset: saved }) : def);
    // A visitor peeled it from where the page stuck it, and persist put it back where they left it:
    // its mark stays at home, unless the page itself started it somewhere else.
    const placed = def.offset && (def.offset[0] || def.offset[1] || def.offset[2]);
    if (saved && !placed) s.marked = true;
    s.ground = this._groundOf(s.anchor);
    this.stickers.push(s);
    this.invalidate();
    return s;
  }

  remove(s) {
    const i = this.stickers.indexOf(s);
    if (i < 0) return;
    if (this.active === s) this._release();
    if (this.hover === s) this._setHover(null);
    if (this.pending && this.pending.s === s) this._cancelPending();
    this.stickers.splice(i, 1);
    this._unref(s.shape);
    this.invalidate();
  }

  /** Send every sticker (or one) back to where the layout put it. */
  reset(sticker) {
    const list = sticker ? [sticker] : this.stickers;
    let i = 0;
    for (const s of list) {
      if (this.active === s) this._release();
      s.marked = true;
      s.on = s.onPath = s.onAt = null;
      if (this.reduced) { s.ox = 0; s.oy = 0; s.rot = s.baseRot; s.state = 'idle'; continue; }
      // Only stickers away from home take a turn, so one moved sticker on a full page leaves at once.
      if (!s.ox && !s.oy && s.rot === s.baseRot && s.state === 'idle') continue;
      s.state = 'fly';
      s.fly = { ox: s.ox, oy: s.oy, r: s.rot, t: -i++ * 0.035, d: 0.5 };
    }
    this._save();
    this.invalidate();
  }

  /** Tip every sticker back and pull its layers apart (shadow, vinyl, ink, laminate). */
  setExploded(on) {
    this.explodeTarget = on ? 1 : 0;
    if (this.reduced) this.explode = this.explodeTarget;
    this._release(); this._setHover(null);
    this.invalidate();
  }

  /** Upload a caller-owned image or frame for the mirror material. No capture or playback here. */
  setMirrorSource(source, { flipX = false } = {}) {
    const gl = this.gl, mirror = this.mirror;
    if (source === null) {
      mirror.source = null;
      if (mirror.width > 0 && this.ok && !gl.isContextLost()) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, mirror.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      mirror.width = mirror.height = 0;
      this.invalidate();
      return true;
    }

    if (!this.ok || gl.isContextLost() || !mirror.texture) return false;
    const width = source.videoWidth ?? source.naturalWidth ?? source.width;
    const height = source.videoHeight ?? source.naturalHeight ?? source.height;
    if (!width || !height || width > this._maxTextureSize || height > this._maxTextureSize
        || source.complete === false || (source.videoWidth !== undefined && source.readyState < 2)) return false;

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, mirror.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    try {
      if (mirror.width === width && mirror.height === height) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      }
    } catch (_) {
      // E.g. a tainted canvas or video served without CORS.
      return false;
    }
    Object.assign(mirror, { source, width, height, flipX });
    this.invalidate();
    return true;
  }

  toFront(s) {
    const i = this.stickers.indexOf(s);
    if (i >= 0 && i < this.stickers.length - 1) { this.stickers.splice(i, 1); this.stickers.push(s); }
  }

  invalidate() { this._redraw = true; this._wake(); }
  // A frame that only draws if something on screen changed, see _tick.
  _wake() { if (!this._raf && this.ok) this._raf = requestAnimationFrame(this._tick); }

  hitTest(x, y, slop) {
    for (let i = this.stickers.length - 1; i >= 0; i--) {
      const s = this.stickers[i];
      if (!s.contains(x, y, slop)) continue;
      // A sticker lying flat can't be peeled from its middle, and covers whatever is below it there.
      if (this.opts.peelFrom !== 'anywhere' && !s.nearEdge(x, y, slop)) return null;
      // All stickers share one layer. Ask the browser whether a control or dialog is above it,
      // including on the first touch, when hover hasn't enabled the catcher yet.
      const { style } = this.catcher, previous = style.pointerEvents;
      if (previous !== 'auto') style.pointerEvents = 'auto';
      const top = document.elementFromPoint(x - window.scrollX, y - window.scrollY);
      if (previous !== 'auto') style.pointerEvents = previous;
      return top === this.catcher ? s : null;
    }
    return null;
  }

  // ------------------------------------------------------------ page geometry

  // The canvas is a window a little taller than the viewport, positioned in the document so it
  // scrolls with the page. Each frame it is moved to wherever the viewport is and redrawn.
  // Brightness (0..1) of the first opaque background behind an element.
  _groundOf(el) {
    if (!this._probe) { const c = document.createElement('canvas'); c.width = c.height = 1; this._probe = c.getContext('2d', { willReadFrequently: true }); }
    const g = this._probe;
    for (let node = el || document.body; node && node.nodeType === 1; node = node.parentElement) {
      const colour = getComputedStyle(node).backgroundColor;
      if (!colour || colour === 'transparent') continue;
      g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = colour; g.fillRect(0, 0, 1, 1);
      const d = g.getImageData(0, 0, 1, 1).data;
      if (d[3] > 127) return (0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2]) / 255;
    }
    return getComputedStyle(document.documentElement).colorScheme.indexOf('dark') >= 0 && window.matchMedia('(prefers-color-scheme: dark)').matches ? 0.07 : 1;
  }

  _measure() {
    for (const s of this.stickers) s.ground = this._groundOf(s.anchor);
    const de = document.documentElement, cv = this.canvas;
    cv.style.display = 'none';                           // so the canvas itself does not hold the page open
    this.docH = Math.max(de.scrollHeight, de.clientHeight); this.docW = de.clientWidth;
    cv.style.display = 'block';
    const r = cv.getBoundingClientRect();
    this.origin.x = r.left + window.scrollX - this._tx; this.origin.y = r.top + window.scrollY - this._ty;
    this.dpr = Math.min(this.opts.maxDpr, window.devicePixelRatio || 1);
    // phone toolbars change innerHeight while scrolling; only ever grow until the width changes
    if (window.innerWidth !== this._vw) { this._vw = window.innerWidth; this._vh = window.innerHeight; }
    else this._vh = Math.max(this._vh, window.innerHeight);
  }

  _placeWindow(sy) {
    const cv = this.canvas, win = this.win;
    const h = Math.min(this._vh + 2 * this.opts.overscan, this.docH), w = this.docW;
    const top = clamp(sy - this.opts.overscan, 0, Math.max(0, this.docH - h));
    const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
    if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; cv.style.width = w + 'px'; cv.style.height = h + 'px'; this._redraw = true; }
    const tx = -this.origin.x, ty = top - this.origin.y;
    if (tx !== this._tx || ty !== this._ty) { cv.style.transform = `translate(${tx}px,${ty}px)`; this._tx = tx; this._ty = ty; this._redraw = true; }
    win.top = top; win.w = w; win.h = h;
  }

  // ------------------------------------------------------------ input

  _listen() {
    const on = (target, type, fn, opt) => { target.addEventListener(type, fn, opt); this._off.push(() => target.removeEventListener(type, fn, opt)); };
    const cap = { capture: true }, lazy = { capture: true, passive: true }, eager = { capture: true, passive: false };
    on(window, 'pointerdown', (e) => this._down(e), cap);
    on(window, 'pointermove', (e) => this._move(e), lazy);
    on(window, 'pointerup', (e) => this._up(e), cap);
    on(window, 'deviceorientation', (e) => this._tilt(e));
    // iOS only reports orientation once asked, and it can only be asked from a tap
    const orientation = window.DeviceOrientationEvent;
    if (orientation && typeof orientation.requestPermission === 'function') {
      const ask = (e) => {
        if (e.pointerType !== 'touch' || !this.opts.gyroscope) return;
        window.removeEventListener('pointerup', ask, true);
        orientation.requestPermission().catch(() => {});
      };
      on(window, 'pointerup', ask, cap);
    }
    on(window, 'pointercancel', (e) => this._up(e, true), cap);
    on(window, 'touchstart', (e) => { if (this.active || (!this.opts.touchHold && this._touchHit(e))) e.preventDefault(); }, eager);
    on(window, 'touchmove', (e) => { if (this.active && e.cancelable) e.preventDefault(); }, eager);
    on(window, 'contextmenu', (e) => { if (this.active || this.pending) e.preventDefault(); }, cap);
    on(window, 'click', (e) => { if (this._eatClick) { this._eatClick = false; e.preventDefault(); e.stopPropagation(); } }, cap);
    on(window, 'scroll', () => this.invalidate(), lazy);
    on(window, 'resize', () => { this._dirty = true; this.invalidate(); });
    on(window, 'blur', () => this._release());
    // a theme switch changes the ground the marks sit on
    const retheme = () => { this._dirty = true; this.invalidate(); };
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    if (scheme.addEventListener) on(scheme, 'change', retheme);
    if (window.MutationObserver) {
      const watch = this._watch = new MutationObserver(retheme);
      watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
      this._off.push(() => watch.disconnect());
    }
    on(document.documentElement, 'pointerleave', () => { this.pointer.seen = false; if (!this.active) this._setHover(null); this.invalidate(); });
    on(this.canvas, 'webglcontextlost', (e) => e.preventDefault());
    on(this.canvas, 'webglcontextrestored', () => {
      this._initGL();
      for (const [key, shape] of this._shapes) if (!shape.refs) this._shapes.delete(key);
      const rebuilt = new Set();
      for (const s of this.stickers) {
        if (rebuilt.has(s.shape)) continue;
        rebuilt.add(s.shape);
        s.shape.texArt = s.shape.texSdf = null; s._buildShape(s.shape); this._upload(s.shape);
      }
    });
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => { this._dirty = true; this.invalidate(); });
      this._ro.observe(document.documentElement); this._ro.observe(document.body);
    }
  }

  _point(e) {
    const p = this.pointer;
    p.cx = e.clientX; p.cy = e.clientY; p.x = e.clientX + window.scrollX; p.y = e.clientY + window.scrollY;
    p.type = e.pointerType || 'mouse'; p.seen = true;
  }
  // How far the device has tilted from the way it is usually held, in screen axes. The resting
  // angle follows the device over a few seconds, so only turning it moves the highlights.
  _tilt(e) {
    if (!this.opts.gyroscope || e.beta == null || e.gamma == null) return;
    const a = ((screen.orientation && screen.orientation.angle) || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a);
    const x = e.gamma * c + e.beta * n, y = e.beta * c - e.gamma * n, T = this.tilt;
    if (!T.rest) { T.rest = { x, y, t: e.timeStamp }; return; }
    const k = 1 - Math.exp(-Math.max(0, e.timeStamp - T.rest.t) / 3000);
    T.rest.x += (x - T.rest.x) * k; T.rest.y += (y - T.rest.y) * k; T.rest.t = e.timeStamp;
    // 25 degrees of tilt slides the highlights about half a screen
    const px = this._vw * 0.31 / 25;
    T.x = clamp(x - T.rest.x, -40, 40) * px; T.y = clamp(y - T.rest.y, -40, 40) * px;
    this.invalidate();
  }
  _touchHit(e) { const t = e.changedTouches[0]; return !!t && !this.explodeTarget && !!this.hitTest(t.clientX + window.scrollX, t.clientY + window.scrollY, 7); }
  _selectable(on) {
    const st = document.documentElement.style;
    st.userSelect = on ? '' : 'none'; st.webkitUserSelect = on ? '' : 'none';
    // Not a theme change, so it needs no re-measure; pass on anything else that changed meanwhile.
    if (this._watch && this._watch.takeRecords().some(r => r.attributeName !== 'style')) { this._dirty = true; this.invalidate(); }
  }

  _setHover(s) {
    if (s === this.hover) return;
    this.hover = s;
    this._cursor();
    if (this.onHover) this.onHover(s);
  }
  _cursor() {
    const on = !!(this.active || this.hover);
    this.catcher.style.pointerEvents = on ? 'auto' : 'none';
    this.catcher.style.cursor = this.active ? 'grabbing' : on ? 'grab' : '';
  }

  _down(e) {
    if (this.explodeTarget || this.active || this.pending || e.button > 0 || e.isPrimary === false) return;
    this._point(e);
    const touch = e.pointerType === 'touch';
    const s = this.hitTest(this.pointer.x, this.pointer.y, touch ? 7 : 1);
    if (!s) return;
    if (touch && this.opts.touchHold > 0) {
      // A finger might be starting a scroll. Only grab if it rests on the sticker for a moment.
      this.pending = { s, id: e.pointerId, cx: e.clientX, cy: e.clientY, t: performance.now() };
      this._selectable(false);
      this._holdTimer = setTimeout(() => { const p = this.pending; if (p) { this.pending = null; this._grab(p.s, p.id); } }, this.opts.touchHold);
      return;
    }
    if (e.cancelable) e.preventDefault();
    this._grab(s, e.pointerId);
  }

  _grab(s, pointerId) {
    const P = this.pointer;
    this.pointerId = pointerId;
    this.active = s;
    this._press = { x: P.cx, y: P.cy, t: performance.now() };
    try { this.catcher.setPointerCapture(pointerId); } catch (_) {}
    s.floor = s.state === 'idle' ? s.tau : 0; s.floorNx = s.nx; s.floorNy = s.ny;
    s.state = 'peel'; s.fly = null; s.hint = null;
    s.p0x = P.x; s.p0y = P.y; s.pull = null;
    [s.gx, s.gy] = s.toLocal(P.x, P.y);
    if (P.type === 'touch' && !this.reduced) s.liftV += 90;       // a small jump tells the finger it has it
    this.toFront(s);
    this._selectable(false);
    this._setHover(s); this._cursor();
    this.invalidate();
  }

  _cancelPending() { clearTimeout(this._holdTimer); this.pending = null; this._selectable(true); }

  _move(e) {
    const p = this.pending;
    if (p && e.pointerId === p.id && Math.hypot(e.clientX - p.cx, e.clientY - p.cy) > 9) this._cancelPending();
    if (this.active && e.pointerId !== this.pointerId) return;
    this._point(e);
    this._wake();
  }

  _up(e, cancelled) {
    const p = this.pending;
    if (p && e.pointerId === p.id) {
      this._cancelPending();
      // a tap: lift a corner for a moment to show the sticker can be peeled
      if (!cancelled && !this.reduced) { const l = p.s.toLocal(this.pointer.x, this.pointer.y); p.s.hint = { t: 0, lx: l[0], ly: l[1] }; this.invalidate(); }
    }
    if (this.active && e.pointerId === this.pointerId) {
      const s = this.active, tap = !cancelled && this._tapped(e);
      this._release();
      // A mouse press that comes straight back up is a click, not a peel. It goes to the element the
      // sticker was made from, wherever the sticker now lies, so a sticker in a link still follows it.
      // A sticker over something else keeps it from being clicked, as a real one would.
      if (tap && s.anchor && s.anchor.isConnected) s.anchor.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, composed: true, view: window, detail: 1,
        clientX: e.clientX, clientY: e.clientY, screenX: e.screenX, screenY: e.screenY,
        ctrlKey: e.ctrlKey, shiftKey: e.shiftKey, altKey: e.altKey, metaKey: e.metaKey,
      }));
      // The browser's own click lands on the layer over the page: it isn't the sticker's.
      this._eatClick = true; setTimeout(() => { this._eatClick = false; }, 60);
    }
  }

  // A quick touch never grabs while touchHold is on, so a finger's tap reaches the page by itself.
  _tapped(e) {
    const p = this._press;
    return !!p && e.pointerType !== 'touch' && performance.now() - p.t < 500 && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 5;
  }

  _release() {
    const s = this.active;
    if (!s) return;
    this.active = null;
    try { this.catcher.releasePointerCapture(this.pointerId); } catch (_) {}
    this.pointerId = null;
    const moved = s.state === 'held';
    if (moved) {
      s.x = clamp(s.x, 8, this.docW - 8); s.y = clamp(s.y, 8, this.docH - 8);
      s.ox = s.x - s.hx; s.oy = s.y - s.hy;
      this._landOn(s);
    }
    s.state = 'idle'; s.rotV = 0; s.floor = 0;
    this._selectable(true);
    if (this.pointer.type === 'touch') this._setHover(null);
    this._cursor();
    if (moved) { this._save(); if (this.onChange) this.onChange(s); }
    this.invalidate();
  }

  _save() {
    if (!this.opts.persist) return;
    // Keep what is saved for stickers not on the page right now, such as ones still loading.
    const out = Object.assign({}, this.saved);
    for (const s of this.stickers) {
      if (!s.id) continue;
      const o = s.state === 'fly' ? [0, 0, 0] : s.offset;
      if (o[0] || o[1] || o[2]) out[s.id] = o; else delete out[s.id];
    }
    this.saved = out;
    try { localStorage.setItem(this.opts.persist, JSON.stringify(out)); } catch (_) {}
  }

  _detach(s) {
    const c = Math.cos(s.rot), n = Math.sin(s.rot), k = s.renderSize;
    s.state = 'held'; s.rot0 = s.rot; s.rotV = 0;
    s.pvx = s.x + (c * s.gx - n * s.gy) * k; s.pvy = s.y + (n * s.gx + c * s.gy) * k;
    s.pvvx = 0; s.pvvy = 0;
    // The flap was folded short of the pointer: the grabbed point starts where it was, and closes
    // the gap as the sticker flattens out, rather than jumping to the pointer.
    const P = this.pointer;
    s.lagX = s.pvx - (clamp(P.cx, 6, this._vw - 6) + window.scrollX); s.lagY = s.pvy - (clamp(P.cy, 6, window.innerHeight - 6) + window.scrollY);
  }

  // ------------------------------------------------------------ simulation

  // A dropped sticker sticks to the element under its centre, at the same point inside it, so a
  // reflow carries it along. Inline boxes wrap and svg parts are drawings, so it's their nearest
  // block. Off any element, or on the page itself, it keeps its offset from home.
  _landOn(s) {
    s.on = s.onPath = s.onAt = null;
    const cx = s.x - window.scrollX, cy = s.y - window.scrollY;
    let el = document.elementsFromPoint(cx, cy).find(e => e !== this.canvas && e !== this.catcher);
    while (el && (el instanceof SVGElement || /^(inline|contents)$/.test(getComputedStyle(el).display))) el = el.parentElement;
    if (!el || el === document.body || el === document.documentElement) return;
    const path = pathTo(el), r = el.getBoundingClientRect();
    if (!path || !r.width || !r.height) return;
    s.on = el; s.onPath = path; s.onAt = [(cx - r.left) / r.width, (cy - r.top) / r.height];
  }

  // Follow the anchor element: its centre is home, its width sets the scale.
  _sync(s, sx, sy) {
    if (s.anchor) {
      const r = s.anchor.getBoundingClientRect();
      const { hx, hy, scale, hidden } = s;
      s.hidden = r.width === 0;
      if (!s.hidden) { s.hx = r.left + r.width / 2 + sx; s.hy = r.top + r.height / 2 + sy; s.scale = r.width / s.width; }
      if (s.hx !== hx || s.hy !== hy || s.scale !== scale || s.hidden !== hidden) this._redraw = true;   // the layout moved it
    }
    if (s.state !== 'idle' && s.state !== 'peel') return;
    if (s.onPath && !s.on?.isConnected) s.on = findPath(s.onPath);
    const r = s.on && s.on.getBoundingClientRect();
    if (r && r.width) {
      const x = r.left + s.onAt[0] * r.width + sx, y = r.top + s.onAt[1] * r.height + sy;
      if (x !== s.x || y !== s.y) this._redraw = true;
      s.ox = x - s.hx; s.oy = y - s.hy;
    }
    s.x = s.hx + s.ox; s.y = s.hy + s.oy;
  }

  _step(s, dt) {
    const P = this.pointer;
    let tx = 0, ty = 0;
    if (s.age < 1) s.age = Math.min(1, s.age + dt / 0.16);

    if (s.state === 'peel') {
      // The pointer has dragged the grabbed point by `delta`. Fold the sticker so the trailing
      // edge lifts; once the grabbed point itself is off the page it follows the pointer.
      const d = s.toLocalVec(P.x - s.p0x, P.y - s.p0y);
      let delta = Math.hypot(d[0], d[1]);
      // The first few pixels of a drag pick the way it peels. Pulling back the other way lays
      // the flap down again rather than peeling the opposite edge.
      if (!s.pull && delta > 4) s.pull = [-d[0] / delta, -d[1] / delta];
      // Within 60 degrees of that way the whole drag counts, so the flap keeps up with the pointer as it swings.
      if (s.pull) delta = Math.max(0, Math.min(delta, -2 * (d[0] * s.pull[0] + d[1] * s.pull[1])));
      if (delta > 0.5) {
        const len = Math.hypot(d[0], d[1]), nx = -d[0] / len, ny = -d[1] / len;
        const far = s.support(nx, ny), near = s.support(-nx, -ny);
        const inset = Math.max(0, far - (s.gx * nx + s.gy * ny));
        let tau = s.tau;
        for (let i = 0; i < 5; i++) tau = inset + 0.5 * (delta + Math.PI * s.radius(tau));
        // This puts the grabbed point under the pointer. Tack only slows the first pixels of the peel
        // past it: holding back the part behind it too would leave the flap short of the pointer.
        tau = Math.min(inset + s.byTack(1.6, 1.15, 0.85) * delta, tau);
        tau = Math.max(tau, s.floor * Math.max(0, nx * s.floorNx + ny * s.floorNy));
        tx = nx * tau; ty = ny * tau;
        if (tau > s.byTack(0.48, this.opts.detachAt, 0.93) * (far + near)) this._detach(s);
      } else { tx = s.floorNx * s.floor; ty = s.floorNy * s.floor; }
    } else if (s.state === 'idle' && s.pose && !this.explodeTarget) {
      // Undocumented: a pose the page holds the sticker in while nobody touches it, so the docs can
      // show options that only matter mid-peel. { peel: 0.9, nx, ny } folds the edge towards local
      // (nx, ny) back to 90% of the way to coming off; { lift: true } holds it up like a held sticker.
      const { peel, nx = 0.6, ny = 0.8 } = s.pose;
      if (peel) {
        const far = s.support(nx, ny), near = s.support(-nx, -ny);
        const tau = peel * s.byTack(0.48, this.opts.detachAt, 0.93) * (far + near);
        tx = nx * tau; ty = ny * tau;
      }
    } else if (s.state === 'idle' && !this.explodeTarget && !this.reduced) {
      // an edge lifts towards a hovering mouse, or for a moment after a tap
      let at = null, amount = 0;
      if (s.hint) {
        s.hint.t += dt;
        if (s.hint.t > 0.7) s.hint = null; else { at = [s.hint.lx, s.hint.ly]; amount = 1.5 * Math.sin(Math.PI * Math.min(1, s.hint.t / 0.55)); }
      } else if (this.hover === s && !this.active && this.opts.hoverPeel && P.type !== 'touch') { at = s.toLocal(P.x, P.y); amount = 1; }
      if (at) {
        const [sd, gx, gy] = s.sample(at[0], at[1]);
        const e = s.hint ? 1 : smooth(Math.min(s.w, s.h) * 0.36, 0, -sd), len = Math.hypot(gx, gy);
        const lift = e * amount * s.hoverLift, n = e > 0.01 && len > 1e-4 && s.liftFrom(at[0] - gx / len * sd, at[1] - gy / len * sd, gx / len, gy / len, 0.5 * lift + 1, lift);
        if (n) { tx = n[0] * lift; ty = n[1] * lift; }
      }
    }

    if (s.state === 'peel') {
      const k = 1 - Math.exp(-dt * s.byTack(60, 42, 13));       // a clingy sticker gives way slowly
      s.fx += (tx - s.fx) * k; s.fy += (ty - s.fy) * k; s.fvx = 0; s.fvy = 0;
    } else {
      const w = s.state === 'held' ? 17 : s.byTack(11, 15, 24), z = 0.86;
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        s.fvx += (w * w * (tx - s.fx) - 2 * z * w * s.fvx) * h; s.fvy += (w * w * (ty - s.fy) - 2 * z * w * s.fvy) * h;
        s.fx += s.fvx * h; s.fy += s.fvy * h;
      }
    }
    const tau = s.tau;
    if (tau > 0.02) { s.nx = s.fx / tau; s.ny = s.fy / tau; }

    const posed = s.state === 'idle' && s.pose && s.pose.lift && !this.explodeTarget;
    let liftTarget = s.state === 'held' || posed ? this.opts.liftHeight : 0;
    if (s.state === 'fly') {
      const f = s.fly;
      f.t += dt;
      const t = clamp(f.t / f.d, 0, 1), e = 1 - t * t * (3 - 2 * t);
      s.ox = f.ox * e; s.oy = f.oy * e; s.rot = s.baseRot + (f.r - s.baseRot) * e;
      s.x = s.hx + s.ox; s.y = s.hy + s.oy;
      liftTarget = f.t > 0 && t < 0.8 ? this.opts.liftHeight : 0;
      if (t >= 1) { s.state = 'idle'; s.fly = null; }
    }
    {
      const w = liftTarget > 0 ? this.opts.liftSpring : this.opts.dropSpring, z = liftTarget > 0 ? 0.8 : 0.5;
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        s.liftV += (w * w * (liftTarget - s.lift) - 2 * z * w * s.liftV) * h;
        s.lift += s.liftV * h;
      }
    }

    if (s.state === 'held') {
      // the grabbed point stays under the pointer, once it has caught up with it after coming off;
      // the rest swings a little behind it, by up to opts.swing degrees, and settles back when it stops
      const kl = Math.exp(-dt * this.opts.catchUp);
      s.lagX *= kl; s.lagY *= kl;
      const px = clamp(P.cx, 6, this._vw - 6) + window.scrollX + s.lagX, py = clamp(P.cy, 6, window.innerHeight - 6) + window.scrollY + s.lagY;
      const kv = 1 - Math.exp(-dt * this.opts.swingSmoothing);   // the pointer's velocity, smoothed so the swing doesn't jitter
      s.pvvx += ((px - s.pvx) / dt - s.pvvx) * kv; s.pvvy += ((py - s.pvy) / dt - s.pvvy) * kv;
      s.pvx = px; s.pvy = py;
      const k = s.size, { swingStrength, swingSpring: w, swingDamping: z } = this.opts, most = this.opts.swing * Math.PI / 180;
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        const c = Math.cos(s.rot), n = Math.sin(s.rot);
        const rx = -(c * s.gx - n * s.gy), ry = -(n * s.gx + c * s.gy);
        const torque = (ry * s.pvvx - rx * s.pvvy) / k;
        s.rotV += (torque * 1.2e-4 * swingStrength - 2 * z * w * s.rotV - w * w * (s.rot - s.rot0)) * h;
        s.rot = clamp(s.rot + s.rotV * h, s.rot0 - most, s.rot0 + most);
      }
      const c = Math.cos(s.rot), n = Math.sin(s.rot), kr = s.renderSize;
      s.x = s.pvx - (c * s.gx - n * s.gy) * kr; s.y = s.pvy - (n * s.gx + c * s.gy) * kr;
    }

    const settling = Math.abs(tx - s.fx) + Math.abs(ty - s.fy) > 0.03 || Math.abs(s.fvx) + Math.abs(s.fvy) > 0.5
      || Math.abs(liftTarget - s.lift) > 0.02 || Math.abs(s.liftV) > 0.3 || s.age < 1 || !!s.hint;
    if (!settling && s.state === 'idle') { s.fx = tx; s.fy = ty; s.fvx = s.fvy = 0; s.lift = liftTarget; s.liftV = 0; }
    return settling || s.state === 'held' || s.state === 'fly';
  }

  _tick(now) {
    this._raf = 0;
    if (!this.ok) return;
    for (const [key, shape] of this._shapes) if (!shape.refs) { this._shapes.delete(key); this._free(shape); }
    let dt = (now - (this._last || now)) / 1000;
    this._last = now;
    if (!(dt > 0) || dt > 0.1) dt = 1 / 60;
    dt = Math.min(dt, 1 / 30);
    let busy = false;

    if (this._dirty) { this._dirty = false; this._measure(); }
    const sx = window.scrollX, sy = window.scrollY, P = this.pointer;
    P.x = P.cx + sx; P.y = P.cy + sy;
    for (const s of this.stickers) this._sync(s, sx, sy);
    const hover = this.hover;
    if (!this.active && !this.explodeTarget && P.type !== 'touch') this._setHover(P.seen ? this.hitTest(P.x, P.y, 1) : null);

    // highlights slide a little as the device tilts, as if the viewer moved their head
    // read the option every frame so turning it off settles the highlights back
    if (!this.opts.gyroscope) { this.tilt.x = this.tilt.y = 0; this.tilt.rest = null; }
    const ex = this.tilt.x, ey = this.tilt.y;
    const k = this.reduced ? 1 : 1 - Math.exp(-dt * 9);
    this.env.x += (ex - this.env.x) * k; this.env.y += (ey - this.env.y) * k;
    if (Math.abs(ex - this.env.x) + Math.abs(ey - this.env.y) > 0.4) busy = true;

    if (this.explode !== this.explodeTarget) {
      this.explode += (this.explodeTarget - this.explode) * (1 - Math.exp(-dt * 9));
      if (Math.abs(this.explode - this.explodeTarget) < 0.002) this.explode = this.explodeTarget; else busy = true;
    }
    for (const s of this.stickers) if (this._step(s, dt)) busy = true;
    this._placeWindow(sy);
    // A pointer moving over bare page changes nothing on screen, unless a reflective sticker in view
    // follows it. Every other reason for a frame comes through invalidate().
    if (this._redraw || busy || this.active || this.hover || this.hover !== hover || this._lit) {
      this._redraw = false;
      this._render(sx, sy);
    }
    if (busy) this.invalidate();
  }

  // ------------------------------------------------------------ drawing

  _render(sx, sy) {
    const gl = this.gl, win = this.win, e = this.explode;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.u.uView, win.w, win.h);
    gl.uniform2f(this.u.uOff, -sx, win.top - sy);          // canvas px -> viewport px, where the lights are fixed
    gl.uniform2f(this.u.uEnv, this.env.x, this.env.y);
    gl.uniform3f(this.u.uPtr, this.pointer.cx, this.pointer.cy, this.pointer.seen ? 1 : 0);
    gl.uniform1f(this.u.uShadow, this.opts.shadow);
    gl.uniform1f(this.u.uHdr, this._hdr ? this.opts.hdr : 1);
    // marks first, so every sticker sits on top of them
    if (this.opts.residue > 0) for (const s of this.stickers) {
      if (s.hidden || !s.marked) continue;
      const home = s.state === 'idle' && s.tau < 0.02 && s.lift < 0.5 && Math.abs(s.ox) + Math.abs(s.oy) < 0.5 && Math.abs(s.rot - s.baseRot) < 0.002 && e < 0.002;
      if ((home && s.age >= 1) || s.tack < 0.02) continue;   // hidden under its own sticker, or a low-tack one that leaves nothing
      const reach = (s.shape.reach + 4) * s.scale;
      if (s.hy + reach < win.top || s.hy - reach > win.top + win.h) continue;
      this._drawMark(s);
    }
    gl.uniform1f(this.u.uMark, 0);
    this._lit = false;
    for (const s of this.stickers) {
      if (s.hidden) continue;
      const reach = (s.shape.reach + 60 + 2.5 * s.tau) * s.scale + 80 * e;
      if (s.y + reach < win.top || s.y - reach > win.top + win.h) continue;
      if (s.finish.kind === 8) this._lit = true;             // lit by the pointer
      if (e < 0.002) { this._draw(s, 0, 0, 0, null); continue; }
      const gap = 40 * s.size * e;
      this._draw(s, e, 1.5 * gap, 6 * e, [1, 0, 0, 0]);
      this._draw(s, e, 0.5 * gap, 2 * e, [0.5 * e + (1 - e), 1, 1 - e, 1 - e]);
      this._draw(s, e, -0.5 * gap, 2 * e, [0.4 * e, 0, e, 0]);
      this._draw(s, e, -1.5 * gap, 2 * e, [0.3 * e, 0, 0, e]);
    }
  }

  _drawMark(s) {
    const gl = this.gl, u = this.u;
    const k = s.scale, c = Math.cos(s.baseRot), n = Math.sin(s.baseRot);
    gl.uniformMatrix3fv(u.uM, false, [c * k, n * k, 0, -n * k, c * k, 0, s.hx, s.hy - this.win.top, 1]);
    gl.uniform4f(u.uRect, -s.W / 2, -s.H / 2, s.W / 2, s.H / 2);
    gl.uniform2f(u.uSize, s.W, s.H);
    const L = this.opts.light;
    gl.uniform3f(u.uL, c * L[0] + n * L[1], -n * L[0] + c * L[1], L[2]);
    gl.uniform2f(u.uRot, c, n);
    gl.uniform1f(u.uAlpha, s.age);
    gl.uniform1f(u.uPx, 1 / (this.dpr * k));
    gl.uniform1f(u.uSeed, s.seed);
    gl.uniform1f(u.uMark, this.opts.residue * s.byTack(0, 1, 1.9));
    gl.uniform1f(u.uGround, s.ground);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.shape.texArt);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.shape.texSdf);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _draw(s, e, dy, extraLift, layers) {
    const gl = this.gl, u = this.u;
    const k = s.renderSize, c = Math.cos(s.rot), n = Math.sin(s.rot);
    // local -> canvas. In exploded view the page plane is seen from an angle (an affine squash).
    const yaw = -0.5 * e, cy = Math.cos(yaw), sy = Math.sin(yaw), squash = 1 - 0.46 * e;
    const a = c * k, b = n * k, cc = -n * k, d = c * k;
    gl.uniformMatrix3fv(u.uM, false, [cy * a - sy * b, (sy * a + cy * b) * squash, 0, cy * cc - sy * d, (sy * cc + cy * d) * squash, 0, s.x, s.y - this.win.top + dy, 1]);

    const tau = e > 0.002 ? 0 : s.tau;
    const R = s.radius(tau);
    const lift = s.lift + extraLift;
    // Room around the texture for what spills out of it. Lying flat, the shadow stays inside the
    // texture's 10px padding; a peeled flap's shadow and a glowing sticker's light reach far beyond.
    const wide = tau > 0.3 || s.finish.kind === 10;
    const margin = (wide ? 34 : 4) + 2.6 * Math.max(0, lift) + (tau > 0.3 ? 1.3 * tau + 3 * R + 24 : 0) + (s.finish.kind === 10 ? 18 : 0);
    gl.uniform4f(u.uRect, -s.W / 2 - margin, -s.H / 2 - margin, s.W / 2 + margin, s.H / 2 + margin);
    gl.uniform2f(u.uSize, s.W, s.H);
    if (tau > 0.02) gl.uniform3f(u.uFold, s.nx, s.ny, s.support(s.nx, s.ny) - tau);
    else gl.uniform3f(u.uFold, 1, 0, 1e5);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uLift, lift);
    const L = this.opts.light, S = this.opts.shadowSlope;
    gl.uniform3f(u.uL, c * L[0] + n * L[1], -n * L[0] + c * L[1], L[2]);
    gl.uniform2f(u.uSh, c * S[0] + n * S[1], -n * S[0] + c * S[1]);
    gl.uniform2f(u.uRot, c, n);
    gl.uniform4f(u.uFin, s.finish.gloss, s.finish.kind, s.finish.grain, s.showThrough);
    if (s.finish.kind === 4) {
      const { width, height, flipX } = this.mirror;
      if (width) {
        const w = s.w + 2 * s.border, h = s.h + 2 * s.border;
        const ca = Math.abs(c), sa = Math.abs(n);
        const cover = Math.max((ca * w + sa * h) / width, (sa * w + ca * h) / height);
        gl.uniform3f(u.uMirrorMap, 1 / (width * cover), 1 / (height * cover), flipX ? -1 : 1);
      } else {
        gl.uniform3f(u.uMirrorMap, 0, 0, 0);
      }
    }
    gl.uniform1f(u.uGlow, 1 - smooth(0.15, 0.5, s.ground));
    gl.uniform1f(u.uTrim, s.shape.trim ? 1 : 0);
    gl.uniform3fv(u.uPaper, s.paper);
    gl.uniform3fv(u.uBack, s.back);
    gl.uniform1f(u.uAlpha, s.age);
    gl.uniform4fv(u.uLay, layers || [1, 1, 1, 1]);
    gl.uniform1f(u.uPx, 1 / (this.dpr * k * (1 - 0.3 * e)));
    gl.uniform1f(u.uSeed, s.seed);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.shape.texArt);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, s.shape.texSdf);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}
