// The drawing surface. The game still thinks in small art units, about 150 across the screen, but every surface
// holds about one and a half real pixels for each of them: pixel art, a little finer than one pixel per unit.
// A surface made here reports its size in art units and can be drawn, cropped and measured like any other.
(() => {
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), tall = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height'), P = CanvasRenderingContext2D.prototype, draw = P.drawImage, set = P.setTransform;
  const pen = document.createElement('canvas').getContext('2d'), HD = {
    K: 1.6, block: 5,
    // `scale` is how many screen dots one art unit covers. A pixel is always a whole number of dots, a bit over half a unit, so they all come out the same size.
    fit(scale) { HD.block = Math.max(1, Math.round(scale * .625)); const k = scale / HD.block, n = k !== HD.K; HD.K = k; return n; },
  };
  HD.fit(Math.max(1, Math.round(Math.min(innerWidth || 412, 600) * (devicePixelRatio || 1) / 142)));
  // Turns a canvas into a sharp one. Setting its size clears it, as usual.
  HD.up = (c, k, pad = 0, read) => {
    const x = c.getContext('2d', { willReadFrequently: !!read }); let w = 0, h = 0; c.hd = k || HD.K; const fit = () => { set.call(x, c.hd, 0, 0, c.hd, pad * c.hd, pad * c.hd); }; c.pad = pad;
    Object.defineProperty(c, 'width', { configurable: true, get: () => w, set: v => { w = v; c.hd = k || HD.K; size.set.call(c, Math.max(1, Math.round((v + pad * 2) * c.hd))); tall.set.call(c, Math.max(1, Math.round((h + pad * 2) * c.hd))); fit(); } });
    Object.defineProperty(c, 'height', { configurable: true, get: () => h, set: v => { h = v; tall.set.call(c, Math.max(1, Math.round((v + pad * 2) * c.hd))); fit(); } });
    x.setTransform = (a, b, d, e, f, g) => set.call(x, a * c.hd, b * c.hd, d * c.hd, e * c.hd, (f + pad) * c.hd, (g + pad) * c.hd); x.resetTransform = fit; c.getContext = () => x; c.real = () => [size.get.call(c), tall.get.call(c)]; return c;
  };
  HD.make = (w, h, k, pad, read) => { const c = HD.up(document.createElement('canvas'), k, pad, read); if (w) c.width = w; if (h) c.height = h; return c; };
  // Pictures that come from a sharp surface are placed by their size in art units.
  P.drawImage = function (im, ...a) {
    const k = im.hd; if (this.canvas.hd) this.imageSmoothingEnabled = false; if (!k) return draw.call(this, im, ...a);
    const q = im.pad;   // some pictures have a hidden border, so nothing that sticks out is cut off
    if (a.length === 2) return draw.call(this, im, a[0] - q, a[1] - q, im.width + q * 2, im.height + q * 2);
    if (a.length === 8) return draw.call(this, im, (a[0] + q) * k, (a[1] + q) * k, a[2] * k, a[3] * k, a[4], a[5], a[6], a[7]);
    if (q) { const u = a[2] / im.width, v = a[3] / im.height; return draw.call(this, im, a[0] - q * u, a[1] - q * v, a[2] + q * 2 * u, a[3] + q * 2 * v); }
    return draw.call(this, im, ...a);
  };
  // Small painted blocks get soft corners; long strips and thin lines stay as they are.
  // Bigger blocks are also a little lighter at the top and darker at the foot.
  const lights = new Map(), lit = c => { if (typeof c !== 'string' || c[0] !== '#') return null; let g = lights.get(c); if (g === undefined) { const q = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), to = (t, k) => `rgb(${q.map((v, i) => Math.round(v + (t[i] - v) * k)).join()})`; if (q[0] + q[1] + q[2] < 260) g = null; else { g = pen.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, to([255, 255, 255], .2)); g.addColorStop(.5, c); g.addColorStop(1, to([42, 26, 74], .13)); } if (lights.size > 400) lights.clear(); lights.set(c, g); } return g; };
  const rect = P.fillRect; P.fillRect = function (x, y, w, h) { const s = Math.min(w, h); if (!this.canvas.hd || s < 1.5 || Math.max(w, h) > 130) return rect.call(this, x, y, w, h); this.beginPath(); this.roundRect(x, y, w, h, s < 4 ? .5 : 1); const g = s >= 4 && Math.max(w, h) < 90 && lit(this.fillStyle); if (!g) return this.fill(); this.save(); this.translate(x, y); this.scale(w, h); this.fillStyle = g; this.fill(); this.restore(); };
  // Where a picture has anything in it, in art units: [x, y, w, h].
  HD.bounds = c => { const [W, H] = c.real(), d = new Uint32Array(c.getContext('2d').getImageData(0, 0, W, H).data.buffer); let a = W, b = H, e = -1, f = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[y * W + x] >>> 24 > 40) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } const k = c.hd; return e < 0 ? [0, 0, 1, 1] : [a / k, b / k, (e - a + 1) / k, (f - b + 1) / k]; };
  // How wide a picture is along one row.
  HD.span = (c, y) => { const [W] = c.real(), k = c.hd, d = c.getContext('2d').getImageData(0, Math.round(y * k), W, 1).data; let l = 0, h = W - 1; while (l < W && d[l * 4 + 3] < 40) l++; while (h > l && d[h * 4 + 3] < 40) h--; return (h - l) / k; };
  // One flat colour in the shape of a picture.
  HD.flat = (im, col) => { const c = HD.make(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, im.width, im.height); return c; };
  // Pixel finish: an edge is either there or not.
  HD.crisp = (c, b) => {
    const [W, H] = c.real(), k = c.hd, p = c.pad, x = c.getContext('2d'), X = b ? Math.max(0, Math.floor((b[0] - 2 + p) * k)) : 0, Y = b ? Math.max(0, Math.floor((b[1] - 2 + p) * k)) : 0, w = (b ? Math.min(W, Math.ceil((b[2] + 2 + p) * k)) : W) - X, h = (b ? Math.min(H, Math.ceil((b[3] + 2 + p) * k)) : H) - Y; if (w < 1 || h < 1) return c;
    const im = x.getImageData(X, Y, w, h), d = im.data; for (let i = 3; i < d.length; i += 4) d[i] = d[i] < 120 ? 0 : 255; x.putImageData(im, X, Y); return c;
  };
  // Light falls in clear steps of colour instead of a smooth blur: every gradient in the game is turned into bands.
  const seen = new Map(), stop = CanvasGradient.prototype.addColorStop, rgba = c => { let q = seen.get(c); if (!q) { pen.fillStyle = '#000'; pen.fillStyle = c; const s = pen.fillStyle; q = s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1) : s.match(/[\d.]+/g).map(Number); if (seen.size > 3000) seen.clear(); seen.set(c, q); } return q; };
  for (const k of ['createLinearGradient', 'createRadialGradient']) { const f = P[k]; P[k] = function (...a) { const g = f.apply(this, a), L = k[6] === 'L' ? Math.hypot(a[2] - a[0], a[3] - a[1]) : a[5]; g.n = L < 3 ? 5 : L < 24 ? 4 : L < 60 ? 6 : Math.min(16, Math.round(L / 9)); return g; }; }
  CanvasGradient.prototype.addColorStop = function (t, c) {
    const b = rgba(c), p = this.last; this.last = [t, b]; if (!p) return stop.call(this, t, c); const [t0, a] = p; if (t - t0 < .002) return stop.call(this, t, c); const n = Math.max(2, Math.round((t - t0) * this.n));
    for (let i = 0; i < n; i++) { const u = i / (n - 1), q = a.map((v, j) => v + (b[j] - v) * u), s = `rgba(${Math.round(q[0])},${Math.round(q[1])},${Math.round(q[2])},${q[3].toFixed(3)})`; stop.call(this, t0 + (t - t0) * i / n, s); stop.call(this, t0 + (t - t0) * (i + 1) / n, s); }
    if (t >= 1) stop.call(this, 1, c);
  };
  HD.hard = (g, L) => { let t = 0; for (const [c, e] of L) { stop.call(g, t, c); stop.call(g, e, c); t = e; } return g; };
  // Straight things sit exactly on the pixel grid.
  const rr = P.roundRect, grid = v => Math.round(v * HD.K) / HD.K, still = x => { if (x.canvas.hd !== HD.K) return false; const m = x.getTransform(); return Math.abs(m.a - HD.K) < .001 && Math.abs(m.d - HD.K) < .001 && !m.b && Number.isInteger(m.e) && Number.isInteger(m.f); };
  P.roundRect = function (x, y, w, h, r) { if (w > 1 && h > 1 && still(this)) { const X = grid(x), Y = grid(y); w = Math.max(1 / HD.K, grid(x + w) - X); h = Math.max(1 / HD.K, grid(y + h) - Y); x = X; y = Y; } return rr.call(this, x, y, w, h, r); };
  globalThis.HD = HD;
})();
