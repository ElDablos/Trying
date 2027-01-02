// The drawing surface. The game still thinks in small art units, about 150 across the screen, but every surface
// is drawn three times as large and then picked back down to one clean pixel per unit, which gives crisp pixel art.
// A surface made here reports its size in art units and can be drawn, cropped and measured like any other.
(() => {
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), tall = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height'), P = CanvasRenderingContext2D.prototype, draw = P.drawImage, set = P.setTransform, pen = document.createElement('canvas').getContext('2d'), HD = { K: 3 };
  // What the player sees: the middle one of every three by three dots. No edge is ever a blur, and every pixel is one art unit.
  const pick = (c, x, w, h) => { x.imageSmoothingEnabled = false; const [W, H] = c.real(), k = c.hd; draw.call(x, c, 0, 0, W, H, 0, 0, W / k, H / k); };
  HD.show = (c, v) => { const x = v.getContext('2d', { alpha: false }); return () => { if (v.width !== c.width || v.height !== c.height) { v.width = c.width; v.height = c.height; } v.style.width = c.style.width; v.style.height = c.style.height; pick(c, x); }; };
  const url = HTMLCanvasElement.prototype.toDataURL; HTMLCanvasElement.prototype.toDataURL = function (...a) { if (!this.hd || this.hd === 1) return url.apply(this, a); const o = document.createElement('canvas'); o.width = this.width; o.height = this.height; pick(this, o.getContext('2d')); return url.apply(o, a); };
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
    if (im.soft && this.canvas.hd && a.length === 4 && a[2] < im.width) {   // fine drawings are shrunk gently, once, before they go up on a wall
      const w = Math.round(a[2]), h = Math.round(a[3]), key = w + 'x' + h; let c = im.soft[key]; if (!c) { c = im.soft[key] = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; draw.call(q, im, 0, 0, w, h); } im = c; a = [Math.round(a[0]), Math.round(a[1]), w, h];
    }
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
  const rect = P.fillRect; P.fillRect = function (x, y, w, h) { const s = Math.min(w, h); if (w <= 0 || h <= 0 || !still(this)) return rect.call(this, x, y, w, h); const X0 = grid(x), Y0 = grid(y); w = Math.max(1, grid(x + w) - X0); h = Math.max(1, grid(y + h) - Y0); x = X0; y = Y0; if (s < 3.5 || Math.max(w, h) > 130) return rect.call(this, x, y, w, h); this.beginPath(); this.roundRect(x, y, w, h, s < 4 ? .5 : 1); const g = s >= 4 && Math.max(w, h) < 90 && lit(this.fillStyle); if (!g) return this.fill(); this.save(); this.translate(x, y); this.scale(w, h); this.fillStyle = g; this.fill(); this.restore(); };
  // Where a picture has anything in it, in art units: [x, y, w, h].
  HD.bounds = c => { const [W, H] = c.real(), d = new Uint32Array(c.getContext('2d').getImageData(0, 0, W, H).data.buffer); let a = W, b = H, e = -1, f = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[y * W + x] >>> 24 > 40) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } const k = c.hd; return e < 0 ? [0, 0, 1, 1] : [a / k, b / k, (e - a + 1) / k, (f - b + 1) / k]; };
  // How wide a picture is along one row.
  HD.span = (c, y) => { const [W] = c.real(), k = c.hd, d = c.getContext('2d').getImageData(0, Math.round(y * k), W, 1).data; let l = 0, h = W - 1; while (l < W && d[l * 4 + 3] < 40) l++; while (h > l && d[h * 4 + 3] < 40) h--; return (h - l) / k; };
  // One flat colour in the shape of a picture.
  HD.flat = (im, col) => { const c = HD.make(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, im.width, im.height); return c; };
  // Light falls in clear steps of colour instead of a smooth blur: every gradient in the game is turned into bands.
  const seen = new Map(), stop = CanvasGradient.prototype.addColorStop, rgba = c => { let q = seen.get(c); if (!q) { pen.fillStyle = '#000'; pen.fillStyle = c; const s = pen.fillStyle; q = s[0] === '#' ? [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1) : s.match(/[\d.]+/g).map(Number); if (seen.size > 3000) seen.clear(); seen.set(c, q); } return q; };
  for (const k of ['createLinearGradient', 'createRadialGradient']) { const f = P[k]; P[k] = function (...a) { const g = f.apply(this, a), L = k[6] === 'L' ? Math.hypot(a[2] - a[0], a[3] - a[1]) : a[5]; g.n = L < 3 ? 5 : L < 24 ? 4 : L < 60 ? 6 : Math.min(16, Math.round(L / 9)); return g; }; }
  CanvasGradient.prototype.addColorStop = function (t, c) {
    const b = rgba(c), p = this.last; this.last = [t, b]; if (!p) return stop.call(this, t, c); const [t0, a] = p; if (t - t0 < .002) return stop.call(this, t, c); const n = Math.max(2, Math.round((t - t0) * this.n));
    for (let i = 0; i < n; i++) { const u = i / (n - 1), q = a.map((v, j) => v + (b[j] - v) * u), s = `rgba(${Math.round(q[0])},${Math.round(q[1])},${Math.round(q[2])},${q[3].toFixed(3)})`; stop.call(this, t0 + (t - t0) * i / n, s); stop.call(this, t0 + (t - t0) * (i + 1) / n, s); }
    if (t >= 1) stop.call(this, 1, c);
  };
  HD.hard = (g, L) => { let t = 0; for (const [c, e] of L) { stop.call(g, t, c); stop.call(g, e, c); t = e; } return g; };
  // Straight things sit exactly on the pixel grid, and nothing is thinner than one pixel.
  const rr = P.roundRect, line = P.stroke, arc = P.arc, grid = Math.round, still = x => { const k = x.canvas.hd; if (!k || k === 1) return false; const m = x.getTransform(); return m.a === k && m.d === k && !m.b; };
  P.roundRect = function (x, y, w, h, r) { if (w > 0 && h > 0 && still(this)) { const X = grid(x), Y = grid(y); w = Math.max(1, grid(x + w) - X); h = Math.max(1, grid(y + h) - Y); x = X; y = Y; } return rr.call(this, x, y, w, h, r); };
  P.stroke = function (...a) { const w = this.lineWidth; if (w >= 1 || !still(this)) return line.apply(this, a); this.lineWidth = 1; line.apply(this, a); this.lineWidth = w; };
  P.arc = function (x, y, r, ...a) { if (r < .6 && still(this)) { r = .6; x = Math.floor(x) + .5; y = Math.floor(y) + .5; } return arc.call(this, x, y, r, ...a); };
  globalThis.HD = HD;
})();
