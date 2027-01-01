// The drawing surface. The game still thinks in small art units, about 150 across the screen, but every surface
// holds several real pixels for each of them, so shapes get smooth edges and soft light.
// A surface made here reports its size in art units and can be drawn, cropped and measured like any other.
(() => {
  const size = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'width'), tall = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'height'), P = CanvasRenderingContext2D.prototype, draw = P.drawImage, set = P.setTransform;
  const px = Math.min(screen.width, screen.height, 480) * (devicePixelRatio || 1) / 142, pen = document.createElement('canvas').getContext('2d'), HD = { K: Math.max(3, Math.min(5, Math.round(px))) };
  // Turns a canvas into a sharp one. Setting its size clears it, as usual.
  HD.up = (c, k, pad = 0) => {
    const x = c.getContext('2d'); let w = 0, h = 0; c.hd = k || HD.K; const fit = () => { set.call(x, c.hd, 0, 0, c.hd, pad * c.hd, pad * c.hd); }; c.pad = pad;
    Object.defineProperty(c, 'width', { configurable: true, get: () => w, set: v => { w = v; c.hd = k || HD.K; size.set.call(c, Math.max(1, Math.round((v + pad * 2) * c.hd))); tall.set.call(c, Math.max(1, Math.round((h + pad * 2) * c.hd))); fit(); } });
    Object.defineProperty(c, 'height', { configurable: true, get: () => h, set: v => { h = v; tall.set.call(c, Math.max(1, Math.round((v + pad * 2) * c.hd))); fit(); } });
    x.setTransform = (a, b, d, e, f, g) => set.call(x, a * c.hd, b * c.hd, d * c.hd, e * c.hd, (f + pad) * c.hd, (g + pad) * c.hd); x.resetTransform = fit; c.getContext = () => x; c.real = () => [size.get.call(c), tall.get.call(c)]; return c;
  };
  HD.make = (w, h, k, pad) => { const c = HD.up(document.createElement('canvas'), k, pad); if (w) c.width = w; if (h) c.height = h; return c; };
  // Pictures that come from a sharp surface are placed by their size in art units.
  P.drawImage = function (im, ...a) {
    const k = im.hd; if (!k) return draw.call(this, im, ...a);
    const s = this.canvas.hd || 1, w = a.length === 8 ? a[6] / a[2] : a.length === 4 ? a[2] / im.width : 1; this.imageSmoothingQuality = Math.abs(w) * s < k * .7 ? 'medium' : 'low';   // only shrinking needs the careful kind
    const q = im.pad;   // some pictures have a hidden border, so nothing that sticks out is cut off
    if (a.length === 2) return draw.call(this, im, a[0] - q, a[1] - q, im.width + q * 2, im.height + q * 2);
    if (a.length === 8) return draw.call(this, im, (a[0] + q) * k, (a[1] + q) * k, a[2] * k, a[3] * k, a[4], a[5], a[6], a[7]);
    if (q) { const u = a[2] / im.width, v = a[3] / im.height; return draw.call(this, im, a[0] - q * u, a[1] - q * v, a[2] + q * 2 * u, a[3] + q * 2 * v); }
    return draw.call(this, im, ...a);
  };
  // Small painted blocks get soft corners; long strips and thin lines stay as they are.
  // Bigger blocks are also a little lighter at the top and darker at the foot.
  const lights = new Map(), lit = c => { if (typeof c !== 'string' || c[0] !== '#') return null; let g = lights.get(c); if (g === undefined) { const q = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), to = (t, k) => `rgb(${q.map((v, i) => Math.round(v + (t[i] - v) * k)).join()})`; if (q[0] + q[1] + q[2] < 260) g = null; else { g = pen.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, to([255, 255, 255], .2)); g.addColorStop(.5, c); g.addColorStop(1, to([42, 26, 74], .13)); } if (lights.size > 400) lights.clear(); lights.set(c, g); } return g; };
  const rect = P.fillRect; P.fillRect = function (x, y, w, h) { const s = Math.min(w, h); if (!this.canvas.hd || s < 1.5 || Math.max(w, h) > 130) return rect.call(this, x, y, w, h); this.beginPath(); this.roundRect(x, y, w, h, s < 4 ? s * .36 : 1.5); const g = s >= 4 && Math.max(w, h) < 90 && lit(this.fillStyle); if (!g) return this.fill(); this.save(); this.translate(x, y); this.scale(w, h); this.fillStyle = g; this.fill(); this.restore(); };
  // Where a picture has anything in it, in art units: [x, y, w, h].
  HD.bounds = c => { const [W, H] = c.real(), d = new Uint32Array(c.getContext('2d').getImageData(0, 0, W, H).data.buffer); let a = W, b = H, e = -1, f = -1; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[y * W + x] >>> 24 > 40) { if (x < a) a = x; if (x > e) e = x; if (y < b) b = y; if (y > f) f = y; } const k = c.hd; return e < 0 ? [0, 0, 1, 1] : [a / k, b / k, (e - a + 1) / k, (f - b + 1) / k]; };
  // How wide a picture is along one row.
  HD.span = (c, y) => { const [W] = c.real(), k = c.hd, d = c.getContext('2d').getImageData(0, Math.round(y * k), W, 1).data; let l = 0, h = W - 1; while (l < W && d[l * 4 + 3] < 40) l++; while (h > l && d[h * 4 + 3] < 40) h--; return (h - l) / k; };
  // One flat colour in the shape of a picture.
  HD.flat = (im, col) => { const c = HD.make(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, im.width, im.height); return c; };
  // A phone that cannot keep up gets a little less detail instead of a slow pet.
  let n = 0, slow = 0; HD.pace = (ms, redo) => { if (ms > 200) return; n++; slow += ms; if (n < 90) return; const q = slow / n; n = slow = 0; if (q > 38 && HD.K > 3) { HD.K--; redo(); } };
  globalThis.HD = HD;
})();
