// Everything that flies, burns and bursts over the table. One canvas lies over the page and runs only while something is happening.
// art/sparks-0.webp to sparks-7.webp hold a row for each element and one for healing (see tools/art/sparks.mjs); the last row is white and takes any colour.
const BURST = 0, PUFF = 1, MOTE = 2, RING = 3, COMET = 4, PILLAR = 5, HEAL = 6, WHITE = 7;
const RUNES = 0, CLAWS = 1, DOME = 2, SKULL = 3, CRACK = 4, FLARE = 5;
const LINE = [['#ff5a14', '#ffe9a8'], ['#2f9bff', '#e4f8ff'], ['#86c21e', '#f2ffb4'], ['#4fe0d6', '#f4ffff'], ['#ffb52e', '#fffbe0'], ['#a23cff', '#f4dcff'], ['#28e07e', '#eafff0']];
const SOLID = new Set(['1,2', '2,2', '3,2', '5,2', '6,2', '2,1', '5,1', '2,4', '2,5']);   // matter, not light
const Z = 384;   // one picture on the sheet
const TAU = Math.PI * 2, { sin, cos, min, max, random, PI } = Math;
const ease = t => 1 - (1 - t) ** 3, mix = (a, b, t) => a + (b - a) * t, fade = (t, a = .15, b = .6) => min(1, t / a) * min(1, (1 - t) / (1 - b));

let cv = null, c = null, sheet = [], marks = null, list = [], on = false, now = 0, lag = 0, hold = 0, prev = 0;
const still = () => document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion:reduce)').matches;
export function preload() {
  // One strip for each row, so the phone only unpacks the elements that are in play.
  sheet = Array.from({ length: 8 }, (_, k) => Object.assign(new Image(), { src: `art/sparks-${k}.webp` })); marks = new Image(); marks.src = 'art/sigils.webp';
}
function wake() {
  if (!sheet.length) preload();
  if (!cv) { cv = document.createElement('canvas'); cv.id = 'fx'; cv.setAttribute('aria-hidden', 'true'); c = cv.getContext('2d'); }
  if (!cv.isConnected) document.body.append(cv);
  const D = min(devicePixelRatio || 1, document.body.classList.contains('lite') ? 1.5 : 2.5), w = Math.round(innerWidth * D), h = Math.round(innerHeight * D);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  c.setTransform(D, 0, 0, D, 0, 0); c.imageSmoothingQuality = 'high';
  if (!on) { on = true; hold = 0; prev = performance.now(); requestAnimationFrame(frame); }
}
function frame(t) {
  if (hold > 0) { const d = min(hold, max(0, t - prev)); lag += d; hold -= d; }   // a heavy blow stops time for a moment
  prev = t; t -= lag; now = t;
  c.clearRect(0, 0, innerWidth, innerHeight);
  const live = list; list = [];   // an effect may start others while it is drawn
  for (const e of live) {
    e.at ??= t + e.wait; const k = (t - e.at) / e.dur;
    if (k >= 1) { e.end?.(); continue; }
    if (k >= 0 && !e.top) { c.save(); e.draw(k, t); c.restore(); }
    list.push(e);
  }
  for (const e of live) if (e.top && t >= e.at && t < e.at + e.dur) { c.save(); e.draw((t - e.at) / e.dur, t); c.restore(); }   // numbers lie over everything
  if (list.length) requestAnimationFrame(frame); else { on = false; c.clearRect(0, 0, innerWidth, innerHeight); cv.remove(); }
}
const add = (wait, dur, draw, end, top) => { list.push({ wait, dur, draw, end, top }); wake(); };
export function clear() { list = []; }
export const freeze = ms => { hold = max(hold, ms); };

const painted = row => sheet[row]?.naturalWidth;
const tints = new Map(), stands = new Map();
function standing(row) {   // a pillar whose foot melts into the floor
  if (stands.has(row)) return stands.get(row);
  const t = document.createElement('canvas'); t.width = t.height = Z; const x = t.getContext('2d'), g = x.createLinearGradient(0, Z * .74, 0, Z);
  if (!painted(row)) return t; x.drawImage(sheet[row], PILLAR * Z + 2, 2, Z - 4, Z - 4, 0, 0, Z, Z); g.addColorStop(0, '#0000'); g.addColorStop(1, '#000'); x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, Z, Z);
  stands.set(row, t);
  return t;
}
function tinted(col, colour) {   // the white shapes, in any colour
  const key = col + colour; if (tints.has(key)) return tints.get(key);
  const t = document.createElement('canvas'); t.width = t.height = Z; const x = t.getContext('2d');
  if (!painted(WHITE)) return t; x.drawImage(sheet[WHITE], col * Z, 0, Z, Z, 0, 0, Z, Z); x.globalCompositeOperation = 'source-atop'; x.fillStyle = colour; x.fillRect(0, 0, Z, Z);
  tints.set(key, t);
  return t;
}
function put(row, col, x, y, size, a = 1, rot = 0, sx = 1, sy = 1, colour = '') {
  if (a <= .004 || size <= 0 || !painted(colour ? WHITE : row)) return;
  c.globalCompositeOperation = SOLID.has(row + ',' + col) ? 'source-over' : 'lighter'; c.globalAlpha = min(1, a);
  c.translate(x, y); if (rot) c.rotate(rot); if (sx !== 1 || sy !== 1) c.scale(sx, sy);
  if (colour) c.drawImage(tinted(col, colour), -size / 2, -size / 2, size, size); else c.drawImage(sheet[row], col * Z + 1, 1, Z - 2, Z - 2, -size / 2, -size / 2, size, size);
  if (sx !== 1 || sy !== 1) c.scale(1 / sx, 1 / sy); if (rot) c.rotate(-rot); c.translate(-x, -y);
}

// ---------- the pieces
// Motes move the way their element does: embers climb, drops and stones fall, feathers and leaves drift, bats flap away.
function motes(wait, x, y, row, n, power = 1, size = 1) {
  const all = Array.from({ length: n }, () => ({ a: random() * TAU, v: (.35 + random()) * 150 * power, s: (.6 + random() * .8) * [17, 15, 24, 30, 26, 34, 22][row] * size, r: random() * TAU, w: (random() - .5) * 9, l: .6 + random() * .4 }));
  add(wait, 1100, t => {
    for (const m of all) {
      const k = t / m.l; if (k >= 1) continue;
      const go = ease(k) * m.v, falls = row === 1 || row === 2, s = m.s * (row === 0 || row === 4 ? 1 - k * .7 : 1);
      let px = x + cos(m.a) * go, py = y + sin(m.a) * go * (falls ? .7 : 1);
      if (falls) py += -130 * power * k + 420 * k * k; else if (row === 0) { py -= 90 * k * k; px += sin(k * 9 + m.r) * 7; } else if (row === 3 || row === 6) { py += 34 * k * k * (row === 3 ? 1 : -1.6); px += sin(k * 7 + m.r) * 20; } else if (row === 5) py -= 70 * k;
      const rot = row === 1 ? 0 : row === 5 ? sin(m.r) * .4 : m.r + m.w * k;
      put(row, MOTE, px, py, s, min(1, (1 - k) * 2.2), rot, 1, row === 5 ? .45 + .55 * Math.abs(sin(k * 26 + m.r)) : 1);
    }
  });
}
function burst(wait, x, y, row, size) {
  const turn = random() * TAU, spin = row === 3 ? 2.6 : row === 5 ? -1.2 : .35;
  add(wait, 620, t => { put(WHITE, FLARE, x, y, size * 1.5 * ease(min(1, t * 3)), (1 - t) ** 3 * 1.1, 0, 1, 1, LINE[row][1]); put(row, BURST, x, y, size * (.35 + .85 * ease(t)), fade(t, .06, .35), turn + spin * ease(t)); if (t < .5) put(row, BURST, x, y, size * (.2 + .7 * ease(t * 2)), 1 - t * 2, -turn); });
  add(wait + 40, 700, t => put(row, RING, x, y, size * (.3 + 1.75 * ease(t)), (1 - t) ** 1.6, turn));
  const puffs = Array.from({ length: 6 }, (_, i) => [i / 6 * TAU + random(), .25 + random() * .35, random() * TAU]);
  add(wait + 30, 900, t => puffs.forEach(([a, d, r]) => put(row, PUFF, x + cos(a) * size * d * ease(t), y + sin(a) * size * d * ease(t) - (row === 1 || row === 2 ? -18 : 26) * t, size * (.35 + .45 * t), fade(t, .1, .2) * .75, r + t * (row === 3 ? 4 : .8))));
}
function pillar(wait, x, y, row, w, h, dur = 750) {   // rises from the lower edge of whoever it strikes
  const falls = row === 4;
  add(wait, dur, t => {
    const up = ease(min(1, t * (row === 2 ? 5 : 3.4))), a = fade(t, .04, .55);
    c.globalCompositeOperation = SOLID.has(row + ',5') ? 'source-over' : 'lighter'; c.globalAlpha = a;
    const H = h * (falls ? 1 : up), W = w * (falls ? .3 + .7 * up : 1) * (1 + .05 * sin(t * 40)), f = row === 3 && (t * 14 | 0) % 2 ? -1 : 1;
    c.translate(x, y); c.scale(f, 1); c.drawImage(standing(row), -W / 2, -H * 1, W, H * 1.16);
  });
}
const curve = (a, b, bend) => { const mx = (a.x + b.x) / 2 - (b.y - a.y) * bend, my = (a.y + b.y) / 2 + (b.x - a.x) * bend; return t => ({ x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * mx + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * my + t * t * b.y }); };
function comet(wait, a, b, row, size, dur, bend = 0, long = 1) {
  const at = curve(a, b, bend), jit = Array.from({ length: 9 }, () => [(random() - .5) * 14, random() * TAU]);
  add(wait, dur * 1.25, k => {
    const t = min(1, k * 1.25), q = t * t * (1.6 - .6 * t), p = at(q), o = at(max(0, q - .03)), n = at(min(1, q + .01)), rot = Math.atan2(n.y - o.y, n.x - o.x);
    for (let i = 8; i > 0; i--) { const s = q - i * .055; if (s > 0) { const z = at(s); put(row, PUFF, z.x + jit[i][0], z.y + jit[i][1], size * (.28 + .05 * i), (1 - i / 9) * .6 * (k > .8 ? (1 - k) * 5 : 1), jit[i][1] + t * 3); } }
    if (k < .8) put(row, COMET, p.x - cos(rot) * size * .24 * long, p.y - sin(rot) * size * .24 * long, size, 1, rot, 1.25 * long, 1);
  });
}
function lightning(wait, a, b, row, dur, width = 1) {
  let last = -1, path = [];
  const zig = (p, q, rough, n) => { let pts = [p, q]; for (let i = 0; i < n; i++) { const out = []; for (let j = 0; j < pts.length - 1; j++) { const u = pts[j], v = pts[j + 1]; out.push(u, { x: (u.x + v.x) / 2 + (random() - .5) * rough, y: (u.y + v.y) / 2 + (random() - .5) * rough }); } out.push(pts.at(-1)); pts = out; rough *= .55; } return pts; };
  add(wait, dur, t => {
    const tick = t * dur / 48 | 0;
    if (tick !== last) { last = tick; const main = zig(a, b, Math.hypot(b.x - a.x, b.y - a.y) * .30 + 14, 5); path = [main, ...[8, 15, 23].map(i => { const u = main[i], g = random() * TAU; return zig(u, { x: u.x + cos(g) * 55, y: u.y + sin(g) * 55 }, 26, 3); })]; }
    c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
    for (const [w, col, al] of [[17, LINE[row][0], .22], [7, LINE[row][0], .65], [2.6, LINE[row][1], 1]]) path.forEach((pts, i) => { c.globalAlpha = al * fade(t, .05, .6); c.strokeStyle = col; c.lineWidth = w * width * (i ? .5 : 1); c.beginPath(); pts.forEach((p, j) => j ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)); c.stroke(); });
  });
}
// A sigil slams down inside a turning circle of runes. n is its place on art/sigils.webp.
function stamp(wait, n, x, y, size, colour, dur = 800) {
  add(wait, dur, t => {
    const a = fade(t, .12, .62), k = 1 + 1.6 * (1 - ease(min(1, t * 4)));
    put(WHITE, RUNES, x, y, size * 2.1 * (.6 + .4 * ease(min(1, t * 2.5))), a * .9, t * 1.8, 1, 1, colour); put(WHITE, RUNES, x, y, size * 1.35, a * .5, -t * 2.6, 1, 1, colour);
    if (marks.naturalWidth) { const u = marks.naturalWidth / 8; c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; const s = size * k; c.drawImage(marks, n % 8 * u, (n / 8 | 0) * u, u, u, x - s / 2, y - s / 2, s, s); }
    if (t > .22 && t < .6) put(WHITE, FLARE, x, y, size * 2.6, (.6 - t) * 2, 0, 1, 1, colour);
  });
}
function dome(wait, x, y, size, colour, breaks = false) {
  add(wait, 800, t => put(WHITE, DOME, x, y, size * (.7 + .3 * ease(min(1, t * 4))) * (1 + (breaks ? .5 * max(0, t - .4) : 0)), fade(t, .1, breaks ? .4 : .55), 0, 1, 1, colour));
  if (breaks) { add(wait + 300, 500, t => put(WHITE, CRACK, x, y, size * 1.1, 1 - t, .4, 1, 1, '#ffffff')); }
}
function number(wait, x, y, text, good) {
  add(wait, 1250, t => {
    const s = t < .16 ? .4 + 5.2 * t : t < .28 ? 1.23 - (t - .16) * 1.9 : 1, a = min(1, (1 - t) * 3.2);
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = a; c.translate(x, y - 44 * ease(t)); c.scale(s, s); c.font = '700 58px Grenze, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const d = c.createRadialGradient(0, 0, 8, 0, 0, 62); d.addColorStop(0, '#050208d8'); d.addColorStop(.55, '#05020899'); d.addColorStop(1, '#05020800'); c.fillStyle = d; c.fillRect(-64, -64, 128, 128);
    c.shadowColor = good ? '#1dff8f' : '#ff3a1c'; c.shadowBlur = 22; c.strokeStyle = '#0a0508'; c.lineWidth = 11; c.strokeText(text, 0, 0); c.shadowBlur = 0;
    const g = c.createLinearGradient(0, -26, 0, 26); for (const [k, v] of good === null ? [[0, '#fff'], [1, '#a9b9cf']] : good ? [[0, '#fbffe6'], [.5, '#8dffbe'], [1, '#12a85c']] : [[0, '#ffffff'], [.5, '#ffe0c2'], [1, '#ff5a3c']]) g.addColorStop(k, v);
    c.fillStyle = g; c.fillText(text, 0, 0);
  }, null, true);
}
function glare(wait, row, strength) {   // the whole hall lights up
  add(wait, 420, t => { const g = c.createRadialGradient(innerWidth / 2, innerHeight * .4, 0, innerWidth / 2, innerHeight * .4, innerHeight * .75); g.addColorStop(0, LINE[row][1]); g.addColorStop(.3, LINE[row][0]); g.addColorStop(1, 'transparent'); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - t) ** 2 * strength; c.fillStyle = g; c.fillRect(0, 0, innerWidth, innerHeight); });
}
function slash(wait, x, y, size, colour, rot = 0) { add(wait, 420, t => { const k = ease(min(1, t * 3)); put(WHITE, CLAWS, x, y, size * (.6 + .5 * k), (1 - t) ** 1.3, rot, 1, .3 + .7 * k, colour); }); }
function stream(wait, a, b, row, dur, n = 16) {   // life, drawn out of one and into another
  const all = Array.from({ length: n }, (_, i) => [curve(a, b, (random() - .5) * .9), i / n * .5, 12 + random() * 20]);
  add(wait, dur, t => all.forEach(([at, d, s]) => { const k = (t - d) / .5; if (k <= 0 || k >= 1) return; const p = at(k * k), q = at(max(0, k * k - .05)); put(row, PUFF, q.x, q.y, s * 1.6, .5); put(row, row === HEAL ? PUFF : BURST, p.x, p.y, s * 1.5, 1); }));
}

// A light that runs once around the edge of a seat.
export function trace(r, row, wait = 0, dur = 720) {
  if (still()) return;
  const P = 2 * (r.width + r.height), at = s => { s = (s % P + P) % P; return s < r.width ? [r.x + s, r.y] : s < r.width + r.height ? [r.right, r.y + s - r.width] : s < 2 * r.width + r.height ? [r.right - (s - r.width - r.height), r.bottom] : [r.x, r.bottom - (s - 2 * r.width - r.height)]; };
  add(wait, dur, t => {
    c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    for (const off of [0, P / 2]) for (let i = 0; i < 16; i++) {
      const s = ease(t) * P * .75 + off - i * 7, a = at(s), b = at(s - 7), f = (1 - i / 16) * fade(t, .1, .55); if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 11) continue;
      for (const [w, col, al] of [[9, LINE[row][0], .3], [3, LINE[row][1], 1]]) { c.globalAlpha = al * f; c.strokeStyle = col; c.lineWidth = w * (1 - i / 20); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }
      if (!i) put(WHITE, FLARE, a[0], a[1], 64, f, 0, 1, 1, LINE[row][0]);
    }
  });
}
// What an element leaves behind on whoever it struck: flames, frost, dust, wind, light or smoke.
function linger(wait, r, row) {
  const n = max(5, min(12, Math.round(r.width / 26))), falls = row === 1 || row === 2, all = Array.from({ length: n }, (_, i) => ({ x: r.x + r.width * (i + .5) / n + (random() - .5) * 12, d: random() * .45, s: .7 + random() * .7, r: random() * TAU, h: 30 + random() * 46 }));
  add(wait, 1700, t => { for (const m of all) { const k = (t - m.d) / .55; if (k <= 0 || k >= 1) continue; const y = falls ? r.y + 6 + (r.height + 10) * k * k : r.bottom - 6 - m.h * k, x = m.x + sin(k * 6 + m.r) * (row === 3 ? 22 : 5); put(row, PUFF, x, y, (row === 2 ? 30 : 42) * m.s * (1 - k * .45), fade(k, .2, .35) * .62, m.r + k * (row === 3 ? 5 : .8)); if (k > .3) put(row, MOTE, x + sin(m.r) * 9, y - 8 * k, 15 * m.s, (1 - k) * 1.2, m.r + k * 3); } });
}
// Shafts of light turn around the hex while it gathers itself.
function rays(wait, x, y, row, size, dur) {
  const all = Array.from({ length: 11 }, (_, i) => [i / 11 * TAU + random() * .4, .05 + random() * .1, .6 + random() * .6]);
  add(wait, dur, t => {
    const a = fade(t, .45, .7); c.translate(x, y); c.rotate(t * .7); c.globalCompositeOperation = 'lighter';
    for (const [g, w, l] of all) { const L = size * l * (.5 + .7 * ease(t)), q = c.createLinearGradient(0, 0, cos(g) * L, sin(g) * L); q.addColorStop(0, LINE[row][1]); q.addColorStop(.25, LINE[row][0]); q.addColorStop(1, 'transparent'); c.globalAlpha = a * .085; c.fillStyle = q; for (let j = 1; j <= 5; j++) { const o = w * j / 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(cos(g - o) * L, sin(g - o) * L); c.lineTo(cos(g + o) * L, sin(g + o) * L); c.fill(); } }   // soft at the sides
  });
}
// Burning away: cloudy noise eats the picture from its lower edge, and the edge of the hole glows.
const FR = 20, BW = 112, BH = 156;
let ash = null;
function ashes() {
  if (ash) return ash;
  const grid = (w, h) => { const a = Float32Array.from({ length: (w + 1) * (h + 1) }, random); return (x, y) => { const X = x * w, Y = y * h, i = min(w - 1, X | 0), j = min(h - 1, Y | 0), u = X - i, q = Y - j, e = u * u * (3 - 2 * u), f = q * q * (3 - 2 * q), at = (i, j) => a[j * (w + 1) + i]; return mix(mix(at(i, j), at(i + 1, j), e), mix(at(i, j + 1), at(i + 1, j + 1), e), f); }; };
  const layers = [[3, 4, .5], [7, 10, .28], [15, 21, .15], [31, 43, .07]].map(([w, h, k]) => [grid(w, h), k]), N = new Float32Array(BW * BH);
  for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const u = x / BW, q = y / BH; N[y * BW + x] = layers.reduce((s, [f, k]) => s + f(u, q) * k, 0) * .62 + (1 - q) * .3 + (1 - Math.abs(u - .5) * 2) * .08; }
  const make = of => { const t = document.createElement('canvas'); t.width = BW * FR; t.height = BH; const x = t.getContext('2d'), d = x.createImageData(t.width, BH); for (let f = 0; f < FR; f++) { const cut = .1 + f / (FR - 1) * .86; for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const o = (j * t.width + f * BW + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = 255 * of(N[j * BW + i] - cut, f); } } x.putImageData(d, 0, 0); return `url(${t.toDataURL()})`; };
  const step = (a, b, x) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return ash = { body: make((d, f) => f ? step(0, .018, d) : 1), edge: make((d, f) => f && f < FR - 1 ? step(0, .012, d) * (1 - step(.012, .06, d)) : 0) };
}
export function burn(el, row, dur, at) {
  if (!el || still()) return;
  const A = ashes(), veil = (e, pic) => { for (const p of ['mask', 'webkitMask']) { e.style[p + 'Image'] = pic; e.style[p + 'Size'] = `${FR * 100}% 100%`; e.style[p + 'Repeat'] = 'no-repeat'; } e.animate([{ maskPosition: '0% 0', webkitMaskPosition: '0% 0' }, { maskPosition: '100% 0', webkitMaskPosition: '100% 0' }], { duration: dur, easing: `steps(${FR - 1},end)`, fill: 'forwards' }); };
  const host = el.parentElement, rim = document.createElement('div'), glow = document.createElement('div');
  rim.style.cssText = `position:absolute;left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px;pointer-events:none;z-index:9;filter:drop-shadow(0 0 3px ${LINE[row][0]}) drop-shadow(0 0 9px ${LINE[row][0]})`; glow.style.cssText = `width:100%;height:100%;background:${LINE[row][1]}`;
  rim.append(glow); host.append(rim); veil(el, A.body); veil(glow, A.edge); setTimeout(() => rim.remove(), dur);
  const r = at || (b => ({ x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height }))(el.getBoundingClientRect());
  const bits = Array.from({ length: 30 }, () => ({ x: (random() - .5) * r.w, d: random() * .5, s: .6 + random(), r: random() * TAU }));   // what it was made of is drawn into the middle
  add(0, dur * 1.5, t => { for (const b of bits) { const k = (t - b.d) / .5; if (k <= 0 || k >= 1) continue; const y0 = r.h * (.5 - b.d * 1.5), q = k * k; put(row, k < .5 ? PUFF : MOTE, r.x + b.x * (1 - q) + sin(k * 7 + b.r) * 9, r.y + y0 * (1 - q), 24 * b.s * (1 - k * .5), fade(k, .15, .6), b.r + k * 4); } });
}
// The table itself takes the blow.
export function punch(el, n) {
  if (!el || still()) return;
  const p = min(1, n / 34), k = 2.5 + 11 * p, steps = 7; if (n >= 18) freeze(50 + 70 * p);
  el.animate([{ transform: 'none' }, ...Array.from({ length: steps }, (_, i) => { const d = (1 - i / steps) ** 1.5, g = i * 2.4 + random(); return { transform: `translate(${(cos(g) * k * d).toFixed(1)}px,${(sin(g * 1.3) * k * d).toFixed(1)}px) rotate(${(sin(g) * .55 * p * d).toFixed(2)}deg) scale(${(1 + .035 * p * d).toFixed(3)})` }; }), { transform: 'none' }], { duration: 300 + 260 * p, easing: 'linear' });
}

// ---------- the moments
const mid = r => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const BOLT = 0, NOVA = 1, SHIFT = 2, SWELL = 3, INVERT = 4, BRAND = 5, CHAIN = 6, PIERCE = 7, LEECH = 8, JUDGE = 9, TRADE = 10;

// A strand is woven: its element gathers at the hex, and the sign of its form flares up.
export function weave({ el, el2, form, heal }, hex) {
  if (still()) return;
  const p = mid(hex), s = hex.width, row = heal ? HEAL : el, turn = random() * TAU;
  add(0, 420, t => { for (let i = 0; i < 10; i++) { const a = turn + i / 10 * TAU + t * 3.5, d = s * 1.05 * (1 - ease(t)); put(el2 !== undefined && i % 2 ? el2 : el, PUFF, p.x + cos(a) * d, p.y + sin(a) * d, s * .34, fade(t, .3, .7) * .8, a); } });
  burst(330, p.x, p.y, el, s * .85); if (el2 !== undefined) burst(430, p.x, p.y, el2, s * .7); if (heal) burst(430, p.x, p.y, row, s * .7);
  motes(340, p.x, p.y, el, 12, .9); stamp(240, 6 + form, p.x, p.y - s * .06, s * .42, LINE[el][0], 900);
}

// The hex is turned: runes race round it, four fires chase each other along its rim, and a comet carries every target to the next seat.
export function whirl(hex, dir, row, pairs) {
  if (still()) return;
  const p = mid(hex), S = hex.width, col = LINE[row][0], slow = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
  add(0, 1250, t => { const a = fade(t, .15, .7), g = dir * slow(t) * TAU; put(WHITE, RUNES, p.x, p.y, S * (1.5 + .25 * t), a, g, 1, 1, col); put(WHITE, RUNES, p.x, p.y, S * 1.2, a * .6, -g * 1.3, 1, 1, LINE[4][0]); });
  add(0, 1150, t => { c.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 4; k++) for (let i = 0; i < 15; i++) { const g = k / 4 * TAU + dir * (slow(t) * TAU * 1.15 - i * .062 * Math.sin(t * Math.PI)), d = S * (.56 + .05 * Math.sin(t * 9 + k)), f = (1 - i / 15) * fade(t, .12, .75); put(i ? row : WHITE, i ? PUFF : FLARE, p.x + cos(g) * d, p.y + sin(g) * d, S * (i ? .24 - i * .011 : .34), f * .9, g, 1, 1, i ? '' : LINE[row][1]); } });
  pairs.forEach(([a, b], i) => { const w = 260 + i * 110, A = mid(a), B = mid(b); comet(w, A, B, row, 120, 620, -.28 * dir); burst(w + 600, B.x, B.y, row, 150); motes(w + 600, B.x, B.y, row, 9, .9); });
}

// The hex lands. Every form strikes in its own way, in the colours and matter of its element.
// targets: { rect, n } with the life won or lost, in the order they are struck. hit(i) is called as each blow arrives.
// Answers how long it takes until the last blow has been seen.
export function land({ el, form, heal, amt }, hex, from, targets, { hit = () => {}, slow = 1 } = {}) {
  if (still() || !targets.length) { targets.forEach((_, i) => hit(i)); return 0; }
  const o = mid(hex), row = heal ? HEAL : el, big = min(1.9, .85 + amt / 26), S = hex.width, col = LINE[row][0], ends = [];
  const strike = (i, when, extra = 0) => {
    const { rect, n } = targets[i], p = mid(rect), wide = rect.width > innerWidth * .6, size = (wide ? 200 : 150) * big, x = wide ? rect.x + rect.width * .3 : p.x, good = n > 0, r = n > 0 ? HEAL : row;
    add(when, 1, () => {}, () => hit(i));
    if (!n) { dome(when, x, p.y, wide ? 190 : 150, '#9fd8ff'); add(when + 60, 420, t => put(row, RING, x, p.y, size * (.5 + ease(t)), (1 - t) * .7)); number(when + 60, x, p.y, '0', null); ends.push(when + 900); return; }
    burst(when, x, p.y, r, size + extra); motes(when, x, p.y, r, 10 + min(22, Math.abs(n)), .75 + big * .3, big * .85); glare(when, r, min(.42, .12 + Math.abs(n) / 70) / targets.length ** .8);   // many blows share one flash, so the screen never turns white
    if (good) pillar(when, x, rect.y + rect.height + 8, HEAL, wide ? 190 : 130, 190 * big, 1000); else { add(when, 700, t => put(WHITE, CRACK, x, p.y, size * 1.15, (1 - t) ** 2, i, 1, 1, LINE[r][1])); if (el === 2 || el === 0) pillar(when + 30, x, rect.y + rect.height + 8, r, (wide ? 210 : 140), 130 * big, 700); }
    linger(when + 140, rect, r); number(when + 70, x, p.y, (good ? '+' : '−') + Math.abs(n), good); ends.push(when + 1050);
  };
  const charge = (when, dur, to = 1) => rays(when, o.x, o.y, row, S * (1 + .5 * to) * min(1.5, big), dur + 260) || add(when, dur, t => { const k = ease(t); put(row, BURST, o.x, o.y, S * (.4 + .5 * k * to), .9 * min(1, t * 4), t * 5); put(row, RING, o.x, o.y, S * (1.9 - 1.3 * k), k * .8, -t * 3); put(WHITE, FLARE, o.x, o.y, S * k * 1.3, k, 0, 1, 1, LINE[row][1]); });
  const at = i => { const r = targets[i].rect, p = mid(r); return r.width > innerWidth * .6 ? { x: r.x + r.width * .3, y: p.y } : p; }, every = f => targets.forEach((_, i) => f(i, at(i)));
  if (form === BOLT) { charge(0, 260, .7); every((i, p) => { const w = 240 + i * 130; lightning(w, o, p, row, 380, 1.1 * big); lightning(w + 60, o, p, row, 300, .7); strike(i, w + 70); }); }
  else if (form === NOVA) { charge(0, 380, 1.2); burst(360, o.x, o.y, row, S * 1.5); motes(360, o.x, o.y, row, 26, 2.1, 1.1); add(370, 760, t => { const k = ease(t); put(row, RING, o.x, o.y, innerHeight * 1.5 * k, (1 - t) ** 1.2); put(row, RING, o.x, o.y, innerHeight * 1.1 * k, (1 - t) * .7, 1); }); every((i, p) => { strike(i, 620); if (targets[i].n) pillar(600, p.x, targets[i].rect.y + targets[i].rect.height + 10, row, 170, 250 * big, 850); }); }
  else if (form === SHIFT) { charge(0, 240, .6); every((i, p) => { const w = 200 + i * 140, side = i % 2 ? -1 : 1; comet(w, o, p, row, 130 * big, 520, .75 * side); comet(w + 90, o, p, row, 76 * big, 520, -.6 * side); strike(i, w + 430); }); }
  else if (form === SWELL) { charge(0, 620, 2.4); add(0, 640, t => put(WHITE, RUNES, o.x, o.y, S * (1 + 1.3 * t), t, t * 3, 1, 1, col)); every((i, p) => { const w = 600 + i * 150; comet(w, o, p, row, 250 * big, 420); strike(i, w + 360, 70); }); }
  else if (form === INVERT) { charge(0, 300, .8); every((i, p) => { const w = 260 + i * 140, line = curve(o, p, 0), other = heal ? el : HEAL; add(w, 620, t => { const q = line(t * t), a = t * 15, d = 34 * (1 - t); for (const s of [1, -1]) for (let j = 0; j < 5; j++) { const z = line(max(0, t - j * .03) ** 2); put(s > 0 ? row : other, PUFF, z.x + cos(a - j * .35) * d * s, z.y + sin(a - j * .35) * d * s, 66 - j * 9, 1 - j * .19); } put(WHITE, FLARE, q.x, q.y, 90, 1, 0, 1, 1, '#ffffff'); }); strike(i, w + 560); }); }
  else if (form === BRAND) { charge(0, 260, .6); every((i, p) => { const w = 220 + i * 140; comet(w, o, p, row, 100 * big, 330, .2); stamp(w + 280, el, p.x, p.y, 92, col, 900); add(w + 260, 380, t => put(WHITE, RUNES, p.x, p.y, 420 - 290 * ease(t), fade(t, .2, .8), -t * 4, 1, 1, col)); strike(i, w + 560); }); }
  else if (form === CHAIN) { charge(0, 280, .8); let q = o; every((i, p) => { const w = 260 + i * 260, a = q; lightning(w, a, p, row, 620 + (targets.length - i) * 200, 1.15); add(w, 700, t => { for (let j = 0; j < 9; j++) { const k = (j + .5) / 9; if (k > t * 5) continue; const x = mix(a.x, p.x, k), y = mix(a.y, p.y, k), g = Math.atan2(p.y - a.y, p.x - a.x); c.globalCompositeOperation = 'lighter'; c.globalAlpha = fade(t, .05, .6); c.strokeStyle = LINE[row][1]; c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, 15, j % 2 ? 4 : 9, g, 0, TAU); c.stroke(); } }); strike(i, w + 90); q = p; }); }
  else if (form === PIERCE) { charge(0, 300, .7); every((i, p) => { const w = 290 + i * 130, g = Math.atan2(p.y - o.y, p.x - o.x), far = { x: p.x + cos(g) * 260, y: p.y + sin(g) * 260 }; comet(w, o, far, row, 150 * big, 260, 0, 2.1); add(w + 90, 520, t => { c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (const [lw, cl] of [[16, col], [4, LINE[row][1]]]) { c.globalAlpha = (1 - t) ** 2 * (lw > 9 ? .4 : 1); c.strokeStyle = cl; c.lineWidth = lw * (1 - t); c.beginPath(); c.moveTo(o.x, o.y); c.lineTo(far.x, far.y); c.stroke(); } }); slash(w + 110, p.x, p.y, 190 * big, LINE[row][1], g); strike(i, w + 120); }); }
  else if (form === LEECH) { charge(0, 260, .5); every((i, p) => { const w = 220 + i * 130; comet(w, o, p, row, 96 * big, 320, .3); slash(w + 290, p.x, p.y, 200 * big, col); strike(i, w + 300); if (!heal && targets[i].n < 0 && from) { stream(w + 480, p, mid(from), HEAL, 900); stream(w + 440, p, mid(from), row, 800, 10); ends.push(w + 1350); } }); }
  else if (form === JUDGE) { charge(0, 340, 1); every((i, p) => { const w = 320 + i * 190, r = targets[i].rect; stamp(w - 120, 15, p.x, max(54, p.y - 130), 84, col, 900); add(w + 160, 620, t => { c.globalCompositeOperation = 'lighter'; const W = (r.width > 200 ? 170 : 120) * big * (t < .15 ? t / .15 : 1 - t * .5); c.globalAlpha = fade(t, .05, .4); c.drawImage(standing(heal ? HEAL : 4), p.x - W / 2, -40, W, p.y + r.height / 2 + 50); }); strike(i, w + 200, 40); }); }
  else { charge(0, 300, .8); every((i, p) => { const w = 260 + i * 130; comet(w, o, p, row, 110 * big, 420, .55); comet(w + 60, p, o, heal ? el : 3, 84 * big, 420, .55); strike(i, w + 390); }); }   // trade: one goes out, one comes back
  return max(...ends) * slow;
}
export function fizzle(el, hex, n) {
  if (still()) return 0; const p = mid(hex), s = hex.width;
  add(0, 620, t => { for (let i = 0; i < 9; i++) { const a = i * .7 + t * 4; put(el, PUFF, p.x + cos(a) * s * .5 * (1 - t), p.y + sin(a) * s * .5 * (1 - t) - 40 * t, s * .5 * (1 - t * .6), (1 - t) * .7, a); } put(el, RING, p.x, p.y, s * 1.4 * (1 - ease(t)), 1 - t); });
  motes(260, p.x, p.y, HEAL, 12, .8); if (n) number(420, p.x, p.y, '+' + n, true);
  return 1100;
}
// Life paid for something: a small dark burst where it is taken from.
export function pay(at, n) { if (still()) return; const p = mid(at); burst(0, p.x, p.y, 5, 120); motes(60, p.x, p.y, 5, 10, .8); number(80, p.x, p.y, '-' + n, false); }
// Arcana, hidden cards and seals: their own sigil, and what their kind does.
const KIND = { heal: [HEAL, '#3dffa0'], guard: [1, '#7cc4ff'], antiheal: [5, '#ff2f5c'], trick: [5, '#b06cff'] };
export function arcana(n, group, at, to) {
  if (still()) return;
  const p = mid(at), [row, col] = KIND[group] || KIND.trick, q = to && mid(to), s = min(150, max(92, at.width * .5));
  stamp(0, n, p.x, p.y, s, col, 1100); burst(190, p.x, p.y, row, s * 1.5); motes(200, p.x, p.y, row, 14, 1);
  const e = q || p, w = q ? 560 : 240; if (q) comet(260, p, q, row, 120, 340, .4);
  if (group === 'heal') { pillar(w, e.x, e.y + 60, HEAL, 150, 190, 1000); if (q) burst(w, e.x, e.y, HEAL, 150); }
  else if (group === 'guard') dome(w, e.x, e.y, 180, col);
  else if (group === 'antiheal') { add(w, 950, t => put(WHITE, SKULL, e.x, e.y - 34 * t, 110 + 50 * t, fade(t, .15, .4), sin(t * 9) * .08, 1, 1, col)); slash(w, e.x, e.y, 170, col); }
  else add(w, 800, t => put(WHITE, RUNES, e.x, e.y, 120 + 190 * ease(t), 1 - t, -t * 5, 1, 1, col));
}
export function shield(el, rect) { if (still()) return; const p = mid(rect), x = rect.width > 250 ? rect.x + rect.width * .3 : p.x; dome(0, x, p.y, rect.width > 250 ? 200 : 160, LINE[el]?.[0] || '#9fd8ff'); add(0, 520, t => put(el, RING, x, p.y, 110 + 130 * ease(t), 1 - t)); motes(60, x, p.y, el, 8, .6); }
// The card that was set aside is spent: the shield breaks and it burns to ash.
export function shatter(el, src, rect) {
  if (still()) return;
  const p = mid(rect), x = rect.width > 250 ? rect.x + rect.width * .3 : p.x, w = 62, h = 86, im = new Image(); im.src = src;
  const bits = Array.from({ length: 20 }, (_, i) => ({ i: i % 4, j: i / 4 | 0, a: random() * TAU, v: 30 + random() * 80, r: (random() - .5) * 5 }));
  dome(0, x, p.y, 170, LINE[el]?.[0] || '#9fd8ff', true);
  add(0, 1150, t => {
    if (!im.naturalWidth) return; const k = max(0, (t - .28) / .72), iw = im.naturalWidth / 4, ih = im.naturalHeight / 5; c.globalCompositeOperation = 'source-over';
    for (const b of bits) { c.save(); c.globalAlpha = min(1, t * 6) * (1 - k) ** 1.4; c.translate(x + (b.i - 1.5) * w / 4 + cos(b.a) * b.v * ease(k), p.y + (b.j - 2) * h / 5 + sin(b.a) * b.v * ease(k) - 30 * k * k); c.rotate(b.r * k); c.drawImage(im, b.i * iw, b.j * ih, iw, ih, -w / 8, -h / 10, w / 4 + .5, h / 5 + .5); c.restore(); }
    for (let i = 0; i < 5; i++) put(0, PUFF, x + (i - 2) * 14, p.y + 30 - 80 * k, 60, fade(t, .3, .5) * .7, i + t * 2);
  });
  motes(330, x, p.y, 0, 18, .7);
}
export function power(el, rect) { if (still()) return; const p = mid(rect); pillar(0, p.x, rect.y + rect.height + 10, el, 190, 260, 1100); burst(60, p.x, p.y, el, 240); motes(80, p.x, p.y, el, 26, 1.6); glare(0, el, .4); }
export function fall(rect) { if (still()) return; const p = mid(rect); add(0, 1500, t => { for (let i = 0; i < 7; i++) put(5, PUFF, p.x + sin(i * 2.3) * 50, p.y + 30 - 90 * t + cos(i) * 20, 110 + 60 * t, fade(t, .2, .4) * .8, i + t); put(WHITE, SKULL, p.x, p.y - 60 * ease(t), 120 + 50 * t, fade(t, .15, .5), 0, 1, 1, '#c98bff'); }); motes(200, p.x, p.y, 5, 9, 1.3); }
export function rise(rect) { if (still()) return; const p = mid(rect); pillar(0, p.x, rect.y + rect.height + 10, 0, 180, 250, 1200); burst(150, p.x, p.y, 4, 220); motes(200, p.x, p.y, 0, 26, 1.4); }
export function haunt(a, b) { if (still()) return; const p = mid(a), q = mid(b); comet(0, p, q, 5, 120, 560, .5); add(480, 900, t => put(WHITE, SKULL, q.x, q.y - 30 * t, 90 + 50 * t, fade(t, .2, .4), 0, 1, 1, '#a9c8ff')); }
// The last moment of a game: light and embers for a winner, smoke and bats when somebody else has won.
export function finale(rect, won, el) {
  if (still()) return 0;
  const p = mid(rect), x = innerWidth / 2, y = innerHeight * .42;
  if (won) {
    glare(0, 4, .7); for (let i = 0; i < 5; i++) pillar(i * 110, innerWidth * (i + .5) / 5, innerHeight + 20, i % 2 ? 4 : el, 190, innerHeight * (.55 + .12 * (i % 3)), 1500);
    add(0, 1900, t => { put(WHITE, RUNES, x, y, 330 * ease(min(1, t * 2)), fade(t, .15, .6), t * 2, 1, 1, LINE[4][0]); put(WHITE, RUNES, x, y, 215, fade(t, .3, .6) * .8, -t * 3, 1, 1, LINE[el][0]); put(WHITE, FLARE, x, y, 560 * ease(t), (1 - t) * .8, t, 1, 1, LINE[4][1]); });
    for (let i = 0; i < 4; i++) { const a = innerWidth * (.15 + .7 * random()), b = innerHeight * (.15 + .45 * random()); burst(250 + i * 260, a, b, i % 2 ? 4 : el, 190); motes(250 + i * 260, a, b, i % 2 ? 4 : el, 22, 1.7, 1.2); }
  } else {
    add(0, 1800, t => { for (let i = 0; i < 12; i++) put(5, PUFF, innerWidth * ((i * .37) % 1), innerHeight * (1.05 - .55 * t - .08 * (i % 3)), 260 + 90 * t, fade(t, .2, .5) * .7, i + t); put(WHITE, SKULL, x, y - 40 * t, 210 + 70 * t, fade(t, .25, .55), 0, 1, 1, '#b48cff'); });
    motes(300, x, y, 5, 26, 2.4, 1.5); burst(200, p.x, p.y, el, 200);
  }
  return 1900;
}
export function trail(a, b, el, dur) { if (still()) return; comet(0, mid(a), mid(b), el, 110, dur, .12); }
