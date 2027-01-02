// Forges the spears, the lilies, the chain and the turning arrows out of plain outlines:  node hexwake/tools/art/forge.mjs [out dir]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const out = process.argv[2] ? new URL('file://' + process.argv[2] + '/') : new URL('../../src/main/assets/game/art/', import.meta.url);
// A layer: outline, metal, height it lies at, width of its bevel, height of its bevel. Later layers lie on top.
const flip = (d, h) => ({ d, flip: h });
const both = (d, h, ...m) => [[d, ...m], [flip(d, h), ...m]];
const collar = gem => [['M25 13h8v18h-8z', 'gold', 3, 2.5, 2.6], ['M29 8l4.5 4.5L29 17l-4.5-4.5z', 'gold', 4, 3, 3], ['M29 27l4.5 4.5L29 36l-4.5-4.5z', 'gold', 4, 3, 3], ['M29 17.5l3 4.5-3 4.5-3-4.5z', gem, 5, 2, 2]];
const tiles = (l, W) => [-W, 0, W].flatMap(x => l.filter(a => x === 0 || !a[6]).map(a => [{ d: a[0].d || a[0], flip: a[0].flip, x }, ...a.slice(1)]));
const thorn = (x, y, s) => `M${x} ${y}Q${x + 3 * s} ${y - 3 * s} ${x + .5 * s} ${y - 9 * s}Q${x + 9 * s} ${y - 6 * s} ${x + 12 * s} ${y}Z`;
const twist = (W, n, a, b, w) => Array.from({ length: n }, (_, i) => `M${i * W / n} ${b}L${i * W / n + 4} ${a}h${w}L${i * W / n + w} ${b}Z`).join('');
const WORK = {
  'spear-head': [72, 44, 4, [...both('M31 20Q24 11 13 8Q20 14 21 21Z', 44, 'iron', 1, 3, 3),
    ['M71 22L56 16.5Q43 12 33 .5Q38.5 11 36.5 17L31 22L36.5 27Q38.5 33 33 43.5Q43 32 56 27.5Z', 'blood', 2, 7, 6], ['M67 22L48 18.6L38 22L48 25.4Z', 'steel', 6, 3.4, 3], ...collar('gem')]],
  'spear-rod': [36, 24, 4, tiles([[thorn(5, 9.5, .95), 'iron', 0, 3, 3], [flip(thorn(23, 9.5, .95), 24), 'iron', 0, 3, 3], ['M-60 7.6H96V16.4H-60Z', 'blood', 2, 4.4, 4, 1], [twist(36, 4, 7, 17, 2.6), 'iron', 4, 1.3, 1.6]], 36), 'tile'],
  'lily-head': [72, 44, 4, [['M71 22C62 18 56 6 42 2.5C31 0 24 7 28.5 12.5C31.5 15.5 36.5 13.5 35.5 9.5C40 12 41.5 17 38 22C41.5 27 40 32 35.5 34.5C36.5 30.5 31.5 28.5 28.5 31.5C24 37 31 44 42 41.5C56 38 62 26 71 22Z', 'leaf', 2, 6, 6], ['M65 22C57 18.5 50 16.5 41 22C50 27.5 57 25.5 65 22Z', 'pearl', 6, 3, 3], ...collar('leaf')]],
  'lily-rod': [36, 24, 4, tiles([['M4 10C4 3 10 0 18 1.5C17 7.5 11 10.5 4 10Z', 'leaf', 0, 3.2, 3.2], [flip('M22 10C22 3 28 0 36 1.5C35 7.5 29 10.5 22 10Z', 24), 'leaf', 0, 3.2, 3.2], ['M-60 8H96V16H-60Z', 'leaf', 2, 4, 4, 1], [twist(36, 3, 7.4, 16.6, 2.8), 'gold', 4, 1.4, 1.6]], 36), 'tile'],
  link: [40, 20, 4, tiles([['M3 10a7.5 7.5 0 0 1 7.5-7.5h9a7.5 7.5 0 0 1 0 15h-9a7.5 7.5 0 0 1-7.5-7.5ZM8 10a2.8 2.8 0 0 0 2.8 2.8h8.4a2.8 2.8 0 0 0 0-5.6h-8.4a2.8 2.8 0 0 0-2.8 2.8Z', 'gold', 0, 2.5, 2.8], ['M18 10a2.7 2.7 0 0 1 2.7-2.7h23.6a2.7 2.7 0 0 1 0 5.4h-23.6a2.7 2.7 0 0 1-2.7-2.7Z', 'gold', 3, 2.7, 3]], 40), 'tile'],
  turn: [100, 190, 3, [['M17 74L0 60Q4 78 15 92Z', 'iron', 0, 5, 5], ['M16 104L-1 101Q8 116 23 124Z', 'iron', 0, 5, 5], ['M30 134L13 138Q26 147 46 154Z', 'iron', 0, 5, 5],
    ['M86 187C38 166 7 126 13 80C16 60 24 50 34 40L57 51C43 67 38 86 43 108C48 140 64 164 86 187Z', 'gold', 2, 5, 5], ['M66 169C36 146 19 112 23 82C25 69 30 60 37 51L48 57C38 72 33 88 37 108C41 134 52 154 66 169Z', 'enamel', 3, 4, -3],
    ['M71 2Q43 13 11 36Q29 37 36 45L54 54Q61 61 70 74Q79 38 71 2Z', 'gold', 5, 7, 7], ['M66 17Q50 24 36 35Q50 41 62 54Q69 35 66 17Z', 'enamel', 7, 4, -3], ['M65 24L47 36L60 45Z', 'steel', 8, 5, 4],
    ['M29 76L42 97L32 122L16 98Z', 'gold', 6, 4, 4], ['M29 83L38 97L31 114L20 98Z', 'gem', 8, 7, 5]]],
};
const b = await chromium.launch(), pg = await b.newPage();
pg.on('console', m => console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
const forge = ([W, H, X, layers, mode]) => {
  const Q = 3, K = X * Q, pad = 3, w = Math.round((W + 2 * pad) * K), h = Math.round((H + 2 * pad) * K), N = w * h;
  const metal = { gold: [1, .70, .28], iron: [.50, .48, .57], steel: [1, .86, .80], blood: [1, .10, .10], leaf: [.16, .92, .50], pearl: [.86, 1, .90], gem: [1, .10, .08], enamel: [.62, .03, .06] }, flat = { gem: 1, enamel: 1 };
  const rnd = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (rnd(i, j) * (1 - f) + rnd(i + 1, j) * f) * (1 - g) + (rnd(i, j + 1) * (1 - f) + rnd(i + 1, j + 1) * f) * g; };
  const pw = mode ? W : 1e6, tx = x => ((x % pw) + pw) % pw, grain = (x, y) => .55 * ns(x * .55, y * .55) + .3 * ns(x * 1.7, y * 1.7) + .15 * ns(x * 5, y * 5);
  const edt = inside => {   // how far every point lies from the edge of its outline
    const f = new Float32Array(N), one = (n, get, set) => { const v = new Int32Array(n), z = new Float32Array(n + 1), a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = get(i); let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const p = v[k]; s = (a[q] + q * q - a[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; set(q, (q - v[k]) ** 2 + a[v[k]]); } };
    for (let i = 0; i < N; i++) f[i] = inside[i] ? 1e10 : 0;
    for (let x = 0; x < w; x++) one(h, i => f[i * w + x], (i, v) => { f[i * w + x] = v; }); for (let y = 0; y < h; y++) one(w, i => f[y * w + i], (i, v) => { f[y * w + i] = v; });
    return f.map(v => Math.sqrt(v) / K);
  };
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d', { willReadFrequently: true });
  const Z = new Float32Array(N).fill(-3), who = new Int8Array(N).fill(-1), any = new Uint8Array(N), deep = new Float32Array(N);
  layers.forEach(([d, m, z, bw, bh], li) => {
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.setTransform(K, 0, 0, K, (pad + (d.x || 0)) * K, pad * K); if (d.flip) c.transform(1, 0, 0, -1, 0, d.flip); c.fill(new Path2D(d.d || d), 'evenodd');
    const px = c.getImageData(0, 0, w, h).data, ins = new Uint8Array(N); for (let i = 0; i < N; i++) ins[i] = px[i * 4 + 3] > 127; const e = edt(ins);
    for (let i = 0; i < N; i++) if (ins[i]) { const t = Math.min(1, e[i] / bw); Z[i] = z + bh * (m === 'gem' || bw > 4.5 ? t : Math.sqrt(1 - (1 - t) ** 2)); who[i] = li; any[i] = 1; deep[i] = e[i]; }
  });
  const far = edt(any.map(v => !v)), img = c.createImageData(w, h), at = (x, y) => Z[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))], ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const L = [-.50, .66, .56], HV = (v => { const n = Math.hypot(...v); return v.map(x => x / n); })([L[0], L[1], L[2] + 1]), st = Math.round(K * .35);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 4, ux = tx(x / K - pad), uy = y / K;
    if (!any[i]) { const a = ss(1.7, .5, far[i]); img.data[o] = 9; img.data[o + 1] = 5; img.data[o + 2] = 8; img.data[o + 3] = 245 * a; continue; }
    const M = layers[who[i]][1], mt = metal[M], g = grain(ux, uy), dent = (grain(ux + .25, uy) - g) * 1.1, dent2 = (grain(ux, uy + .25) - g) * 1.1, f = flat[M];
    let nx = (at(x - st, y) - at(x + st, y)) / (2 * st / K) - (f ? 0 : dent), ny = -(at(x, y - st) - at(x, y + st)) / (2 * st / K) + (f ? 0 : dent2); ny = -ny * -1; const nl = Math.hypot(nx, ny, 1.05); nx /= nl; ny /= nl; const nz = 1.05 / nl;
    let ao = 0; for (let k = 0; k < 10; k++) { const r = (.5 + k * .22) * K, a = k * 2.4; ao += Math.max(0, at(Math.round(x + r * Math.cos(a)), Math.round(y + r * Math.sin(a))) - Z[i] - .3); } ao = Math.max(.35, 1 - ao * .035);
    const df = Math.max(0, nx * L[0] + ny * L[1] + nz * L[2]), sp = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]), rx = 2 * nz * nx, ry = 2 * nz * ny;
    const band = ss(.28, .04, Math.abs(rx + .38)) * ss(-.15, .35, ry), warm = ss(0, -.75, ry) * .55, env = [.10 + .30 * ss(-.3, .9, ry) + band + warm, .10 + .30 * ss(-.3, .9, ry) + band + warm * .5, .13 + .36 * ss(-.3, .9, ry) + band * 1.06 + warm * .2];
    const wear = ss(1.1, .15, deep[i]) * .30;
    for (let k = 0; k < 3; k++) { let v = mt[k] * (.62 + .55 * g) * (df * 1.15 + .15) * ao + (mt[k] * .85 + .05) * env[k] * (.75 + .5 * g) * ao + (mt[k] * .5 + .5) * (sp ** 40 * 1.1 + sp ** 9 * .14) + wear * (mt[k] * .6 + .4) * df;
      if (M === 'enamel') v = mt[k] * (.45 + .9 * df + .35 * g) * ao + sp ** 30 * .25; if (M === 'gem') v = mt[k] * (.35 + .75 * df) + [1, .42, .2][k] * ss(.2, 3.2, deep[i]) * .55 + sp ** 24 * .9; img.data[o + k] = 255 * Math.min(1, Math.max(0, v)) ** .9; }
    img.data[o + 3] = 255;
  }
  c.setTransform(1, 0, 0, 1, 0, 0); c.putImageData(img, 0, 0);
  const t = document.createElement('canvas'), px = mode ? 0 : pad, t2 = t.getContext('2d'); t.width = (W + 2 * px) * X; t.height = (H + 2 * pad) * X; t2.imageSmoothingQuality = 'high'; t2.drawImage(cv, (pad - px) * K, 0, (W + 2 * px) * K, h, 0, 0, t.width, t.height);
  return t.toDataURL('image/webp', .93).split(',')[1];
};
for (const [n, a] of Object.entries(WORK)) writeFileSync(new URL(n + '.webp', out), Buffer.from(await pg.evaluate(forge, a), 'base64'));
await b.close(); console.log(Object.keys(WORK).join(' '));
