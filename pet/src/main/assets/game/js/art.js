// Pictures made in code. Shapes are smooth, lit from the top left, coloured from a six-tone ramp and given a soft edge,
// so pets, food, hats and icons all share one look, and genes can recolour anything.
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s = clamp(s, 0, 100) / 100; l = clamp(l, 0, 100) / 100;
    const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
    return (0xff000000 | f(4) << 16 | f(8) << 8 | f(0)) >>> 0;
  }
  const toward = (h, t, a) => { const d = ((t - h + 540) % 360) - 180; return h + d * a; };
  // [line, deep shade, shade, base, light, shine]. Shades lean violet and lights lean yellow.
  function ramp(h, s, l) {
    return [hsl(toward(h, 270, .35), s * .55, l * .24 + 4), hsl(toward(h, 270, .22), s * .75, l * .56), hsl(toward(h, 275, .1), s * .88, l * .78), hsl(h, s, l),
      hsl(toward(h, 55, .12), s, Math.min(95, l + (100 - l) * .36)), hsl(toward(h, 55, .2), s, Math.min(98, l + (100 - l) * .72))];
  }
  const hex = c => { const n = parseInt(c.slice(1), 16); return (0xff000000 | (n & 255) << 16 | (n >> 8 & 255) << 8 | n >> 16) >>> 0; };
  const C = {
    red: ramp(4, 80, 58), green: ramp(110, 48, 48), leaf: ramp(95, 52, 52), orange: ramp(26, 92, 58), yellow: ramp(46, 95, 60), brown: ramp(24, 48, 40), tan: ramp(33, 62, 70),
    white: ramp(230, 25, 93), grey: ramp(230, 12, 62), dark: ramp(250, 22, 30), blue: ramp(210, 75, 58), pink: ramp(340, 80, 74), purple: ramp(272, 52, 60), teal: ramp(175, 55, 50), cream: ramp(40, 70, 88), gold: ramp(45, 95, 56), rose: ramp(350, 70, 62),
  };
  const INK = hex('#2a1a38'), WHITE = hex('#ffffff');

  // ---- paint: every shape is smooth, lit from the top left, with a soft seam where it crosses another ----
  const css = new Map(), str = c => { if (typeof c === 'string') return c; let v = css.get(c); if (!v) css.set(c, v = `rgb(${c & 255},${c >> 8 & 255},${c >> 16 & 255})`); return v; };
  const blend = (a, b, t) => { const q = n => Math.round((a >> n & 255) + ((b >> n & 255) - (a >> n & 255)) * t); return (0xff000000 | q(16) << 16 | q(8) << 8 | q(0)) >>> 0; };
  const pen = document.createElement('canvas').getContext('2d'), skins = new WeakMap(), flats = new Map();
  // The light on a ball with this ramp, for a ball of radius one. `tone` keeps it close to one step of the ramp.
  function skin(R, kind) {
    let m = skins.get(R); if (!m) skins.set(R, m = {}); if (m[kind]) return m[kind]; let g;
    if (kind === 'p') { g = pen.createLinearGradient(-.8, -.6, .8, .6); g.addColorStop(0, str(blend(R[4], R[5], .25))); g.addColorStop(.45, str(R[3])); g.addColorStop(1, str(blend(R[2], R[1], .3))); return m[kind] = g; }
    if (kind[0] === 't') { const t = +kind[1], a = R[Math.min(5, t + 1)], b = R[Math.max(0, t - 1)]; g = pen.createRadialGradient(-.35, -.5, 0, -.1, -.15, 1.35); g.addColorStop(0, str(blend(R[t], a, .5))); g.addColorStop(.5, str(R[t])); g.addColorStop(1, str(blend(R[t], b, .45))); return m[kind] = g; }
    g = pen.createRadialGradient(-.36, -.52, 0, -.12, -.2, 1.34); const big = kind === 'big';
    g.addColorStop(0, str(big ? blend(R[4], R[5], .8) : blend(R[4], R[5], .35))); g.addColorStop(.22, str(blend(R[4], R[5], big ? .15 : 0))); g.addColorStop(.5, str(blend(R[3], R[4], .22))); g.addColorStop(.7, str(blend(R[3], R[2], .35))); g.addColorStop(.88, str(blend(R[2], R[1], .35))); g.addColorStop(1, str(blend(R[1], R[2], .45)));
    return m[kind] = g;
  }
  // A flat patch, a touch lighter at the top.
  const flat = c => { let g = flats.get(c); if (!g) { if (flats.size > 600) flats.clear(); const s = typeof c === 'string' ? (c[0] === '#' && c.length === 7 ? hex(c) : 0) : c; if (!s) return c; g = pen.createLinearGradient(0, 0, 0, 1); g.addColorStop(0, str(blend(s, WHITE, .1))); g.addColorStop(.5, str(s)); g.addColorStop(1, str(blend(s, INK, .12))); flats.set(c, g); } return g; };
  const rims = new Map();

  class PB {
    constructor(w, h, k, pad = 0) { this.pad = pad; this.w = w; this.h = h; this.k = k; this.part = 0; this.g = {}; this.cv = HD.make(w, h, k, pad); this.q = this.cv.getContext('2d'); }
    clear() { if (!this.k && this.cv.hd !== HD.K) this.cv.width = this.w; this.bb = null; this.q.clearRect(0, 0, this.w, this.h); this.g = {}; this.part = 0; return this; }
    dot(x, y, c) { if (c === 0) return this; const q = this.q; this.see(x, y, x + 1, y + 1); q.fillStyle = str(c); q.beginPath(); q.roundRect(x - .08, y - .08, 1.16, 1.16, .5); q.fill(); return this; }
    box(x, y, w, h, c) { if (c === 0 || c === false || !(w > 0) || !(h > 0)) return this; const q = this.q; this.see(x, y, x + w, y + h); q.save(); q.beginPath(); q.roundRect(x, y, w, h, Math.min(.9, w / 2, h / 2)); q.translate(x, y); q.scale(w, h); q.fillStyle = flat(c); q.fill(); q.restore(); return this; }
    see(a, b, c, d) { const B = this.bb; if (!B) this.bb = [a, b, c, d]; else { if (a < B[0]) B[0] = a; if (b < B[1]) B[1] = b; if (c > B[2]) B[2] = c; if (d > B[3]) B[3] = d; } return this; }
    // Puts the outline of a stored part on the pen.
    trace(s) {
      const q = this.q; if (s.t === 'e') {
        const { x, y, a, b, r, n } = s; if (n < 2.15) { q.ellipse(x, y, a, b, r, 0, 6.2832); q.closePath(); return; }
        const k = Math.min(1, (8 * 2 ** (-1 / n) - 4) / 3), c = Math.cos(r), i = Math.sin(r), P = (u, v) => [x + u * a * c - v * b * i, y + u * a * i + v * b * c];
        q.moveTo(...P(1, 0)); q.bezierCurveTo(...P(1, k), ...P(k, 1), ...P(0, 1)); q.bezierCurveTo(...P(-k, 1), ...P(-1, k), ...P(-1, 0)); q.bezierCurveTo(...P(-1, -k), ...P(-k, -1), ...P(0, -1)); q.bezierCurveTo(...P(k, -1), ...P(1, -k), ...P(1, 0)); q.closePath();
      } else if (s.t === 'p') { const p = s.p, n = p.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; q.moveTo(...mid(p[n - 1], p[0])); for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], o = p[(i + n - 1) % n], r = Math.min(s.r, Math.hypot(b[0] - a[0], b[1] - a[1]) * .3, Math.hypot(o[0] - a[0], o[1] - a[1]) * .3); q.arcTo(a[0], a[1], ...mid(a, b), r); } q.closePath(); }
      else { const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0), L = Math.hypot(s.x1 - s.x0, s.y1 - s.y0) || 1e-4, d = Math.acos(Math.max(-1, Math.min(1, (s.r0 - s.r1) / L))); q.arc(s.x0, s.y0, s.r0, a + d, a - d + 6.2832); q.arc(s.x1, s.y1, s.r1, a - d, a + d); q.closePath(); }
    }
    lay(s, R, o, id) {
      const q = this.q, t = o.tone; if (!o.on) { if (s.t === 'e') { const m = Math.max(s.a, s.b), u = s.r ? m : s.a, v = s.r ? m : s.b, z = s.n > 2.15 && s.r ? 1.2 : 1; this.see(s.x - u * z, s.y - v * z, s.x + u * z, s.y + v * z); } else if (s.t === 'p') for (const p of s.p) this.see(p[0], p[1], p[0], p[1]); else { this.see(s.x0 - s.r0, s.y0 - s.r0, s.x0 + s.r0, s.y0 + s.r0); this.see(s.x1 - s.r1, s.y1 - s.r1, s.x1 + s.r1, s.y1 + s.r1); } } q.save(); if (o.on) { const on = this.g[o.on]; if (on) { q.beginPath(); this.trace(on); q.clip(); } else q.globalCompositeOperation = 'source-atop'; } if (o.cut !== undefined) { q.beginPath(); q.rect(-9, -9, this.w + 18, o.cut + 9); q.clip(); }
      q.beginPath(); this.trace(s); if (!o.on && o.sep !== false) { const gc = q.globalCompositeOperation; q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .75; q.strokeStyle = str(R[1]); q.lineWidth = 1.5; q.stroke(); q.globalCompositeOperation = gc; q.globalAlpha = 1; }
      if (s.t === 'e') { q.translate(s.x, s.y); q.scale(s.a || .01, s.b || .01); q.fillStyle = skin(R, t !== undefined ? 't' + t : Math.min(s.a, s.b) > 5 ? 'big' : 'ball'); }
      else if (s.t === 'p') { const xs = s.p.map(a => a[0]), ys = s.p.map(a => a[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); q.translate((x0 + x1) / 2, (y0 + y1) / 2); q.scale((x1 - x0) / 2 || .01, (y1 - y0) / 2 || .01); q.fillStyle = skin(R, t !== undefined ? 't' + t : 'p'); }
      else { const a = Math.atan2(s.y1 - s.y0, s.x1 - s.x0), r = Math.max(s.r0, s.r1), f = Math.cos(a) * .7 + -Math.sin(a) * -.4 > 0 ? 1 : -1, nx = Math.sin(a) * f, ny = -Math.cos(a) * f, mx = (s.x0 + s.x1) / 2, my = (s.y0 + s.y1) / 2, g = q.createLinearGradient(mx + nx * r, my + ny * r, mx - nx * r, my - ny * r), b = t ?? 3; g.addColorStop(0, str(blend(R[Math.min(5, b + 1)], R[b], .2))); g.addColorStop(.5, str(R[b])); g.addColorStop(1, str(blend(R[Math.max(0, b - 1)], R[Math.max(0, b - 2)], .3))); q.fillStyle = g; }
      q.fill(); q.restore(); this.g[id] = o.on ? this.g[id] || s : s; return id;
    }
    // Superellipse. o: n squareness, rot radians, on: only paint over this part id, tone: near one tone, sep: false for no seam, cut: nothing below this line
    e(x, y, a, b, R, o = {}) { return this.lay({ t: 'e', x: x + .5, y: y + .5, a: Math.max(.3, a + .35), b: Math.max(.3, b + .35), r: o.rot || 0, n: o.n || 2.2 }, R, o, o.on || ++this.part); }
    p(pts, R, o = {}) { return this.lay({ t: 'p', p: pts.map(([x, y]) => [x + .25, y + .25]), r: o.r ?? 1.3 }, R, o, o.on || ++this.part); }
    // Stroke from a to b, r thick, tapering to r2.
    l(x0, y0, x1, y1, r, R, r2 = r, o = {}) { if (typeof r2 === 'object') { o = r2; r2 = r; } return this.lay({ t: 'l', x0: x0 + .5, y0: y0 + .5, x1: x1 + .5, y1: y1 + .5, r0: Math.max(.35, r + .3), r1: Math.max(.35, r2 + .3) }, R, { sep: r > 1.5 ? undefined : false, ...o }, ++this.part); }
    // A soft bendy tube through these points, for tails.
    c(pts, r, R) { const q = this.q, P = pts.map(([x, y]) => [x + .5, y + .5]), go = (c, w, dx = 0, dy = 0) => { q.strokeStyle = str(c); q.lineWidth = w; q.beginPath(); q.moveTo(P[0][0] + dx, P[0][1] + dy); if (P.length === 3) q.quadraticCurveTo(P[1][0] + dx, P[1][1] + dy, P[2][0] + dx, P[2][1] + dy); else q.bezierCurveTo(...P.slice(1).flatMap(([x, y]) => [x + dx, y + dy])); q.stroke(); }; for (const [x, y] of P) this.see(x - r - 1, y - r - 1, x + r + 1, y + r + 1); q.save(); q.lineCap = 'round'; q.globalCompositeOperation = 'source-atop'; go(R[1], r * 2 + 1.5); q.globalCompositeOperation = 'source-over'; go(R[2], r * 2); q.globalCompositeOperation = 'source-atop'; go(R[3], r * 1.5, -r * .22, -r * .2); q.globalAlpha = .7; go(R[4], r * .7, -r * .42, -r * .4); q.restore(); return ++this.part; }
    // Free lines and fills for faces: f draws the path in art units.
    ink(c, w, f) { const q = this.q; if (!this.live && !this.tight) this.see(-9, -9, this.w + 9, this.h + 9); q.strokeStyle = str(c); q.lineWidth = w; q.lineCap = q.lineJoin = 'round'; q.beginPath(); f(q); q.stroke(); return this; }
    fill(c, f) { const q = this.q; if (!this.live && !this.tight) this.see(-9, -9, this.w + 9, this.h + 9); q.fillStyle = typeof c === 'number' ? str(c) : c; q.beginPath(); f(q); q.fill(); return this; }
    // The edge: a deep shade of whatever colour it goes round.
    outline(w = .8) {
      const { q, cv } = this, k = this.live ? Math.ceil(HD.K / 2) : cv.hd, b = this.bb || [0, 0, this.w, this.h], p = this.pad, X = Math.max(-p, Math.floor(b[0] - 2)), Y = Math.max(-p, Math.floor(b[1] - 2)), W = Math.min(this.w + p, Math.ceil(b[2] + 2)) - X, H = Math.min(this.h + p, Math.ceil(b[3] + 2)) - Y; if (W < 1 || H < 1) return this;   // only where something was drawn
      let r = rims.get(k); if (!r || r.width < W || r.height < H) rims.set(k, r = HD.make(Math.max(W, r?.width || 0), Math.max(H, r?.height || 0), k)); const x = r.getContext('2d'); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W + 1, H + 1);
      for (let i = 0; i < 8; i++) x.drawImage(cv, X, Y, W, H, Math.cos(i * .7854) * w, Math.sin(i * .7854) * w, W, H); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(46,24,62,.7)'; x.fillRect(0, 0, W + 1, H + 1);
      q.globalCompositeOperation = 'destination-over'; q.drawImage(r, 0, 0, W, H, X, Y, W, H); q.globalCompositeOperation = 'source-over'; return this;
    }
    canvas() { return this.cv; }
  }

  // ---------------------------------------------------------------- pets
  // plan 'blob' is one body with a face; 'chibi' has a big head on a small body.
  const RIG = {
    blip:     { plan: 'blob', rx: 10, ry: 9.5, eye: [3, 4], gap: 4.5, feet: 0, sprout: 1 },
    bibi:     { plan: 'blob', rx: 14, ry: 13, eye: [4, 5], gap: 6, feet: 3, arms: 1, ears: 'round' },
    grub:     { plan: 'blob', rx: 15, ry: 11, eye: [3, 4], gap: 5.5, feet: 3, arms: 1, ears: 'nub', fang: 1 },
    pippin:   { plan: 'chibi', h: [15, 12.5], b: [9, 8], leg: 4, eye: [5, 6], gap: 7, ears: 'tuft', tail: 'nub', brow: 1 },
    zoomy:    { plan: 'chibi', h: [13.5, 12], b: [8.5, 9], leg: 6, eye: [4, 5], gap: 6, ears: 'rabbitS', tail: 'puff' },
    lulu:     { plan: 'chibi', h: [14.5, 12.5], b: [9, 8.5], leg: 4, eye: [5, 6], gap: 6.5, ears: 'cat', tail: 'long', lash: 1 },
    scruff:   { plan: 'chibi', h: [15, 12], b: [9.5, 8.5], leg: 5, eye: [4, 5], gap: 6, ears: 'fox', tail: 'fox', spikes: 1, fang: 1 },
    hootle:   { plan: 'blob', rx: 17, ry: 18, eye: [6, 7], gap: 7.5, feet: 4, wings: 'fold', ears: 'horn', beak: 1, rings: 1, chest: 1, ey: -4 },
    tinkit:   { plan: 'chibi', h: [17, 14], b: [11, 10], leg: 5, eye: [4, 7], gap: 7, ears: 'antenna', hn: 5, screen: 1, bolt: 1 },
    drakko:   { plan: 'chibi', h: [16, 14], b: [12, 12], leg: 5, eye: [5, 6], gap: 7.5, ears: 'horns', tail: 'drake', wings: 'bat', snout: 1, ridge: 1, fang: 1 },
    bunbolt:  { plan: 'chibi', h: [15, 13], b: [10.5, 11], leg: 7, eye: [5, 6], gap: 6.5, ears: 'rabbit', tail: 'puff', bolt: 1 },
    petalyn:  { plan: 'chibi', h: [15, 13], b: [10.5, 11], leg: 7, eye: [5, 7], gap: 6.5, ears: 'deer', tail: 'nub', lash: 1, dots: 1, wreath: 1 },
    mewsy:    { plan: 'chibi', h: [17, 13.5], b: [11.5, 11], leg: 4, eye: [5, 6], gap: 7.5, ears: 'cat', tail: 'long', whisk: 1, catmouth: 1 },
    embrit:   { plan: 'chibi', h: [16, 13], b: [10.5, 11], leg: 5, eye: [4, 6], gap: 7, ears: 'fox', tail: 'flame', snoutW: 1, quiff: 1 },
    gloop:    { plan: 'blob', rx: 20, ry: 15, eye: [5, 6], gap: 7, feet: 0, drip: 1, bigmouth: 1, ey: -5 },
    mossback: { plan: 'chibi', h: [13, 11.5], b: [17, 12], leg: 4, eye: [4, 5], gap: 6, ears: 'sprout', shell: 1, sleepy: 1 },
    noctip:   { plan: 'blob', rx: 16, ry: 17, eye: [6, 6], gap: 7, feet: 0, wisp: 1, wings: 'bat', ears: 'cat', fang: 1, float: 5, ey: -4 },
    celesti:  { plan: 'chibi', h: [16, 13.5], b: [10, 11], leg: 5, eye: [6, 7], gap: 7.5, ears: 'long', tail: 'star', wings: 'angel', gem: 1, halo: 1, float: 3 },
  };
  for (const k in RIG) { const e = RIG[k].eye; if (e[1] < 7) e[1]++; }   // big eyes, all of them
  // Dark at the top where the lashes fall, a round pupil, and colour that brightens towards the bottom.
  const iris = (ec, i, j, w, h) => { const k = j / (h - 1), m = Math.abs(i - (w - 1) / 2); return k < .34 ? INK : m < (w > 4 ? 1 : .6) && k < .68 ? INK : k < .5 ? ec[1] : k < .72 ? ec[2] : k < .9 ? ec[3] : ec[4]; };
  const EYES = [[265, 45], [210, 75], [150, 60], [25, 75], [330, 65], [0, 65]].map(([h, s]) => ramp(h, s, 46));
  const palettes = new Map();
  function palette(g, old) {
    const k = g.coat + ',' + g.accent + ',' + !!old; if (palettes.has(k)) return palettes.get(k);
    let [, h, s, l] = DATA.COATS[g.coat], [, ah, as, al] = DATA.COATS[g.accent];
    if (Math.abs(((ah - h + 540) % 360) - 180) < 28 && Math.abs(al - l) < 22) { ah += 150; al = l > 70 ? 58 : 80; }
    if (old) { s *= .55; l += (90 - l) * .3; as *= .6; }
    const c = { main: ramp(h, s, l), accent: ramp(ah, as, al), belly: ramp(toward(h, 45, .3), s * .6, Math.min(94, l + (100 - l) * .62)), cheek: ramp(toward(h, 350, .92), 80, clamp(l + 2, 62, 78)) }; palettes.set(k, c); return c;
  }
  const W = 80, H = 84, GROUND = 78, buf = new PB(W, H); buf.live = true;

  const love = (q, h) => { q.moveTo(0, h * .95); q.bezierCurveTo(-h * 1.5, -h * .1, -h * .9, -h * 1.15, 0, -h * .35); q.bezierCurveTo(h * .9, -h * 1.15, h * 1.5, -h * .1, 0, h * .95); };
  // pose: eye, mouth, lx/ly gaze, dir -1..1, walk (phase 0..1 or null), arms, sq squash, bob, back, sit, blush, hat, wag, stage, flap
  function pet(species, g, pose = {}, B = buf) {
    const r = RIG[species] || RIG.blip, c = palette(g, pose.stage === 'elder'), k = [.94, 1, 1.07][g.size] || 1, o = { eye: 'open', mouth: 'smile', lx: 0, ly: 0, dir: 0, walk: null, arms: 'down', sq: 0, bob: 0, wag: 0, flap: 0, ...pose }, me = globalThis.G?.S?.pet, F = o.fat ?? (me && me.g === g && pose.stage === me.stage ? SIM.fat(me) : 0);
    const worn = [].concat(o.hat || []), slot = id => DATA.HATS[id.split(':')[0]]?.[2] || 'head', topped = worn.some(id => slot(id) === 'head');
    B.clear(); const cx = W / 2, sx = k * (1 + o.sq * .5), sy = k * (1 - o.sq), gy = GROUND - (r.float || 0) + (r.float ? Math.sin(o.wag * 1.3) * 1.5 : 0), dir = o.dir, M = c.main, A = c.accent, L = c.belly;
    const step = o.walk === null ? 0 : Math.sin(o.walk * Math.PI * 2), hop = o.walk === null ? 0 : Math.abs(step) * 1.2;
    let hx, hy, hrx, hry, bx, by, brx, bry, low = o.crouch ?? (o.sit ? 1 : 0), leg = (r.leg || 0) * k * (1 - low) + 1.5 * low; const drag = o.drag || 0, lift = o.lift || 0;
    if (r.plan === 'blob') { hrx = brx = r.rx * sx * (1 + F * .2); hry = bry = r.ry * sy; hx = bx = cx; hy = by = gy - bry - (r.feet ? 1.5 : 0) - hop - o.bob * .5; }
    else { brx = r.b[0] * sx * (1 + F * .42); bry = r.b[1] * sy * (1 + Math.max(0, F) * .12); hrx = r.h[0] * sx; hry = r.h[1] * sy; bx = cx - dir * 1; by = gy - leg - bry + 1 - hop; hx = cx + dir * 1.5; hy = by - bry - hry * .52 + 1 - o.bob; }
    const top = hy - hry, blob = r.plan === 'blob', S = o.back ? -1 : 1, wag0 = Math.sin(o.wag) * 2.5, tx = bx - (dir || .4) * 2 * S;

    const tail = () => {
      const s = dir > .15 ? -1 : 1, x = bx + s * brx * .75, y = by + bry * .45, wag = wag0 + s * drag * 1.4 + lift * .6;
      if (r.tail === 'nub') B.e(x + s * 2, y, 3, 3, M); if (r.tail === 'puff') B.e(x + s * 3, y, 4.5, 4.5, L);
      if (r.tail === 'long') { B.c([[x - s * 2, y + 2], [x + s * 9, y + 5], [x + s * (13 - wag * .4), y - 3], [x + s * (10 + wag), y - 12]], 2.3, M); B.e(x + s * (10 + wag), y - 13, 2.6, 3, A, { sep: false }); }
      if (r.tail === 'fox') { B.e(x + s * 6, y - 4 + wag * .5, 8, 4.5, M, { rot: s * -.7 }); B.e(x + s * 10.5, y - 8.5 + wag * .5, 3.6, 3.2, L, { sep: false }); }
      if (r.tail === 'flame') { const f = wag * .8; B.p([[x, y + 3], [x + s * 9, y + 3], [x + s * 15, y - 5 + f], [x + s * 13, y - 9], [x + s * 15, y - 17 + f], [x + s * 9, y - 12], [x + s * 6, y - 19 - f], [x + s * 4, y - 8]], C.orange); B.p([[x + s * 2, y + 1], [x + s * 9, y + 1], [x + s * 11, y - 5 + f], [x + s * 8, y - 11 - f], [x + s * 5, y - 5]], C.yellow, { sep: false, tone: 4 }); }
      if (r.tail === 'drake') { B.l(x - s * 3, y + 2, x + s * 7, y + 4, 4.5, M, 3); B.c([[x + s * 5, y + 4], [x + s * 12, y + 5], [x + s * 14, y - 3 + wag]], 2.7, M); B.p([[x + s * 11, y - 4 + wag], [x + s * 15, y - 11 + wag], [x + s * 18, y - 3 + wag]], A); }
      if (r.tail === 'star') { B.l(x, y, x + s * 9, y - 6 + wag, 1.8, M, 1.4); star(x + s * 11, y - 9 + wag, 5, C.gold); }
    };
    const star = (x, y, q, R) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? q * .5 : q; p.push([x + Math.cos(a) * d, y + Math.sin(a) * d]); } B.p(p, R); };
    const wings = () => { const f = Math.sin(o.flap || o.wag * .6) * 4; for (const s of [-1, 1]) {
      const x = bx + s * brx * .6, y = by - bry * .35;
      if (r.wings === 'bat') { B.p([[x, y + 5], [x + s * 6, y - 7 - f], [x + s * 17, y - 12 - f], [x + s * 18, y - 1 - f * .5], [x + s * 13, y - 2], [x + s * 11, y + 5], [x + s * 6, y + 2]], A); }
      if (r.wings === 'angel') { B.e(x + s * 9, y - 5 - f, 8, 4, C.white, { rot: s * -.7 }); B.e(x + s * 8, y - f * .5, 7, 3.4, C.white, { rot: s * -.35 }); B.e(x + s * 6, y + 4, 5, 3, C.white); }
    } };
    const ears = (R, front) => { const e = r.ears, t = Math.sin(o.wag * .5) * .8 + lift, D = drag * .9; for (const s of [-1, 1]) {
      const x = hx + s * hrx * .62, y = hy - hry * .68;
      if (e === 'round') { B.e(x, y - 1, 4.2, 4.2, R); front && B.e(x, y - .5, 2, 2, A, { sep: false, tone: 3 }); }
      if (e === 'nub') { B.e(x - s * 3, y - 3, 1.6, 3.6, R); B.e(x - s * 3, y - 6, 2, 2, A); }
      if (e === 'tuft') { B.p([[x - s * 5, y + 2], [x + s * 1 + D, y - 8 + lift], [x + s * 5 + D, y - 7 + t], [x + s * 4, y + 4]], A); }
      if (e === 'horn') { B.p([[x - s * 6, y + 3], [x + s * 1 + D, y - 10 + t], [x + s * 4, y + 5]], A); }
      if (e === 'cat') { B.p([[x - s * 6, y + 2], [x + s * .5 + D, y - 9 + t], [x + s * 5, y + 5]], R); front && B.p([[x - s * 3, y], [x + s * .5 + D * .6, y - 5 + t], [x + s * 2.5, y + 2]], C.pink, { sep: false, tone: 3 }); }
      if (e === 'fox') { B.p([[x - s * 6, y + 2], [x + s * 3 + D, y - 13 + t], [x + s * 6, y + 5]], R); front && B.p([[x - s * 2, y - 1], [x + s * 2 + D * .6, y - 8 + t], [x + s * 3, y + 2]], C.dark, { sep: false, tone: 2 }); B.p([[x + s * 0 + D * .6, y - 8 + t], [x + s * 3 + D, y - 13 + t], [x + s * 4.4 + D * .5, y - 7 + t]], C.dark, { sep: false, tone: 1 }); }
      if (e === 'rabbit' || e === 'rabbitS') { const q = e === 'rabbit' ? 1 : .68, fl = s > 0 && o.eye !== 'happy' ? .25 : 0; B.e(x - s * 2 + D * 1.3, y - 10 * q + lift * .8, 3.8, 12 * q, R, { rot: s * (.16 + fl) + D * .1 }); front && B.e(x - s * 2 + D * 1.3, y - 9.5 * q + lift * .8, 1.7, 8.5 * q, C.pink, { rot: s * (.16 + fl) + D * .1, sep: false, tone: 3 }); if (r.bolt) B.e(x + s * 0 + D * 2.2, y - 18 + lift, 2.4, 3, A, { sep: false }); }
      if (e === 'long') { B.e(x + s * 6 + D * .6, y + 4 + lift, 4, 11, R, { rot: s * (-.75 - lift * .08) }); B.e(x + s * 11.5 + D, y + 9.5 + lift * 1.8, 3, 3.6, A, { rot: s * -.75, sep: false }); }
      if (e === 'deer') { B.e(x + s * 5, y + 2, 6, 3.2, R, { rot: s * -.35 }); front && B.e(x + s * 5, y + 2, 3.6, 1.5, C.pink, { rot: s * -.35, sep: false, tone: 3 }); B.l(x - s * 3, y - 1, x - s * 1, y - 11, 1.4, C.brown, 1); B.l(x - s * 1.6, y - 6, x + s * 4, y - 9, 1.1, C.brown, .8); }
      if (e === 'horns') { B.l(x - s * 2, y + 1, x + s * 3, y - 6, 2.8, C.cream, 1.8); B.l(x + s * 3, y - 6, x + s * 2, y - 11, 1.8, C.cream, .8); }
      if (e === 'antenna') { B.l(x - s * 3, y, x - s * 1 + D * 1.4, y - 9 + t, 1, C.grey, .8); B.e(x - s * 1 + D * 1.6, y - 11 + t, 2.8, 2.8, C.yellow); B.e(hx + s * (hrx + .5), hy + 1, 2.6, 4, C.grey); }
    } if (e === 'sprout' || r.sprout) { const y = top, t2 = Math.sin(o.wag * .5) + drag * 1.2; B.l(hx, y + 1, hx + t2 * .7, y - 5, .9, C.leaf, .7); B.e(hx - 3.6 + t2, y - 6.5 + lift, 3.6, 2, C.leaf, { rot: .45 + lift * .14 }); B.e(hx + 3.6 + t2, y - 6.5 + lift, 3.6, 2, C.leaf, { rot: -.45 - lift * .14 }); } };
    const legs = () => { const R = g.pattern === 4 ? A : M, d = blob ? brx * .5 : brx * .55; for (const s of [-1, 1]) { const lift = Math.max(0, step * s) * 2.5, x = bx + s * d + (o.walk === null ? 0 : -step * s * 1.5 * dir); if (low > .5) { B.e(bx + s * (d + 3), gy - 2, 4, 2.6, R); continue; } if (!blob) B.l(x, by + bry * .6, x, gy - 3 - lift, 2.7, M); B.e(x + dir * .8, gy - 2 - lift, 3.8, 2.4, R); } };
    const hands = [], gloves = () => { const id = worn.find(i => slot(i) === 'hands'); if (!id) return; const [k, d] = id.split(':'), K = C[d || DATA.DYE[k]] || C.red; for (const [x, y] of hands) { const q = k === 'boxing' ? 4.4 : 3; B.e(x, y, q, q, K); if (k !== 'gloves') B.box(x - 2, y - (k === 'boxing' ? 5 : 3), 5, 2, C.white[4]); } };
    const arms = () => { if (blob && !r.arms) { for (const s of [-1, 1]) hands.push([bx + s * brx * .96, by + 4]); return; } const R = g.pattern === 4 ? A : M, y = blob ? by + 2 : by - bry * .35, d = blob ? brx * .92 : brx * .85, a = o.arms; for (const s of [-1, 1]) {
      let ex = s * 4, ey = 5; const sw = step * s * 2; if (a === 'up' || (a === 'wave' && s > 0)) { ex = s * 5; ey = -8 + (a === 'wave' ? Math.sin(o.wag * 3) * 2 : 0); } if (a === 'out') { ex = s * 8; ey = -1; } if (a === 'mouth') { ex = -s * 3; ey = -3; } if (a === 'hold') { ex = -s * 2; ey = 1; } if (o.limb) [ex, ey] = o.limb[s < 0 ? 0 : 1]; if (ey < 0 && ex * s > 0) ex += s * Math.max(0, hrx + 2 - d - 5) * Math.min(1, ey / -8);   // raised hands clear the head
      B.l(bx + s * d, y, bx + s * d + ex, y + ey + sw, 2.4, R, 2.2); hands.push([bx + s * d + ex, y + ey + sw]); const w = worn.find(i => ['tee', 'hero', 'stripes', 'jacket', 'cardigan'].includes(i.split(':')[0])); if (w) { const [k, dy] = w.split(':'), q = k === 'tee' || k === 'hero' ? .45 : .8; B.l(bx + s * d, y, bx + s * d + ex * q, y + (ey + sw) * q, 2.9, C[dy || DATA.DYE[k]] || C.teal, 2.7); } } };

    // back to front
    { const id = worn.find(i => i.startsWith('cape')); if (id) { const K = C[id.split(':')[1] || 'red'], w = Math.sin(o.wag * .6) * 1.5, t = blob ? by - bry * .1 : by - bry * .8, q = blob ? brx : Math.max(brx, 9); B.p([[bx - q * .7, t], [bx + q * .7, t], [bx + q * 1.45 + w, gy - 2], [bx - q * 1.45 + w, gy - 2]], K); } }
    if (!o.back) { tail(); wings(); }
    if (r.ears !== 'horns') ears(M, !o.back);
    if (!blob || r.feet) legs();
    if (r.shell) { B.e(bx - dir * 2, by - 3, brx + 2, bry + 1.5, C.brown); const sh = B.part; for (const [a, b, q] of [[-9, -4, 4], [0, -8, 4.5], [9, -4, 4], [-4, 2, 4], [5, 2, 4]]) B.e(bx + a, by + b, q, q - .7, C.leaf, { on: sh }); }
    let body; if (r.shell) { body = B.e(bx, by + 2, brx * .62, bry * .85, L); }
    else body = B.e(bx, by, brx, bry, M, { n: r.hn ? 3.4 : blob ? 2.3 : 2.2 });
    if (r.wisp) { for (let i = -2; i <= 2; i++) B.e(bx + i * brx * .37, gy - 1.5 + Math.sin(o.wag + i * 1.7) * 1.2, brx * .23, 4, M, { sep: false }); }
    if (r.drip) { B.e(bx, gy - 3, brx + 3, 4, M, { sep: false }); B.e(bx - brx - 1, gy - 1.6, 3, 2, M, { sep: false }); B.e(bx + brx + 2, gy - 1.6, 4, 2, M, { sep: false }); B.e(bx - 8, by - 7, 2.2, 1.6, M, { on: body, tone: 5 }); B.e(bx + 10, by + 2, 2, 2, M, { on: body, tone: 4 }); B.e(bx - 11, by + 4, 1.4, 1.4, M, { on: body, tone: 4 }); }
    if (!o.back && !r.shell) { if (r.chest) { B.e(bx + dir, by + bry * .4, brx * .68, bry * .62, L, { on: body }); for (const [a, b] of [[-4, 4], [3, 4], [0, 8], [-6, 9], [6, 9]]) { B.dot(bx + a, by + b, A[2]); B.dot(bx + a + 1, by + b + 1, A[2]); B.dot(bx + a + 2, by + b, A[2]); } } else if (!r.drip) B.e(bx + dir * 1.5, by + bry * (blob ? .55 : .25), brx * .58, bry * (blob ? .5 : .68), L, { on: body }); }
    const pat = (id, x, y, rx, ry, head) => {   // coat pattern, clipped to one part
      const P = g.pattern; if (P === 1) { for (const [a, b, q] of head ? [[-.62, -.45, 2.6], [.5, -.72, 2], [.78, -.1, 1.8]] : [[-.8, -.2, 2], [.8, .1, 2.2]]) B.e(x + a * rx, y + b * ry, q, q * .9, A, { on: id }); }
      if (P === 2) { for (const a of head ? [-.34, 0, .34] : [0]) if (head) B.e(x + a * rx, y - ry * .82, 1.2, ry * (a ? .26 : .36), A, { on: id, tone: 2 }); if (!r.chest) for (const s of [-1, 1]) for (const b of [-.1, .3]) B.e(x + s * rx * .95, y + b * ry, rx * .24, .9, A, { on: id, tone: 2 }); }
      if (P === 3 && head) B.e(x + rx * .45, y - ry * .25, rx * .5, ry * .62, A, { on: id });
    };
    if (!r.shell) pat(body, bx, by, brx, bry, blob);
    if (r.bolt && !blob && !o.back) B.p([[bx + 1, by - 5], [bx - 4, by + 2], [bx - .5, by + 2], [bx - 2, by + 7], [bx + 4, by - .5], [bx + .7, by - .5], [bx + 3, by - 5]], C.yellow, { sep: false });
    if (r.wings === 'fold') { const f = o.arms === 'up' ? -9 : o.arms === 'out' ? -4 : 0; for (const s of [-1, 1]) B.e(bx + s * (brx * .92 - f * .3), by + 3 + f, 4.5, 9.5, A, { rot: s * (-.18 + f * .1) }); }
    dress(B, worn.find(i => slot(i) === 'body'), { on: body, bx, by, brx, bry, blob, back: o.back, dir });
    arms(); gloves();
    let head = body;
    if (!blob) { head = B.e(hx, hy, hrx, hry, M, { n: r.hn || 2.35 }); pat(head, hx, hy, hrx, hry, true); }
    if (r.ears === 'horns') ears(M, true);
    if (r.spikes) for (const a of [-7, -1, 5]) B.p([[hx + a - 3, top + 3], [hx + a + 1, top - 6 + Math.abs(a) * .3], [hx + a + 4, top + 3]], A);
    if (r.quiff) { B.p([[hx - 5, top + 4], [hx - 2, top - 5], [hx + 1, top], [hx + 5, top - 7], [hx + 6, top + 4]], C.orange); }
    if (r.ridge && o.back) for (let i = 0; i < 3; i++) B.p([[hx - 3, top + 3 + i * 9], [hx, top - 3 + i * 9], [hx + 3, top + 3 + i * 9]], A);
    if (r.ridge && !o.back) B.p([[hx - 3, top + 3], [hx, top - 5], [hx + 3, top + 3]], A);

    // face
    const fx = hx + dir * 3.2, fy = hy + (r.ey ?? 1) + (blob && r.ey === undefined ? -1.5 : 0) + (o.ly || 0) * .6;
    if (!o.back) {
      if (r.screen) B.e(fx * .6 + hx * .4, hy + .5, hrx - 3, hry - 3, C.dark, { on: head, n: 5, tone: 2 });
      if (r.snoutW) { B.e(fx, fy + 5, 8.5, 5, L, { on: head }); } if (r.snout) B.e(fx, fy + 6, 7, 4, L, { on: head });
      if (r.rings) for (const s of [-1, 1]) B.e(fx + s * r.gap, fy, r.eye[0] * .5 + 4, r.eye[1] * .5 + 3.4, L, { on: head, tone: 4 });
      const [ew, eh] = r.eye.map(v => Math.round(v * (k > 1 ? 1.05 : 1))), ec = EYES[g.eye] || EYES[0], mode = o.eye, ink = r.screen ? C.teal[4] : INK, lid = r.sleepy || pose.stage === 'elder';
      const Q = B.q;
      for (const s of [-1, 1]) {
        const mx = fx + s * r.gap + .5, my = fy + .5, a = ew / 2 + .25, b = eh / 2 + .15, y = my - b, x = mx - a, lw = 1.15;
        if (mode === 'closed' || mode === 'blink' || mode === 'sleepy') B.ink(ink, lw, q => { q.moveTo(mx - a, my + b * .35); q.quadraticCurveTo(mx, my + b * (mode === 'sleepy' ? .75 : 1.15), mx + a, my + b * .35); });
        else if (mode === 'happy' || mode === 'squeeze') B.ink(ink, lw + .25, q => { q.moveTo(mx - a, my + b * .35); q.quadraticCurveTo(mx, my - b * 1.1, mx + a, my + b * .35); });
        else if (mode === 'dizzy') B.ink(ink, lw, q => { for (let i = 0; i < 26; i++) { const k = i / 25, t = k * 11 + o.wag * .5; q[i ? 'lineTo' : 'moveTo'](mx + Math.cos(t) * k * (a + .4), my + Math.sin(t) * k * (b + .1)); } });
        else if (mode === 'love') { const h = 3.4; Q.save(); Q.translate(mx, my); B.fill(C.red[3], q => love(q, h)); B.fill('rgba(255,255,255,.75)', q => q.ellipse(-h * .45, -h * .35, h * .2, h * .28, .6, 0, 7)); Q.restore(); }
        else {
          const wd = mode === 'wide' ? .7 : 0, A2 = a + wd, B2 = b + wd, gx = clamp(o.lx, -1, 1), gz = clamp(o.ly, -1, 1); Q.save(); Q.beginPath(); Q.ellipse(mx, my, A2, B2, 0, 0, 7); Q.clip();
          if (r.screen) { const g2 = Q.createLinearGradient(0, my - B2, 0, my + B2); g2.addColorStop(0, '#d9fff6'); g2.addColorStop(1, str(C.teal[4])); Q.fillStyle = g2; Q.fillRect(x - 2, y - 2, ew + 6, eh + 6); }
          else {
            const g2 = Q.createLinearGradient(0, my - B2, 0, my + B2); g2.addColorStop(0, str(INK)); g2.addColorStop(.34, str(blend(INK, ec[1], .75))); g2.addColorStop(.62, str(ec[2])); g2.addColorStop(.85, str(ec[3])); g2.addColorStop(1, str(ec[4])); Q.fillStyle = g2; Q.fillRect(x - 2, y - 2, ew + 6, eh + 6);
            Q.fillStyle = 'rgba(30,16,44,.92)'; Q.beginPath(); Q.ellipse(mx + gx * .7, my + gz * .6 - B2 * .08, A2 * .5, B2 * .52, 0, 0, 7); Q.fill();
            Q.fillStyle = '#fff'; Q.beginPath(); Q.ellipse(mx - A2 * .34 + gx * .6, my - B2 * .42 + gz * .5, A2 * .36, B2 * .3, -.3, 0, 7); Q.fill(); Q.globalAlpha = .85; Q.beginPath(); Q.arc(mx + A2 * .36 + gx * .5, my + B2 * .42 + gz * .4, A2 * .17, 0, 7); Q.fill(); Q.globalAlpha = 1;
          }
          if (mode === 'sad') { Q.fillStyle = str(M[3]); Q.beginPath(); Q.moveTo(mx - A2 - 1, my - B2 - 1); Q.lineTo(mx + A2 + 1, my - B2 - 1); Q.lineTo(mx + A2 + 1, my - B2 * (s > 0 ? .1 : .75)); Q.lineTo(mx - A2 - 1, my - B2 * (s > 0 ? .75 : .1)); Q.fill(); }
          if (mode === 'angry') { Q.fillStyle = str(M[3]); Q.beginPath(); Q.moveTo(mx - A2 - 1, my - B2 - 1); Q.lineTo(mx + A2 + 1, my - B2 - 1); Q.lineTo(mx + A2 + 1, my - B2 * (s > 0 ? .9 : .05)); Q.lineTo(mx - A2 - 1, my - B2 * (s > 0 ? .05 : .9)); Q.fill(); }
          if (lid && mode === 'open') { Q.fillStyle = str(M[3]); Q.fillRect(x - 2, my - B2 - 1, ew + 6, B2 * .75 + 1); }
          Q.restore();
          if (!r.screen) {   // lashes
            if (mode === 'angry') B.ink(INK, 1.1, q => { q.moveTo(mx - s * (A2 + .4), my - B2 * .1); q.lineTo(mx + s * (A2 + .4), my - B2 * .95); }); else if (mode === 'sad') B.ink(INK, .8, q => { q.moveTo(mx - s * A2, my - B2 * .72); q.lineTo(mx + s * A2, my - B2 * .14); });
            else if (lid && mode === 'open') B.ink(INK, .9, q => { q.moveTo(mx - A2, my - B2 * .25); q.lineTo(mx + A2, my - B2 * .25); }); else B.ink(INK, .85, q => q.ellipse(mx, my, A2, B2, 0, Math.PI * 1.08, Math.PI * 1.92));
          }
          if (r.lash) B.ink(INK, .7, q => { q.moveTo(mx + s * A2 * .85, my - B2 * .5); q.lineTo(mx + s * (A2 + 1.3), my - B2 * .95); q.moveTo(mx + s * A2, my - B2 * .1); q.lineTo(mx + s * (A2 + 1.4), my - B2 * .4); });
        }
        if (r.brow && mode === 'open') B.ink(A[1], 1, q => { q.moveTo(mx - 1.8, y - 1.8); q.quadraticCurveTo(mx, y - 2.7, mx + 1.8, y - 1.8); });
        if (!r.screen) { const X = fx + s * (r.gap + ew * .5 + 1.6) + .5, Y = fy + eh * .5 + 1.9, q = o.blush ? 4.4 : 3.5, g2 = Q.createRadialGradient(0, 0, 0, 0, 0, q), K2 = c.cheek[o.blush ? 2 : 3], rgb = `${K2 & 255},${K2 >> 8 & 255},${K2 >> 16 & 255}`; g2.addColorStop(0, `rgba(${rgb},${o.blush ? 1 : .9})`); g2.addColorStop(.45, `rgba(${rgb},${o.blush ? .85 : .65})`); g2.addColorStop(1, `rgba(${rgb},0)`); Q.save(); Q.globalCompositeOperation = 'source-atop'; Q.translate(X, Y); Q.scale(1, .68); Q.fillStyle = g2; Q.beginPath(); Q.arc(0, 0, q, 0, 7); Q.fill(); Q.restore(); }
        if (r.whisk) for (const k of [-1, 1]) B.ink(M[1], .55, q => { q.moveTo(fx + .5 + s * hrx * .74, fy + 5.2 + k * .9); q.quadraticCurveTo(fx + .5 + s * (hrx * .74 + 3), fy + 5 + k * 1.3, fx + .5 + s * (hrx * .74 + 5.6), fy + 5 + k * 2.1); });
      }
      const x = fx, y = fy + eh * .5 + (r.snout || r.snoutW ? 3 : 1.5), mt = o.mouth, tongue = C.rose[3], X = x + .5, Y = y + .5, mth = '#7a2440', line = f => B.ink(ink, .95, f);
      const gape = (w, h, tg = 1) => { Q.save(); Q.beginPath(); Q.moveTo(X - w, Y); Q.quadraticCurveTo(X, Y - .5, X + w, Y); Q.bezierCurveTo(X + w, Y + h * 1.25, X - w, Y + h * 1.25, X - w, Y); Q.closePath(); Q.fillStyle = r.screen ? str(C.teal[4]) : mth; Q.fill(); if (tg && !r.screen) { Q.clip(); Q.fillStyle = str(C.rose[4]); Q.beginPath(); Q.ellipse(X, Y + h * .98, w * .66, h * .5, 0, 0, 7); Q.fill(); } Q.restore(); if (!r.screen) B.ink('#4a1a34', .6, q => { q.moveTo(X - w, Y); q.quadraticCurveTo(X, Y - .5, X + w, Y); q.bezierCurveTo(X + w, Y + h * 1.25, X - w, Y + h * 1.25, X - w, Y); }); };
      if (r.snoutW || r.catmouth) { B.fill(r.snoutW ? INK : C.pink[2], q => { q.moveTo(X - 1.5, Y - 2); q.quadraticCurveTo(X, Y - 2.7, X + 1.5, Y - 2); q.quadraticCurveTo(X + .6, Y - .5, X, Y - .5); q.quadraticCurveTo(X - .6, Y - .5, X - 1.5, Y - 2); }); } if (r.snout) for (const k of [-1, 1]) B.fill(L[1], q => q.ellipse(X + k * 2.6, Y - 1.8, .7, .9, k * .3, 0, 7));
      if (r.beak) { const op = ['open', 'chew', 'o', 'cry'].includes(mt); B.p([[x - 3.5, y - 3], [x + 4, y - 3], [x + .5, y + 2 + (op ? 1 : 0)]], C.orange); if (op) B.p([[x - 2, y + 1], [x + 3, y + 1], [x + .5, y + 5]], C.rose, { sep: false }); }
      else if (r.bigmouth) { const op = mt === 'open' || mt === 'cry' ? 6 : mt === 'chew' ? 3 : 2; B.e(x, y + 4, 9, op, C.dark, { on: head, tone: 1 }); if (op > 2) B.e(x + 1, y + 4 + op * .5, 5, op * .4, C.rose, { on: head, tone: 3 }); for (const [a, w] of [[-5, 1.5], [4, 1.2]]) B.fill('#fffdf4', q => { q.moveTo(X + a - w, Y + 3.6 - op * .8); q.lineTo(X + a + w, Y + 3.6 - op * .8); q.quadraticCurveTo(X + a + w * .5, Y + 6 - op * .8, X + a, Y + 6.2 - op * .8); q.quadraticCurveTo(X + a - w * .5, Y + 6 - op * .8, X + a - w, Y + 3.6 - op * .8); }); }
      else {
        if (mt === 'smile' || mt === 'cat') { if (r.catmouth || mt === 'cat') line(q => { q.moveTo(X - 3, Y + .1); q.quadraticCurveTo(X - 1.6, Y + 2.3, X, Y + .3); q.quadraticCurveTo(X + 1.6, Y + 2.3, X + 3, Y + .1); }); else line(q => { q.moveTo(X - 2.3, Y); q.quadraticCurveTo(X, Y + 2.3, X + 2.3, Y); }); }
        if (mt === 'open' || mt === 'sing') gape(mt === 'sing' ? 2.4 : 3.3, mt === 'sing' ? 4 : 3.7);
        if (mt === 'cry') gape(3.5, 4.1);
        if (mt === 'frown') line(q => { q.moveTo(X - 2.2, Y + 1.6); q.quadraticCurveTo(X, Y - .9, X + 2.2, Y + 1.6); });
        if (mt === 'flat') line(q => { q.moveTo(X - 1.5, Y + .9); q.lineTo(X + 1.5, Y + .9); }); if (mt === 'o') { B.fill(r.screen ? C.teal[4] : mth, q => q.ellipse(X, Y + .9, 1.45, 1.75, 0, 0, 7)); if (!r.screen) B.fill(C.rose[3], q => q.ellipse(X, Y + 1.7, .8, .6, 0, 0, 7)); }
        if (mt === 'chew') line(q => { q.moveTo(X - 3, Y); q.quadraticCurveTo(X - 1.5, Y + 2, X, Y + .8); q.quadraticCurveTo(X + 1.5, Y + 2, X + 3, Y); }); if (mt === 'tongue') { B.fill(C.rose[3], q => q.roundRect(X - .3, Y + .2, 2.2, 3, 1.1)); line(q => { q.moveTo(X - 2.3, Y); q.quadraticCurveTo(X, Y + 1.5, X + 2.3, Y); }); }
        if (r.fang && !['open', 'cry', 'chew', 'o'].includes(mt)) B.fill('#fffdf4', q => { const d = mt === 'smile' || mt === 'cat' ? .8 : 1.2; q.moveTo(X + 1, Y + d); q.lineTo(X + 2.5, Y + d - .5); q.lineTo(X + 2, Y + d + 1.9); });
      }
      if (o.shades && !worn.some(i => slot(i) === 'face')) { const ew = r.eye[0], eh = Math.max(4, r.eye[1] - 1), y = Math.round(fy - eh / 2); B.box(fx - r.gap - ew / 2 - 2, y, r.gap * 2 + ew + 4, 2, INK); for (const s of [-1, 1]) { B.box(fx + s * r.gap - ew / 2 - 1, y, ew + 3, eh, INK); B.box(fx + s * r.gap - ew / 2 + 1, y + 1, 2, 1, C.blue[4]); } }
      if (r.gem) B.p([[hx, top + 1], [hx + 3, top + 4], [hx, top + 8], [hx - 3, top + 4]], C.teal);
      if (pose.stage === 'elder' && !r.beak && !r.screen) { for (const s of [-1, 1]) B.e(x + s * 3.4, y - .4, 3, 1.3, C.white, { rot: s * .35 }); }
    }
    if (r.dots) for (const [a, b] of [[-6, -3], [6, -3], [-7, 2], [7, 2]]) B.box(bx + a, by + b, 2, 2, WHITE);
    if (o.back) { tail(); wings(); }
    if (r.wreath && !topped) for (const [a, b, R] of [[-7, 3, C.pink], [0, 1, C.yellow], [7, 3, C.pink]]) { B.e(hx + a, top + b, 2.8, 2.6, R); B.box(hx + a - .5, top + b - .5, 2, 2, WHITE); }
    if (r.halo && !topped) { B.e(hx, top - 6, 8, 2.6, C.gold); B.e(hx, top - 6, 5, 1, C.gold, { on: B.part, tone: 1 }); }
    const sign = o.sign ?? (me && me.g === g && pose.stage === me.stage ? me.sick ? DATA.ILLS[me.ill]?.sign : me.plaster > globalThis.G.S.last ? 'plaster' : '' : '');
    if (sign && !o.back) {
      const my = fy + r.eye[1] * .5 + 1.5, dot = (a, b, q = 2, t = C.red[3]) => { B.q.globalCompositeOperation = 'source-atop'; B.fill(t, c2 => c2.arc(a + 1, b + 1, q * .62, 0, 7)); B.q.globalCompositeOperation = 'source-over'; };
      if (sign === 'spots') for (const [a, b] of [[-.62, -.5], [.1, -.72], [.6, -.35], [-.78, .25], [.74, .38], [-.3, .74], [.36, .7]]) dot(hx + a * hrx, hy + b * hry); if (sign === 'spots' && !blob) for (const [a, b] of [[-.45, -.1], [.3, .25], [-.1, .6], [.6, -.2]]) dot(bx + a * brx, by + b * bry);
      if (sign === 'zits') for (const [a, b] of [[-.2, -.56], [.34, -.44], [.62, .42]]) { dot(hx + a * hrx, hy + b * hry); B.dot(Math.round(hx + a * hrx), Math.round(hy + b * hry), WHITE); }
      if (sign === 'bumps') for (const s of [-1, 1]) for (const [a, b] of [[.72, .2], [.52, .5], [.84, .46]]) dot(hx + s * a * hrx, hy + b * hry, 2, C.pink[2]);
      if (sign === 'nose') { B.e(fx, my - 1.4, 2.6, 2, C.red, { sep: false, tone: 4 }); B.box(fx + 1, my + 1 + (Math.sin(o.wag) > 0 ? 1 : 0), 1, 2, C.blue[4]); }
      if (sign === 'therm') { B.l(fx + 2, my + 2, fx + 11, my - 2, .9, C.white); B.box(fx + 10, my - 4, 3, 3, C.red[3]); for (const s of [-1, 1]) B.e(fx + s * (r.gap + 4), my - 1, 2.6, 1.6, C.red, { on: B.part, tone: 4, sep: false }); }
      if (sign === 'wrap' && !blob) { B.ink('#f2f5fb', 2.8, q => q.ellipse(hx + .5, hy + .5, hrx * .8, hry * .93, 0, 0, 7)); B.e(hx - 3, top - 1, 3, 2.2, C.white); B.e(hx + 3, top - 1, 3, 2.2, C.white); }
      if (sign === 'swell' || (sign === 'wrap' && blob)) { B.e(fx + r.gap + 5, my - .5, 3.6, 3, C.red, { tone: 4, sep: false }); B.dot(Math.round(fx + r.gap + 4), Math.round(my - 2), WHITE); }
      if (sign === 'pack') { B.box(hx - 7, top, 14, 5, C.blue[3]); B.box(hx - 7, top, 14, 1, C.blue[5]); B.box(hx - 2, top - 2, 4, 2, WHITE); }
      if (sign === 'bags') for (const s of [-1, 1]) { const X = Math.round(fx + s * r.gap - 2), Y = Math.round(fy + r.eye[1] * .5 + 1); B.box(X, Y, 5, 1, '#5b3f78'); B.box(X + 1, Y + 1, 3, 1, '#8a6aa8'); }
      if (sign === 'green') for (const s of [-1, 1]) B.e(fx + s * (r.gap + 4), my - .5, 2.6, 1.7, C.leaf, { on: B.part, tone: 3, sep: false });
      if (sign === 'sweat') { B.box(hx + hrx * .8, hy - hry * .5, 2, 3, C.blue[4]); B.box(hx - hrx * .9, hy - hry * .1, 2, 3, C.blue[4]); }
      if (sign === 'nits') for (let i = 0; i < 4; i++) B.dot(Math.round(hx + Math.cos(o.wag * (1 + i * .3) + i * 2) * hrx * .9), Math.round(top + 2 + Math.sin(o.wag * 1.3 + i) * 5), INK);
      if (sign === 'graze' || sign === 'plaster') { const a = Math.round((blob ? hx : bx) + brx * .42), b = Math.round((blob ? hy : by) + bry * .5); if (sign === 'graze') { B.box(a, b, 4, 1, C.red[3]); B.box(a + 1, b + 2, 3, 1, C.red[3]); } else { B.box(a - 2, b, 8, 4, C.tan[4]); B.box(a + 1, b, 2, 4, C.cream[5]); } }
    }
    for (const id of worn) if (!['body', 'hands'].includes(slot(id))) hat(B, id, hx, top + 2, hrx, { hand: ['down', 'wave', 'up'].includes(o.arms) || !o.arms ? hands[1] : null, gy, wag: o.wag, my: fy + r.eye[1] * .5 + 1.5, by, bry, brx, bx: blob ? hx : bx, neck: blob ? hy + hry * .62 : hy + hry - 1, fx, fy, gap: r.gap, back: o.back, blob });
    if (o.suds) { const n = Math.ceil(o.suds / 9); for (let i = 0; i < n; i++) { const a = i * 2.4, q = .35 + (i * .618 % 1) * .62; B.e(cx + Math.cos(a) * hrx * q * 1.05, (hy + by) / 2 + Math.sin(a) * (by + bry - top) * .46 * q, 2.6 + (i % 3) * .7, 2.4 + (i % 3) * .7, C.white); } }
    B.outline(); return { cv: B, top, hx, hy, headR: hrx, mouthY: hy + 6 };
  }

  // Shirts and trousers are painted onto the body itself, so they always fit.
  function dress(B, raw, q) {
    if (!raw) return; const [id, dye] = raw.split(':'), K = C[dye || DATA.DYE[id]] || C.teal, on = { on: q.on }, { bx, by, brx, bry, blob } = q, f = q.back ? 0 : 1, T = blob ? by + bry * .52 : by - bry * .55, low = (k, R, t) => B.e(bx, by + bry * 1.05, brx * 1.12, bry * k, R, { ...on, n: 3, tone: t });
    if (id === 'nappy') { low(blob ? .52 : .85, K); B.e(bx, by + bry * (blob ? .56 : .3), brx * .8, 1, K, { ...on, tone: 2 }); if (f) { B.e(bx - brx * .45, by + bry * (blob ? .74 : .55), 1.6, 1.2, C.blue, on); B.e(bx + brx * .45, by + bry * (blob ? .74 : .55), 1.6, 1.2, C.blue, on); } return; }
    if (id === 'tutu') { low(blob ? .5 : 1.1, K, 3); const y = by + bry * (blob ? .72 : .45); for (let i = -4; i <= 4; i++) B.e(bx + i * brx * .29, y + Math.abs(i) * .3 + 1, brx * .24, 3.2, K, { tone: i & 1 ? 4 : 3 }); return; }
    if (id === 'dungarees') { low(blob ? .5 : 1.15, K); if (!blob) for (const s of [-1, 1]) B.l(bx + s * brx * .5, by - bry * .75, bx + s * brx * .42, by, 1, K); if (f) { B.e(bx, by + bry * (blob ? .72 : .35), 3.4, 2, K, { ...on, n: 5, tone: 2 }); for (const s of [-1, 1]) B.box(bx + s * brx * .42, by + bry * (blob ? .55 : -.02), 2, 2, C.yellow[4]); } return; }
    low(blob ? .5 : 1.75, K); const X = Math.round(bx);
    if (id === 'stripes') for (let y = T + 2; y < by + bry; y += 4) B.e(bx, y, brx * 1.1, .8, C.white, { ...on, tone: 4, n: 6 });
    if (id === 'hero' && f) { const y = by + bry * (blob ? .78 : .2), p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? 2 : 4.4; p.push([bx + Math.cos(a) * d, y + Math.sin(a) * d]); } B.p(p, C.yellow, { ...on, sep: false }); }
    if (id === 'jacket' && f) { const y0 = Math.round(T), y1 = Math.round(by + bry); for (let y = y0; y < y1; y++) { B.dot(X, y, C.grey[4]); if (y < y0 + 5) { B.dot(X - 5 + (y - y0), y, K[5]); B.dot(X + 5 - (y - y0), y, K[5]); } } B.box(X + 3, by + bry * .5, 3, 1, C.grey[4]); }
    if (id === 'waistcoat' && f) { B.p([[bx - 4, T - 1], [bx + 4, T - 1], [bx, by + bry * (blob ? .85 : .3)]], C.white, { ...on, sep: false, tone: 4 }); for (const y of [.45, .75]) if (!blob) B.box(X, by + bry * y, 2, 2, C.gold[4]); }
    if (id === 'cardigan' && f) { for (let y = Math.round(T); y < by + bry; y++) B.dot(X, y, K[1]); for (const y of blob ? [.75] : [0, .35, .7]) B.box(X + 1, by + bry * y, 2, 2, C.cream[4]); for (const s of [-1, 1]) B.box(X + s * 6 - 1, by + bry * .6, 4, 1, K[1]); }
  }
  function hat(B, raw, x, y, r, q) {
    const [id, dye] = raw.split(':'), K = C[dye || DATA.DYE[id]] || C.red, s = r / 15, L = [q.fx - q.gap, q.fy], Rr = [q.fx + q.gap, q.fy], specs = (R, a, b) => { if (q.back) return; for (const [u, v] of [L, Rr]) { B.fill('rgba(255,255,255,.22)', c => c.roundRect(u - a + .5, v - b + .5, a * 2, b * 2, 3.4)); B.ink(R[1], 1.1, c => c.roundRect(u - a + .5, v - b + .5, a * 2, b * 2, 3.4)); B.ink('rgba(255,255,255,.8)', .7, c => { c.moveTo(u - 2.6, v + 1); c.lineTo(u - .6, v - 2.2); }); } B.ink(R[1], 1.1, c => { c.moveTo(L[0] + a + .5, v0(L)); c.lineTo(Rr[0] - a + .5, v0(Rr)); }); }, v0 = p => p[1] + .2;
    if (q.blob && ['bonnet', 'propeller', 'cap', 'beanie', 'viking', 'band', 'chef', 'flatcap', 'straw', 'pirate'].includes(id)) y -= id === 'band' ? 1 : 4;
    if (id === 'bow') { const a = x + r * .6, b = y + 2; B.p([[a, b], [a - 7, b - 4], [a - 7, b + 4]], K); B.p([[a, b], [a + 7, b - 4], [a + 7, b + 4]], K); B.e(a, b, 2.2, 2.2, K); }
    if (id === 'flower') { const a = x - r * .55, b = y + 1; for (let i = 0; i < 5; i++) B.e(a + Math.cos(i * 1.257) * 3.4, b + Math.sin(i * 1.257) * 3.4, 2.3, 2.3, C.white); B.e(a, b, 2, 2, C.yellow); }
    if (id === 'cap') { B.e(x, y, 11 * s, 6.5, K, { cut: y + 4 }); B.e(x + 9 * s, y + 3, 8 * s, 2, K); B.e(x, y - 6, 1.6, 1.2, C.white); }
    if (id === 'propeller') { B.e(x, y, 11 * s, 6.5, K, { cut: y + 4 }); B.e(x, y, 4 * s, 6.5, C.yellow, { on: B.part, cut: y + 4 }); B.e(x, y + 3, 11.5 * s, 1.6, C.blue); B.box(x, y - 10, 1, 4, C.dark[2]); const w = 2 + Math.abs(Math.sin((q.wag || 1) * 2.3)) * 6; B.e(x - w / 2 - .5, y - 10, w / 2, 1.5, C.yellow); B.e(x + w / 2 + .5, y - 10, w / 2, 1.5, C.teal); }
    if (id === 'beanie') { B.e(x, y - 1, 11.5 * s, 7.5, K); B.e(x, y + 3, 13 * s, 2.6, C.white); B.e(x, y - 9, 3, 3, C.white); }
    if (id === 'bonnet') { B.e(x, y + 1, 12.5 * s, 7, K, { cut: y + 6 }); for (let i = -3; i <= 3; i++) B.e(x + i * 3.7 * s, y + 4 - (3 - Math.abs(i)) * .4, 2.3, 2, C.white); }
    if (id === 'straw') { B.e(x, y - 1, 9 * s, 7, C.yellow, { n: 3 }); B.e(x, y + 2, 17 * s, 2.8, C.yellow); B.box(x - 8.5 * s, y - 1, 17 * s, 2, C.red[3]); }
    if (id === 'beret') { B.e(x - 3, y - 1, 12 * s, 5, K, { rot: -.12 }); B.box(x - 4, y - 8, 2, 3, K[2]); }
    if (id === 'chef') { B.e(x - 6, y - 8, 5.5, 5, C.white); B.e(x + 6, y - 8, 5.5, 5, C.white); B.e(x, y - 11, 6, 5.5, C.white); B.e(x, y - 1, 9 * s, 4.5, C.white, { n: 6 }); }
    if (id === 'flatcap') { B.e(x, y - 1, 13 * s, 5, K, { n: 2.6 }); B.e(x + 5 * s, y + 2.4, 10 * s, 1.8, K); B.e(x, y - 5, 1.4, 1, K); }
    if (id === 'topper') { B.e(x, y - 8, 7.5, 9, K, { n: 7 }); B.box(x - 7, y - 2, 15, 2, C.red[3]); B.e(x, y + 1.5, 13 * s, 2, K); }
    if (id === 'pirate') { B.p([[x - 15 * s, y + 4], [x - 9, y - 8], [x, y - 10], [x + 9, y - 8], [x + 15 * s, y + 4], [x, y]], C.dark); B.e(x, y - 5, 2.6, 2.2, C.white, { sep: false }); B.dot(x - 1, y - 5, INK); B.dot(x + 1, y - 5, INK); B.l(x - 3, y - 1, x + 3, y - 3, .5, C.white); }
    if (id === 'viking') { for (const k of [-1, 1]) B.p([[x + k * 9 * s, y + 1], [x + k * 16 * s, y - 4], [x + k * 15 * s, y - 12], [x + k * 12 * s, y - 5], [x + k * 8 * s, y - 4]], C.cream); B.e(x, y - 1, 11 * s, 7.5, C.grey, { cut: y + 4 }); B.e(x, y + 2, 12 * s, 2, C.gold); }
    if (id === 'mohawk') for (let i = 0; i < 5; i++) { const a = x - 8 + i * 4; B.p([[a - 3, y + 3], [a, y - 10 + Math.abs(i - 2) * 2.4], [a + 3, y + 3]], K, { tone: i & 1 ? 4 : 3 }); }
    if (id === 'band') { B.e(x, y + 5, r * .98, 2, K, { n: 5 }); B.p([[x - r * .9, y + 5], [x - r * 1.35, y + 9], [x - r * 1.1, y + 3]], K); B.p([[x - r * .9, y + 5], [x - r * 1.15, y + 13], [x - r * .95, y + 6]], K); }
    if (id === 'party') { B.p([[x - 7, y + 3], [x, y - 15], [x + 7, y + 3]], K); B.e(x - 1, y - 2, 1.6, 1.6, C.yellow, { sep: false }); B.e(x + 2, y - 7, 1.3, 1.3, C.white, { sep: false }); B.e(x, y - 15, 2.6, 2.6, C.yellow); }
    if (id === 'santa') { B.p([[x - 11 * s, y + 2], [x - 2, y - 13], [x + 6, y - 11], [x + 14, y - 3], [x + 5, y - 5], [x + 11 * s, y + 2]], K); B.e(x, y + 2, 13 * s, 2.8, C.white); B.e(x + 14, y - 2, 3, 3, C.white); }
    if (id === 'wizard') { B.p([[x - 9, y + 2], [x - 2, y - 17], [x + 5, y - 20], [x + 3, y - 12], [x + 9, y + 2]], K); B.e(x, y + 2, 15 * s, 2.4, K); B.e(x - 2, y - 4, 1.6, 1.6, C.yellow, { sep: false }); B.dot(x + 3, y - 8, C.yellow[4]); B.dot(x + 4, y - 2, C.yellow[4]); }
    if (id === 'crown') { B.p([[x - 9, y + 3], [x - 10, y - 8], [x - 4, y - 2], [x, y - 10], [x + 4, y - 2], [x + 10, y - 8], [x + 9, y + 3]], C.gold); B.box(x - 1, y - 1, 3, 3, C.red[3]); B.box(x - 7, y, 2, 2, C.teal[4]); B.box(x + 5, y, 2, 2, C.teal[4]); }
    if (id === 'halo') { B.e(x, y - 9, 9, 2.8, C.gold); B.e(x, y - 9, 6, 1.1, C.gold, { on: B.part, tone: 1 }); }
    if (id === 'phones') { B.ink(C.dark[3], 2, q2 => q2.ellipse(x + .5, y + 12, r + 1, 14, 0, Math.PI * 1.03, Math.PI * 1.97)); for (const k of [-1, 1]) B.e(x + k * (r + 1), y + 12, 3.4, 5, K); }

    if (id === 'scarf') { B.e(q.bx, q.neck, q.blob ? r * .85 : 10 * s, 3, K); if (!q.back) B.e(q.bx + 5, q.neck + 5, 2.6, 5, K); for (const k of [-6, -1, 4]) B.box(q.bx + k, q.neck - 1, 2, 3, C.white[3]); }
    if (id === 'cape' && !q.back) { B.e(q.bx, q.neck, q.blob ? r * .7 : 8 * s, 1.6, K); B.e(q.bx, q.neck + 1, 2, 2, C.gold); }
    if (id === 'bowtie' && !q.back) { const a = q.bx, b = q.neck + 1; B.p([[a, b], [a - 6, b - 4], [a - 6, b + 4]], K); B.p([[a, b], [a + 6, b - 4], [a + 6, b + 4]], K); B.e(a, b, 1.8, 1.8, K); }
    if (id === 'collar') { B.e(q.bx, q.neck, q.blob ? r * .8 : 9 * s, 1.8, K); if (!q.back) { B.e(q.bx, q.neck + 3, 2.6, 2.6, C.gold); B.box(q.bx - 1, q.neck + 3, 2, 1, C.gold[0]); } }
    if (id === 'medal' && !q.back) { B.l(q.bx - 5, q.neck - 1, q.bx, q.neck + 6, .8, C.blue); B.l(q.bx + 5, q.neck - 1, q.bx, q.neck + 6, .8, C.blue); B.e(q.bx, q.neck + 8, 3.6, 3.6, C.gold); B.box(q.bx, q.neck + 6, 1, 4, C.gold[5]); }
    if (id === 'pearls' && !q.back) for (let i = -3; i <= 3; i++) B.e(q.bx + i * 2.9 * s, q.neck + 3 - i * i * .35, 1.5, 1.5, C.white);
    if (id === 'bib' && !q.back) { const a = q.blob ? 1.6 : 3; B.e(q.bx, q.neck + a + 1, q.blob ? 5 : 6 * s, q.blob ? 3 : 4.6, K); B.e(q.bx, q.neck + a + 1, 1.8, 1.2, C.red, { sep: false }); }
    if (id === 'tie' && !q.back) { B.p([[q.bx - 2, q.neck + 1], [q.bx + 3, q.neck + 1], [q.bx + 3.6, q.neck + 9], [q.bx + .5, q.neck + 13], [q.bx - 2.6, q.neck + 9]], K); B.e(q.bx + .5, q.neck, 2.4, 1.8, K); }

    if (id === 'shades' && !q.back) { for (const k of [-1, 1]) { B.e(q.fx + k * q.gap, q.fy, 5.5, 4, K, { n: 4, tone: 1 }); B.box(q.fx + k * q.gap - 3, q.fy - 2, 3, 1, C.white[4]); } B.box(q.fx - 2, q.fy - 2, 4, 2, K[1]); }
    if (id === 'hearts' && !q.back) { for (const [u, v] of [L, Rr]) { B.e(u - 2.2, v - 1.5, 2.8, 2.6, K); B.e(u + 2.4, v - 1.5, 2.8, 2.6, K, { sep: false }); B.p([[u - 5, v - .5], [u + 5.4, v - .5], [u, v + 5.4]], K, { sep: false }); B.box(u - 3, v - 2, 1, 1, C.white[5]); } B.box(q.fx - 2, q.fy - 2, 4, 1, K[2]); }
    if (id === 'glasses') specs(K, 5.4, 5, 3, 1); if (id === 'halfmoon' && !q.back) { for (const [u, v] of [L, Rr]) { B.fill('rgba(255,255,255,.25)', c => c.arc(u + .5, v + 2, 4.6, 0, Math.PI)); B.ink(C.gold[2], 1, c => { c.arc(u + .5, v + 2, 4.6, 0, Math.PI); c.closePath(); }); } B.ink(C.gold[2], 1, c => { c.moveTo(q.fx - q.gap + 5, q.fy + 2); c.lineTo(q.fx + q.gap - 4, q.fy + 2); }); }
    if (id === 'monocle' && !q.back) { const [u, v] = Rr; B.fill('rgba(255,255,255,.25)', c => c.arc(u + .5, v + .5, 5, 0, 7)); B.ink(C.gold[2], 1.2, c => c.arc(u + .5, v + .5, 5, 0, 7)); B.ink(C.gold[2], .6, c => { c.moveTo(u + 5.5, v + 2); c.quadraticCurveTo(u + 8, v + 8, u + 5, v + 13); }); }
    if (id === 'patch' && !q.back) { B.e(...Rr, 5, 4.4, C.dark, { n: 3, tone: 1 }); B.l(Rr[0] - 3, Rr[1] - 4, q.fx - r * .75, q.fy - 8, .5, C.dark); }
    if (id === 'nose' && !q.back) B.e(q.fx, q.my - 1.5, 3, 2.8, C.red);
    if (id === 'dummy' && !q.back) { B.e(q.fx, q.my + 1, 4.2, 2.8, K, { n: 3 }); B.e(q.fx, q.my + 1, 1.7, 1.7, C.yellow); }
    if (id === 'tache' && !q.back) for (const k of [-1, 1]) { B.e(q.fx + k * 3, q.my, 3.4, 1.7, K, { rot: k * .25 }); B.dot(Math.round(q.fx + k * 7), q.my - 1, K[2]); }

    const h = q.hand; if (!h || !['rattle', 'lolly', 'balloon', 'brolly', 'sword', 'board', 'bag', 'mug', 'cane'].includes(id)) return; const [X, Y] = h.map(Math.round), g = q.gy;
    if (id === 'cane') { B.l(X + 1, Y - 4, X + 2, g, 1, C.brown); B.l(X + 1, Y - 5, X - 3, Y - 6, 1.2, C.brown); B.box(X + 1, g - 1, 2, 2, C.dark[2]); }
    if (id === 'rattle') { B.l(X, Y + 1, X + 3, Y - 5, .9, C.white); B.e(X + 4, Y - 8, 3.6, 3.6, K); B.box(X + 2, Y - 8, 5, 1, C.red[3]); }
    if (id === 'lolly') { B.l(X, Y + 3, X + 3, Y - 8, .8, C.white); B.e(X + 4, Y - 12, 5.4, 5.4, K); const p = B.part; B.e(X + 4, Y - 12, 3.4, 3.4, C.white, { on: p, tone: 4 }); B.e(X + 4, Y - 12, 1.8, 1.8, K, { on: p, tone: 3 }); }
    if (id === 'balloon') { const w = Math.sin((q.wag || 0) * .5) * 2; for (let i = 0; i < 20; i++) B.dot(Math.round(X + 1 + (4 + w) * i / 20), Y - i, C.white[3]); B.e(X + 6 + w, Y - 27, 6, 7, K); B.box(X + 5 + w, Y - 20, 2, 1, K[2]); B.box(X + 3 + w, Y - 31, 2, 2, C.white[5]); }
    if (id === 'brolly') { const u = X + 3, v = Math.max(9, Y - 31); B.l(X, Y + 4, u, v, .8, C.brown); const p = [[u - 14, v + 1]]; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1 - i / 12); p.push([u + Math.cos(a) * 14, v - Math.sin(a) * 9 + 1]); } for (let i = 6; i > 0; i--) p.push([u - 14 + i * 4.6 - 2.3, v - 1], [u - 14 + (i - 1) * 4.6, v + 1.5]); B.p(p, K); B.box(u, v - 10, 1, 2, C.brown[2]); }
    if (id === 'sword') { B.l(X + 1, Y - 3, X + 7, Y - 17, 1.4, C.grey); B.l(X - 2, Y - 4, X + 5, Y - 2, 1, C.gold); B.l(X, Y, X + 1, Y - 2, 1, C.brown); }
    if (id === 'board') { B.e(X + 3, Y - 1, 2.4, 11, K, { n: 3 }); for (const k of [-7, 6]) B.e(X + 6, Y + k, 1.6, 1.8, C.yellow); }
    if (id === 'bag') { B.e(X + 1, Y + 7, 7, 4.6, C.brown, { n: 6 }); B.box(X - 1, Y + 1, 5, 1, C.brown[1]); B.box(X, Y + 6, 3, 2, C.gold[4]); }
    if (id === 'mug') { B.e(X + 6, Y - 1, 2.4, 2.4, K); B.e(X + 2, Y - 1, 3.6, 4, K, { n: 6 }); B.box(X, Y - 4, 5, 1, C.brown[2]); }
  }
  function egg(g, t, crack = 0) {
    const c = palette(g), B = buf.clear(), w = Math.sin(t) * 1.5; const id = B.e(40 + w * .5, 60, 15, 18, C.cream, { rot: w * .05 });
    for (const [a, b, q] of [[-8, -6, 4], [6, -11, 3], [9, 2, 4.5], [-4, 8, 5], [-13, 6, 3], [1, -2, 2.4]]) B.e(40 + a + w * .5, 60 + b, q, q, c.main, { on: id });
    for (let i = 0; i < crack * 14; i++) B.box(33 + i + w * .5, 54 + [0, 1, 2, 3, 2, 1, 0, 1, 2, 1, 0, -1, 0, 1][i], 1, 2, INK);
    B.outline(); return B;
  }

  // ---------------------------------------------------------------- icons, 16 by 16
  const heart = (B, R) => { B.e(5, 6, 3.4, 3.4, R); const i = B.part; B.part--; B.e(10, 6, 3.4, 3.4, R, { sep: false }); B.p([[1.6, 7], [13.6, 7], [7.6, 14]], R, { sep: false }); B.box(4, 4, 2, 2, R[5]); };
  const ICONS = {
    'k-board': B => { B.e(4.5, 12, 2, 2, C.dark); B.e(11.5, 12, 2, 2, C.dark); B.l(1, 7, 4, 9, 1, C.orange); B.l(4, 9, 12, 9, 1.1, C.orange); B.l(12, 9, 15, 7, 1, C.orange); },
    'k-snail': B => { B.e(8, 13, 7, 1.8, C.tan); B.l(13, 12, 15, 5, 1.1, C.tan); B.e(7, 8, 5, 5, C.orange); B.e(7.5, 8, 2, 2, C.yellow, { sep: false }); }, 'k-loaf': B => { B.e(8, 9, 7, 5, C.tan, { n: 2.6 }); for (const a of [4, 8, 12]) B.l(a, 6, a - 1, 9, .6, C.cream); },
    'k-plaster': B => { B.l(3, 12, 12, 3, 3, C.tan); B.l(6, 9, 9, 6, 2.6, C.cream, { sep: false }); }, 'k-cloth': B => { B.p([[1, 5], [13, 3], [14, 10], [2, 13]], C.blue); B.l(2, 8, 13, 6, .8, C.white); }, 'k-teeth': B => { B.l(4, 11, 13, 2, 1.3, C.teal); B.box(1, 8, 5, 3, C.white[4]); B.box(1, 11, 5, 3, C.teal[3]); },
    // firsts
    'k-bike': B => { B.e(3.6, 11, 3.2, 3.2, C.grey); B.e(12, 11, 3.2, 3.2, C.grey); B.e(3.6, 11, 1.4, 1.4, C.white, { sep: false }); B.e(12, 11, 1.4, 1.4, C.white, { sep: false }); B.l(3.6, 11, 6, 6, .8, C.red); B.l(6, 6, 11, 6, .8, C.red); B.l(6, 6, 8, 11, .8, C.red); B.l(8, 11, 11, 6, .8, C.red); B.l(12, 11, 10.6, 3, .8, C.red); B.box(4, 4, 4, 2, C.brown[1]); B.box(8, 2, 4, 1, C.brown[1]); },
    'k-letter': B => { B.box(1, 3, 14, 10, C.cream[3]); B.l(1, 3, 7.5, 9, .7, C.tan); B.l(14, 3, 7.5, 9, .7, C.tan); B.e(7.5, 9, 2, 2, C.red); },
    'k-toast': B => { B.e(5, 4.6, 3.6, 3, C.brown); B.e(10, 4.6, 3.6, 3, C.brown, { sep: false }); B.box(2, 5, 11, 9, C.brown[2]); B.box(4, 6, 7, 6, C.tan[3]); B.box(6, 7, 4, 3, C.yellow[3]); },
    // callings
    'c-paint': B => { B.e(7, 8.5, 6.6, 5.6, C.tan); B.e(9.6, 11, 1.4, 1.2, C.dark); for (const [x, y, c] of [[3.4, 7.6, C.red], [6, 5.2, C.yellow], [9.6, 5.2, C.leaf], [4.4, 10.8, C.blue]]) B.e(x, y, 1.3, 1.3, c, { sep: false, tone: 4 }); B.l(10, 9, 15, 1, .9, C.brown); B.box(13, 0, 3, 3, C.red[3]); },
    'c-music': B => { B.box(5, 2, 2, 10, C.purple[2]); B.box(12, 1, 2, 9, C.purple[2]); B.box(5, 1, 9, 3, C.purple[3]); B.e(4.4, 12.4, 2.8, 2.2, C.purple); B.e(11.4, 10.6, 2.8, 2.2, C.purple); },
    'c-cook': B => { B.e(4, 5.4, 3.2, 3.2, C.white); B.e(11, 5.4, 3.2, 3.2, C.white); B.e(7.5, 4, 3.8, 3.4, C.white, { sep: false }); B.box(3, 8, 9, 6, C.white[3]); B.box(3, 12, 9, 2, C.red[3]); },
    'c-build': B => { B.e(7.5, 7.5, 5, 5, C.grey); for (const [x, y] of [[6, 0], [6, 12], [0, 6], [12, 6]]) B.box(x, y, 3, 3, C.grey[2]); for (const [x, y] of [[2, 2], [11, 2], [2, 11], [11, 11]]) B.box(x, y, 2, 2, C.grey[2]); B.e(7.5, 7.5, 2, 2, C.gold); },
    'c-dance': B => { B.p([[2, 3], [7, 3], [8, 9], [14, 11], [14, 14], [2, 13]], C.pink); B.box(2, 13, 12, 2, C.red[2]); B.l(3, 2, 7, 5, .6, C.white); B.l(7, 2, 3, 5, .6, C.white); },
    // dishes
    pudding: B => { B.e(7.5, 7, 5.4, 3, C.cream); B.e(7.5, 11, 6.2, 3.4, C.teal); B.box(1, 8, 14, 2, C.teal[4]); B.box(7, 4, 2, 2, C.brown[2]); }, pie: B => { B.e(7.5, 11, 6.6, 3, C.tan, { n: 3.4 }); B.e(7.5, 7.4, 6, 3.6, C.gold); for (const x of [4, 7, 10]) B.l(x, 5, x + 1, 9, .6, C.brown); }, smoothie: B => { B.p([[3, 5], [12, 5], [10, 15], [5, 15]], C.pink); B.box(3, 4, 10, 2, C.white[4]); B.l(9, 5, 12, 0, .8, C.red); }, salad: B => { B.e(4.5, 6, 2.6, 2.6, C.red); B.e(8.5, 4.6, 2.6, 2.6, C.yellow); B.e(11.5, 7, 2.4, 2.4, C.leaf); B.e(7.5, 11, 6.4, 3.6, C.blue); B.box(1, 8, 14, 2, C.blue[4]); },
    curry: B => { B.e(7.5, 11.5, 7, 3, C.white, { n: 3 }); B.e(5, 8, 3.8, 3.2, C.cream); B.e(10, 8.6, 4, 2.8, C.orange); B.box(9, 7, 2, 1, C.red[3]); B.box(11, 9, 2, 1, C.leaf[3]); }, tart: B => { B.e(7.5, 10.5, 6.6, 3.4, C.tan, { n: 3.4 }); for (const [x, y] of [[4, 7], [8, 6], [11, 7.4], [6.4, 9], [9.6, 9.4]]) B.e(x, y, 2, 2, C.red); }, popcorn: B => { for (const [x, y] of [[4, 4], [8, 3], [11, 5], [6, 6], [10, 7]]) B.e(x, y, 2.6, 2.4, C.cream); B.p([[2, 7], [13, 7], [11, 15], [4, 15]], C.red); for (const x of [5, 9]) B.box(x, 8, 2, 7, WHITE); }, chowder: B => { B.e(7.5, 7.4, 6, 2.6, C.yellow); B.e(7.5, 11, 6.4, 3.6, C.brown); B.box(1, 8, 14, 1, C.brown[4]); for (const x of [5, 8, 10]) B.box(x, 6, 1, 1, C.orange[2]); },
    tomato: B => { B.e(7.5, 9, 6, 5.4, C.red); B.p([[7, 5], [3, 3], [7, 3], [8, 0], [9, 3], [13, 3], [9, 5]], C.leaf); }, potato: B => { B.e(7.5, 9, 6.6, 5, C.brown, { rot: -.2 }); B.e(7.5, 7.4, 4.4, 2.2, C.yellow); B.box(6, 6, 3, 2, WHITE); B.box(10, 11, 1, 1, C.brown[1]); B.box(4, 11, 1, 1, C.brown[1]); },
    lemon: B => { B.e(7.5, 8.6, 5.6, 4.6, C.yellow, { rot: -.4 }); B.box(1, 11, 2, 2, C.yellow[3]); B.box(12, 4, 2, 2, C.yellow[3]); B.e(12, 2.6, 2.4, 1.2, C.leaf, { rot: -.4 }); }, melon: B => { B.p([[0, 5], [15, 5], [12, 11], [7.5, 14], [3, 11]], C.green); B.p([[2, 5], [13, 5], [11, 9.6], [7.5, 12], [4, 9.6]], C.red); for (const [x, y] of [[5, 7], [8, 8], [10, 6], [7, 10]]) B.box(x, y, 1, 1, '#2a1a38'); },
    stew: B => { B.e(7.5, 10.4, 7, 4.4, C.dark, { n: 3 }); B.e(7.5, 7.4, 6, 2, C.orange); B.e(5, 7, 1.6, 1.2, C.red); B.e(9.6, 7.2, 1.8, 1.2, C.yellow); B.box(7, 6, 2, 1, C.leaf[3]); B.box(5, 1, 1, 3, WHITE); B.box(9, 0, 1, 3, WHITE); }, soup: B => { B.e(7.5, 10.4, 7, 4.4, C.blue, { n: 3 }); B.e(7.5, 7.4, 6, 2, C.cream); B.box(5, 7, 2, 1, C.leaf[3]); B.box(9, 7, 2, 1, C.leaf[3]); B.box(7, 1, 1, 3, WHITE); },
    chips: B => { for (const [x, h] of [[2, 6], [5, 3], [8, 5], [11, 2]]) B.box(x, h, 2, 8, C.yellow[3]); B.e(6, 5, 5, 2.4, C.orange, { rot: -.4 }); B.p([[1, 8], [14, 8], [11, 15], [4, 15]], C.white); B.box(4, 10, 7, 1, C.blue[3]); B.box(5, 12, 5, 1, C.blue[3]); }, pasta: B => { B.e(7.5, 11, 7, 3.6, C.white, { n: 3 }); B.e(7.5, 7.6, 5.4, 3.4, C.yellow); B.e(7.5, 5.8, 3.4, 2.2, C.red); B.box(7, 3, 2, 1, C.leaf[3]); B.box(3, 8, 3, 1, C.yellow[4]); B.box(9, 9, 3, 1, C.yellow[4]); },
    ppizza: B => { B.e(7.5, 8, 7, 6.6, C.orange); B.e(7.5, 8, 5.6, 5.2, C.yellow); for (const [x, y] of [[5, 6], [9.4, 5.4], [10.4, 9.4], [6, 10.6]]) B.e(x, y, 1.6, 1.5, C.red); B.box(7, 8, 1, 1, C.leaf[2]); B.box(8, 11, 1, 1, C.leaf[2]); B.box(3, 8, 1, 1, C.leaf[2]); }, sorbet: B => { B.p([[3, 8], [12, 8], [9, 13], [6, 13]], C.blue); B.box(5, 14, 5, 1, C.blue[2]); B.e(5.4, 5.6, 3.4, 3, C.yellow); B.e(9.8, 5.6, 3.4, 3, C.cream); B.e(7.6, 3, 2.8, 2.4, C.yellow); },
    lcake: B => { B.p([[1, 6], [14, 4], [14, 14], [1, 14]], C.yellow); B.box(1, 5, 14, 3, WHITE); for (const x of [2, 6, 10, 13]) B.box(x, 8, 1, 2, WHITE); B.e(8, 3.2, 2.8, 1.8, C.yellow); }, punch: B => { B.e(7.5, 10, 7, 4.6, C.green, { n: 3 }); B.e(7.5, 6.8, 6, 2, C.pink); B.e(5, 6.4, 1.4, 1.2, C.red); B.l(10, 7, 13, 0, .7, C.white); }, starade: B => { B.p([[3, 3], [12, 3], [11, 15], [4, 15]], C.yellow); B.box(4, 3, 8, 2, WHITE); B.p([[7.5, 6], [9, 9], [11, 9], [9.4, 11], [10, 13], [7.5, 12], [5, 13], [5.6, 11], [4, 9], [6, 9]], C.gold); B.l(10, 4, 13, 0, .7, C.red); },
    ccake: B => { B.p([[1, 6], [14, 4], [14, 14], [1, 14]], C.tan); B.box(1, 5, 14, 3, WHITE); B.box(2, 10, 13, 1, WHITE); B.e(8, 3.4, 2, 1.6, C.orange); B.box(8, 1, 1, 1, C.leaf[3]); }, ppie: B => { B.p([[1, 5], [14, 5], [8, 15]], C.orange); B.e(7.5, 4.4, 7, 2, C.tan, { n: 4 }); B.e(8, 8, 2, 1.6, C.white); }, sundae: B => { B.p([[3, 9], [12, 9], [9, 15], [6, 15]], C.blue); B.e(5, 7, 3.2, 3, C.pink); B.e(10, 7, 3.2, 3, C.cream); B.e(7.5, 4, 3, 2.8, C.white); B.e(8, 1.4, 1.4, 1.4, C.red); }, sramen: B => { B.e(7.5, 7, 6, 2.6, C.tan); B.e(5, 6, 2.4, 1.6, C.pink); B.box(9, 5, 3, 2, C.leaf[2]); B.e(7.5, 11, 6.4, 3.6, C.blue); B.box(1, 8, 14, 1, WHITE); B.l(10, 6, 15, 0, .5, C.brown); },
    stardust: B => { B.e(7.5, 7, 6, 2.8, C.purple); B.e(7.5, 11, 6.4, 3.6, C.dark); B.box(1, 8, 14, 1, C.gold[4]); for (const [x, y] of [[4, 6], [8, 7], [11, 6], [7, 2], [12, 2]]) B.box(x, y, 1, 1, C.yellow[4]); }, mush: B => { B.e(7.5, 8, 6, 3, C.leaf); B.e(5, 6, 2, 2, C.leaf); B.e(7.5, 11.4, 6.4, 3.2, C.grey); B.box(1, 9, 14, 1, C.grey[4]); },
    // keepsakes
    'k-whistle': B => { B.l(2, 12, 13, 3, 1.8, C.grey); for (const [x, y] of [[5, 9], [8, 7], [10, 5]]) B.box(x, y, 1, 1, INK); }, 'k-dice': B => { B.e(7.5, 7.5, 6, 6, C.white, { n: 7 }); for (const [x, y] of [[4, 4], [10, 4], [7, 7], [4, 10], [10, 10]]) B.box(x, y, 2, 2, C.red[2]); }, 'k-snail': B => { B.e(7.5, 8.5, 6.4, 5.6, C.brown); B.e(8.5, 8, 4, 3.8, C.tan); B.e(9, 8, 1.8, 1.8, C.brown); B.box(1, 13, 12, 1, C.tan[2]); }, 'k-cork': B => { B.e(7.5, 4.4, 5.4, 3.4, C.tan, { n: 4 }); B.e(7.5, 10.5, 3.8, 4.4, C.tan, { n: 6 }); for (const [x, y] of [[5, 8], [9, 10], [6, 12]]) B.box(x, y, 1, 1, C.tan[1]); },
    'k-candle': B => { B.box(6, 6, 4, 9, C.pink[3]); B.box(6, 8, 4, 1, WHITE); B.box(6, 11, 4, 1, WHITE); B.e(8, 2.8, 1.8, 2.6, C.yellow); }, 'k-magnet': B => { B.e(7.5, 6, 6.4, 5, C.red); B.e(7.5, 7.4, 2.6, 3, C.cream); B.box(1, 6, 4, 6, C.red[2]); B.box(10, 6, 4, 6, C.red[2]); B.box(5, 8, 5, 3, WHITE); B.box(1, 11, 4, 3, C.grey[4]); B.box(10, 11, 4, 3, C.grey[4]); }, 'k-star': B => B.p([[7.5, 0], [9.8, 5], [15, 5.6], [11, 9.4], [12.4, 15], [7.5, 12], [2.6, 15], [4, 9.4], [0, 5.6], [5.2, 5]], C.pink), 'k-spring': B => { for (let i = 0; i < 5; i++) B.l(3, 13 - i * 2.6, 12, 11.6 - i * 2.6, .8, C.grey); },
    'k-spoon': B => { B.l(6, 9, 13, 1.6, 1.1, C.brown); B.e(4.4, 11, 3.4, 3.8, C.brown, { rot: .6 }); B.e(4.4, 11, 1.8, 2.2, C.tan, { rot: .6 }); }, 'k-thimble': B => { B.p([[4, 3], [11, 3], [13, 13], [2, 13]], C.grey); B.e(7.5, 3.4, 3.6, 2, C.grey); B.box(2, 12, 12, 2, C.gold[3]); for (const [x, y] of [[5, 6], [8, 5], [10, 7], [6, 9], [9, 10]]) B.box(x, y, 1, 1, C.grey[1]); }, 'k-worm': B => { B.box(1, 2, 14, 12, C.cream[4]); B.l(4, 10, 7, 6, 1.4, C.pink); B.l(7, 6, 11, 9, 1.4, C.pink); B.box(11, 7, 1, 1, INK); B.box(3, 12, 9, 1, C.leaf[3]); },
    'k-cup': B => { B.e(11.4, 8, 3, 3, C.teal); B.p([[2, 4], [12, 4], [10, 13], [4, 13]], C.teal); B.box(3, 5, 8, 1, C.brown[2]); B.box(5, 8, 3, 2, C.gold[4]); }, 'k-cog': B => { for (const [x, y] of [[7.5, 2], [7.5, 13], [2, 7.5], [13, 7.5], [3.6, 3.6], [11.4, 3.6], [3.6, 11.4], [11.4, 11.4]]) B.e(x, y, 1.8, 1.8, C.gold); B.e(7.5, 7.5, 5, 5, C.gold); B.e(7.5, 7.5, 1.9, 1.9, C.dark); }, 'k-stamp': B => { B.box(1, 1, 14, 14, WHITE); B.box(3, 3, 10, 10, C.blue[4]); B.e(8, 7, 3.4, 2.4, C.white); B.box(6, 4, 1, 2, INK); B.box(9, 4, 1, 2, INK); B.box(3, 11, 10, 2, C.leaf[3]); }, 'k-lens': B => { B.l(10, 10, 14, 14, 1.2, C.brown); B.e(6.5, 6.5, 5.8, 5.8, C.gold); B.e(6.5, 6.5, 4, 4, C.blue); B.box(6, 4, 1, 5, WHITE); B.box(4, 6, 5, 1, WHITE); },
    'k-button': B => { B.e(7.5, 7.5, 6, 6, C.red); for (const [x, y] of [[5, 5], [9, 5], [5, 9], [9, 9]]) B.box(x, y, 2, 2, C.red[0]); }, 'k-shell': B => { B.p([[8, 14], [1, 6], [4, 2], [8, 1], [12, 2], [15, 6]], C.pink); for (const x of [4, 7, 10]) B.box(x, 4, 1, 6, C.pink[1]); }, 'k-plume': B => { B.e(8, 7, 3.6, 6.4, C.blue, { rot: .6 }); B.l(3, 14, 10, 4, .6, C.white); }, 'k-marble': B => { B.e(7.5, 7.5, 6, 6, C.teal); B.e(7.5, 7.5, 2, 5.4, C.yellow, { on: B.part, rot: .7 }); B.box(4, 4, 2, 2, WHITE); },
    town: B => { B.box(2, 7, 7, 8, C.cream[4]); B.p([[0, 8], [5, 2], [11, 8]], C.red); B.box(9, 9, 6, 6, C.teal[4]); B.p([[8, 10], [12, 5], [16, 10]], C.purple); B.box(4, 11, 3, 4, C.brown[2]); B.box(11, 11, 2, 2, C.yellow[4]); },
    'k-key': B => { B.e(5, 5, 4, 4, C.gold); B.box(4, 4, 2, 2, C.gold[0]); B.l(7, 7, 13, 13, 1, C.gold); B.l(11, 11, 13, 9, .8, C.gold); }, 'k-acorn': B => { B.e(7.5, 10, 4.4, 5, C.tan); B.e(7.5, 5.4, 5.6, 2.8, C.brown); B.l(7.5, 3, 8, 1, .8, C.brown); }, 'k-bolt': B => { B.e(7.5, 4, 5.6, 3, C.grey, { n: 4 }); B.e(7.5, 10.5, 2.2, 4.4, C.grey, { n: 5 }); for (const y of [8, 10, 12]) B.box(5, y, 5, 1, C.grey[1]); }, 'k-clover': B => { B.l(8, 9, 10, 15, .8, C.leaf); for (const [x, y] of [[4.5, 4.5], [10.5, 4.5], [4.5, 9.5], [10.5, 9.5]]) B.e(x, y, 3, 3, C.leaf); },
    'k-bell': B => { B.e(7.5, 13, 1.8, 1.8, C.brown); B.e(7.5, 7, 4.6, 5.4, C.gold, { n: 2.6 }); B.e(7.5, 11.4, 6, 1.4, C.gold); }, 'k-boat': B => { B.p([[7, 1], [7, 9], [2, 9]], C.white); B.p([[8, 2], [13, 9], [8, 9]], C.white); B.p([[1, 9], [15, 9], [12, 14], [4, 14]], C.white); }, 'k-tooth': B => { B.e(7.5, 6, 5, 4.6, C.white, { n: 3 }); B.l(5, 9, 5, 13, 1.6, C.white); B.l(10, 9, 10, 13, 1.6, C.white); }, 'k-domino': B => { B.e(7.5, 7.5, 4.6, 6.6, C.cream, { n: 7 }); B.box(4, 7, 8, 1, INK); for (const [x, y] of [[5, 3], [9, 5], [5, 10], [9, 10], [7, 12]]) B.box(x, y, 1, 1, INK); },
    'k-pebble': B => heart(B, C.grey), 'k-ticket': B => { B.p([[2, 4], [13, 4], [11, 7], [13, 9], [11, 12], [2, 12]], C.orange); B.box(4, 7, 5, 1, C.orange[1]); B.box(4, 9, 4, 1, C.orange[1]); }, 'k-moonrock': B => { B.e(7.5, 8, 6, 5.4, C.cream, { n: 2.8 }); for (const [x, y] of [[5, 6], [10, 8], [6, 11]]) B.e(x, y, 1.4, 1.2, C.cream, { on: 1, tone: 1 }); }, 'k-fossil': B => { B.e(7.5, 7.5, 6.4, 6, C.tan); B.e(8, 8, 4, 3.8, C.brown); B.e(8, 8, 2, 1.8, C.tan); },
    // needs
    food: B => { B.l(4, 12, 9, 6, 1.5, C.cream); B.e(3.5, 11.5, 1.8, 1.8, C.cream); B.e(5, 13, 1.8, 1.8, C.cream); B.e(10, 6, 4.4, 4, C.brown, { rot: -.7 }); }, energy: B => B.p([[9, 1], [3, 9], [7, 9], [5, 15], [13, 6], [9, 6], [11, 1]], C.yellow),
    clean: B => { B.e(7, 9, 5, 5, C.blue); B.box(5, 6, 2, 2, WHITE); B.e(13, 4, 1.8, 1.8, C.blue); }, fun: B => { B.e(7.5, 7.5, 6, 6, C.red); B.e(7.5, 7.5, 6, 2, C.cream, { on: B.part, rot: .5 }); }, love: B => heart(B, C.red), health: B => { B.e(7.5, 7.5, 6, 6, C.white, { n: 5 }); B.box(6, 3, 3, 9, C.red[3]); B.box(3, 6, 9, 3, C.red[3]); },
    coin: B => { B.e(7.5, 7.5, 5.8, 6, C.gold); B.box(7, 4, 2, 7, C.gold[1]); B.box(6, 4, 1, 7, C.gold[5]); },
    // rooms
    living: B => { B.e(7.5, 7, 6, 4, C.red, { n: 4 }); B.e(2.5, 9, 2, 3.4, C.red); B.e(12.5, 9, 2, 3.4, C.red); B.e(7.5, 10.4, 4.4, 2, C.red); }, kitchen: B => { B.e(7.5, 9, 5.5, 4.5, C.grey, { n: 4 }); B.e(7.5, 5, 6, 1.4, C.grey); B.e(7.5, 3, 1.4, 1.2, C.red); }, bath: B => { B.e(5, 5, 2.8, 2.8, C.white); B.e(9.5, 4.6, 2.2, 2.2, C.white); B.e(7.5, 10, 6.4, 3.8, C.blue, { n: 3 }); B.e(7.5, 7.4, 7, 1.2, C.white); },
    bedroom: B => { B.e(7.5, 7.5, 6.4, 6.4, C.yellow); B.q.globalCompositeOperation = 'destination-out'; B.fill('#000', q => q.arc(11.2, 5.4, 5.4, 0, 7)); B.q.globalCompositeOperation = 'source-over'; }, garden: B => { B.l(7.5, 14, 7.5, 7, 1, C.green); B.e(4, 10, 3, 1.6, C.leaf, { rot: .5 }); B.e(11, 10, 3, 1.6, C.leaf, { rot: -.5 }); for (let i = 0; i < 5; i++) B.e(7.5 + Math.cos(i * 1.257 - 1.57) * 3, 4.5 + Math.sin(i * 1.257 - 1.57) * 3, 2, 2, C.pink); B.e(7.5, 4.5, 1.6, 1.6, C.yellow); },
    // actions
    games: B => { B.e(7.5, 8, 6.6, 4.4, C.purple, { n: 3.4 }); B.box(3, 7, 4, 1, WHITE); B.box(4, 6, 2, 3, WHITE); B.box(10, 6, 2, 2, C.yellow[3]); B.box(12, 8, 1, 2, C.red[4]); }, train: B => { B.l(7.5, 9, 7.5, 9, 3, C.gold); B.e(7.5, 6, 5, 5, C.gold); B.p([[7.5, 2.5], [9, 5], [12, 5.4], [9.7, 7.3], [10.4, 10], [7.5, 8.6], [4.6, 10], [5.3, 7.3], [3, 5.4], [6, 5]], C.white, { sep: false, tone: 4 }); B.p([[4, 10], [3, 15], [7, 12.5]], C.red); B.p([[11, 10], [12, 15], [8, 12.5]], C.red); },
    chat: B => { B.e(7.5, 6.6, 6.5, 5, C.white, { n: 3 }); B.p([[4, 10], [4, 15], [9, 11]], C.white, { sep: false }); for (const x of [4, 7, 10]) B.box(x, 6, 2, 2, C.purple[2]); }, toy: B => { B.e(7.5, 7.5, 6, 6, C.teal); B.e(7.5, 7.5, 2.4, 6, C.yellow, { on: B.part }); }, trip: B => { B.e(7.5, 9, 5, 5.4, C.green, { n: 3 }); B.e(7.5, 11, 3.4, 2.4, C.leaf, { n: 3 }); B.e(7.5, 4, 2.6, 2, C.green); B.box(6, 6, 3, 1, C.gold[3]); },
    sponge: B => { B.e(7.5, 8, 6.4, 4.4, C.yellow, { n: 4 }); for (const [x, y] of [[4, 7], [8, 9], [11, 6], [6, 10]]) B.box(x, y, 2, 1, C.yellow[1]); }, shower: B => { B.e(7.5, 4, 5.4, 2.6, C.grey); for (const [x, y] of [[4, 8], [7, 9], [10, 8], [5, 12], [9, 12], [12, 11]]) B.box(x, y, 1, 3, C.blue[3]); }, brush: B => { B.l(3, 13, 8, 8, 1.4, C.brown); B.e(10, 6, 4.6, 2.8, C.brown, { rot: -.8 }); for (const i of [0, 1, 2, 3]) B.l(9 + i, 3 + i, 11 + i, 1 + i, .5, C.cream); }, toilet: B => { B.e(7.5, 4, 5, 3.4, C.white, { n: 4 }); B.e(7.5, 9, 6, 2.6, C.white); B.e(7.5, 12.6, 3.4, 2.2, C.white, { n: 4 }); B.e(7.5, 9, 3.6, 1.2, C.blue, { sep: false }); },
    medicine: B => { B.e(5.5, 9.5, 4, 3, C.red, { rot: -.8, n: 3 }); B.e(9.5, 5.5, 4, 3, C.white, { rot: -.8, n: 3 }); }, lamp: B => { B.e(7.5, 6, 5, 5, C.yellow); B.e(7.5, 12, 2.6, 2.4, C.grey, { n: 4 }); B.box(5, 4, 2, 2, WHITE); }, sleep: B => { for (const [x, y, q] of [[2, 7, 6], [9, 1, 5]]) { B.box(x, y, q, 2, C.blue[4]); B.box(x, y + q, q, 2, C.blue[4]); for (let i = 0; i < q - 1; i++) B.box(x + q - 2 - i, y + 1 + i, 2, 1, C.blue[4]); } }, wear: B => { B.p([[1, 5], [5, 2], [10, 2], [14, 5], [12, 8], [11, 7.4], [11, 14], [4, 14], [4, 7.4], [3, 8]], C.teal); B.e(7.5, 2, 2, 1.4, C.teal, { tone: 1, sep: false }); }, music: B => { B.e(4.5, 12, 2.6, 2, C.purple); B.e(11.5, 10.5, 2.6, 2, C.purple); B.box(6, 3, 2, 9, C.purple[2]); B.box(12, 2, 2, 9, C.purple[2]); B.box(6, 2, 8, 2, C.purple[3]); },
    water: B => { B.e(7, 10, 4.4, 4, C.blue, { n: 3.6 }); B.l(11, 11, 14.5, 6, 1, C.blue); B.l(3, 8, 5, 4, .9, C.blue); B.l(5, 4, 9, 5, .9, C.blue); }, seeds: B => { B.e(7.5, 8.5, 5, 6, C.tan, { n: 4 }); B.e(7.5, 9, 2.4, 2.8, C.leaf, { sep: false }); B.box(3, 3, 10, 2, C.tan[2]); }, menu: B => { for (const y of [3, 7, 11]) B.box(2, y, 12, 2, WHITE); },
    camera: B => { B.box(1, 5, 14, 9, C.dark[3]); B.box(4, 3, 5, 2, C.dark[3]); B.e(7.5, 9.5, 3.8, 3.8, C.white); B.e(7.5, 9.5, 2.4, 2.4, C.blue); B.box(12, 6, 2, 1, C.yellow[3]); }, shop: B => { B.e(7.5, 10, 5.6, 4.6, C.cream, { n: 5 }); for (let i = 0; i < 4; i++) B.box(1 + i * 3.5, 2, 4, 5, i % 2 ? WHITE : C.red[3]); B.box(6, 9, 4, 6, C.brown[2]); }, stats: B => { B.e(7.5, 7.5, 5.6, 6.6, C.cream, { n: 5 }); B.box(4, 4, 7, 1, C.brown[2]); B.box(4, 7, 5, 1, C.brown[2]); B.box(4, 10, 6, 1, C.brown[2]); B.box(5, 1, 5, 2, C.grey[2]); }, diary: B => { B.e(8, 7.5, 5.4, 6.4, C.purple, { n: 6 }); B.box(3, 2, 2, 12, C.purple[1]); B.box(7, 5, 5, 2, C.cream[3]); }, dex: B => { B.e(7.5, 7.5, 6, 6.4, C.red, { n: 6 }); B.e(7.5, 6, 3, 3, C.blue); B.box(5, 11, 5, 1, WHITE); }, family: B => { B.e(4.8, 9, 4, 5, C.cream); B.e(10.6, 10, 3.6, 4.4, C.pink); }, trophy: B => { B.e(7.5, 5, 4.4, 4.6, C.gold); B.e(2.6, 5, 1.4, 2, C.gold); B.e(12.4, 5, 1.4, 2, C.gold); B.l(7.5, 9, 7.5, 12, 1.2, C.gold); B.e(7.5, 13, 4, 1.4, C.brown, { n: 4 }); }, gear: B => { for (let i = 0; i < 8; i++) B.e(7.5 + Math.cos(i * .785) * 5.4, 7.5 + Math.sin(i * .785) * 5.4, 1.6, 1.6, C.grey); B.e(7.5, 7.5, 5, 5, C.grey); B.e(7.5, 7.5, 2, 2, C.dark); }, gift: B => { B.e(7.5, 9, 5.6, 5, C.pink, { n: 6 }); B.box(6, 4, 3, 11, C.yellow[3]); B.e(5, 3, 2.4, 1.6, C.yellow); B.e(10, 3, 2.4, 1.6, C.yellow); }, mic: B => { B.e(7.5, 5.5, 3, 4.6, C.red, { n: 2.6 }); B.box(7, 11, 2, 3, C.grey[2]); B.box(4, 13, 8, 2, C.grey[2]); }, steps: B => { B.e(5, 5, 2.4, 3.6, C.brown); B.e(5, 10.6, 1.8, 1.4, C.brown); B.e(10.6, 8, 2.4, 3.6, C.brown); B.e(10.6, 13.4, 1.8, 1.4, C.brown); }, lock: B => { B.e(7.5, 5, 3.6, 3.8, C.grey); B.e(7.5, 5, 1.8, 2.2, C.dark, { sep: false }); B.e(7.5, 10.4, 5, 3.8, C.gold, { n: 5 }); B.box(7, 9, 2, 3, INK); },
    good: B => { B.e(9, 9, 4.4, 4.4, C.yellow, { n: 4 }); B.l(8, 7, 7.5, 3, 1.7, C.yellow); B.e(3, 10, 1.6, 4, C.teal, { n: 5 }); for (const y of [8, 10, 12]) B.box(10, y, 4, 1, C.yellow[2]); }, bad: B => { B.e(9, 6, 4.4, 4.4, C.yellow, { n: 4 }); B.l(8, 8, 7.5, 12, 1.7, C.yellow); B.e(3, 5, 1.6, 4, C.red, { n: 5 }); for (const y of [3, 5, 7]) B.box(10, y, 4, 1, C.yellow[2]); },
    poop: B => { B.e(7.5, 11.6, 5.6, 2.8, C.brown); B.e(7.5, 8, 4, 2.4, C.brown); B.e(8, 5, 2.2, 2.2, C.brown); B.box(5, 8, 2, 2, WHITE); B.box(9, 8, 2, 2, WHITE); B.dot(6, 9, INK); B.dot(9, 9, INK); },
    // toys
    ball: B => { B.e(7.5, 7.5, 6, 6, C.red); B.e(7.5, 7.5, 6, 1.8, C.cream, { on: B.part, rot: .5 }); }, bubbles: B => { B.l(3, 14, 8, 8, 1, C.pink); B.e(10, 5, 4, 4, C.blue); B.e(10, 5, 2, 2, C.white, { sep: false }); }, wand: B => { B.l(2, 14, 9, 6, .9, C.brown); B.e(11, 4, 2.2, 4, C.purple, { rot: .7 }); B.e(12, 8, 1.8, 3, C.pink, { rot: 1.4 }); },
    // food
    milk: B => { B.p([[4, 6], [6, 2], [10, 2], [12, 6], [12, 14], [4, 14]], C.white); B.box(4, 8, 8, 3, C.blue[3]); }, rice: B => { B.e(7.5, 6.4, 5, 3.6, C.white); B.e(7.5, 10.4, 6, 3.6, C.blue); B.box(1, 7, 14, 2, C.blue[4]); }, apple: B => { B.e(5.6, 9, 4, 5, C.red); B.part--; B.e(9.6, 9, 4, 5, C.red, { sep: false }); B.l(7.5, 4, 8.5, 1.6, .7, C.brown); B.e(11, 2.6, 2.2, 1.2, C.leaf, { rot: -.3 }); }, carrot: B => { B.p([[4, 6], [10, 4], [11, 9], [4, 15], [2, 14]], C.orange); B.l(9, 4, 9, 1, 1, C.leaf); B.l(10, 5, 14, 3, 1, C.leaf); }, berry: B => { B.p([[2, 6], [7.5, 4], [13, 6], [11, 11], [7.5, 15], [4, 11]], C.red); for (const [x, y] of [[5, 7], [9, 7], [7, 10], [10, 10], [5, 10]]) B.dot(x, y, C.yellow[4]); B.e(7.5, 4, 4.4, 1.6, C.leaf); }, corn: B => { B.e(7.5, 7, 3.6, 6, C.yellow); for (const y of [4, 7, 10]) for (const x of [6, 9]) B.dot(x, y, C.yellow[1]); B.e(4.6, 11, 2, 4.4, C.leaf, { rot: -.35 }); B.e(10.6, 11, 2, 4.4, C.leaf, { rot: .35 }); }, fish: B => { B.p([[10, 8], [15, 4], [15, 12]], C.blue); B.e(6.6, 8, 5.6, 3.8, C.blue); B.box(3, 6, 2, 2, WHITE); B.dot(4, 7, INK); B.box(7, 6, 1, 4, C.blue[1]); }, sushi: B => { B.e(7.5, 10, 6, 3.6, C.white, { n: 3 }); B.e(7.5, 6.4, 6.4, 2.8, C.orange, { n: 3 }); for (const x of [4, 8, 11]) B.box(x, 5, 1, 3, C.orange[5]); }, ramen: B => { B.e(7.5, 7, 5.6, 2.4, C.yellow); B.e(10, 5.6, 2.4, 1.8, C.white); B.dot(10, 6, C.orange[3]); B.l(4, 5, 2, 0, .6, C.brown); B.l(6, 5, 5, 0, .6, C.brown); B.e(7.5, 10.4, 6.4, 3.8, C.red); B.box(1, 7, 14, 2, C.red[4]); },
    burger: B => { B.e(7.5, 12, 5.8, 2, C.tan, { n: 3 }); B.e(7.5, 9.6, 6.2, 1.6, C.brown); B.e(7.5, 8, 6.6, 1.2, C.leaf); B.e(7.5, 5, 6, 3.4, C.tan); for (const [x, y] of [[5, 3], [8, 4], [10, 3]]) B.dot(x, y, WHITE); }, pizza: B => { B.p([[1, 3], [14, 3], [7.5, 15]], C.yellow); B.e(7.5, 3, 6.8, 1.6, C.tan); B.e(5.4, 6.4, 1.6, 1.5, C.red); B.e(9.4, 7, 1.6, 1.5, C.red); B.e(7.4, 10.4, 1.4, 1.4, C.red); }, cookie: B => { B.e(7.5, 7.5, 6, 6, C.tan); for (const [x, y] of [[4, 5], [9, 4], [7, 8], [11, 9], [5, 11]]) B.box(x, y, 2, 2, C.brown[2]); }, cake: B => { B.p([[1, 8], [10, 4], [14, 8], [14, 13], [1, 13]], C.cream); B.box(2, 10, 12, 1, C.pink[3]); B.p([[1, 8], [10, 4], [14, 8]], C.pink, { sep: false, tone: 4 }); B.e(8.6, 4, 2, 2, C.red); }, icecream: B => { B.p([[4, 8], [11, 8], [7.5, 15.4]], C.tan); B.e(7.5, 5.6, 4.6, 4, C.pink); B.e(7.5, 1.8, 1.5, 1.5, C.red); }, pumpkin: B => { B.e(4.4, 9, 3.2, 4.6, C.orange); B.e(10.6, 9, 3.2, 4.6, C.orange); B.e(7.5, 9, 3, 5, C.orange); B.l(7.5, 4, 8.6, 1.6, 1, C.green); }, star: B => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? 3.4 : 7; p.push([7.5 + Math.cos(a) * d, 8 + Math.sin(a) * d]); } B.p(p, C.yellow); },
  };
  const iconCache = {}, urls = {};
  function icon(id) { if (iconCache[id]) return iconCache[id]; const B = new PB(18, 18); B.q.translate(1, 1); ICONS[id](B); B.q.resetTransform(); B.outline(.75); return iconCache[id] = B.canvas(); }
  // One garment by itself, cropped to what is there.
  function hatIcon(raw) {
    const k = 'hat-' + raw; if (iconCache[k]) return iconCache[k]; const id = raw.split(':')[0], sl = DATA.HATS[id]?.[2] || 'head', B = new PB(W, H), q = { bx: 40, by: 40, brx: 12, bry: 12, neck: 36, fx: 40, fy: 40, my: 40, gap: 7, gy: 50, hand: [40, 40], wag: 1 };
    if (sl === 'body') { const on = B.e(40, 40, 12, 12, C.cream, { n: 2.6 }); B.box(0, 0, 0, 0); dress(B, raw, { on, bx: 40, by: 40, brx: 12, bry: 12 }); } else if (sl === 'hands') { const K = C[raw.split(':')[1] || DATA.DYE[id]]; for (const x of [34, 47]) { B.e(x, 40, id === 'boxing' ? 6 : 5, 6, K); B.e(x + (x < 40 ? 4 : -4), 41, 2, 3, K); B.box(x - 4, 45, 9, 3, C.white[4]); } } else { if (id === 'cape') B.p([[35, 30], [45, 30], [53, 52], [27, 52]], C[raw.split(':')[1] || 'red']); hat(B, raw, 40, 40, 15, q); }
    B.outline(); const [x0, y0, w, h] = HD.bounds(B.canvas()), n = Math.max(26, w + 2, h + 2), c = HD.make(n, n); c.getContext('2d').drawImage(B.canvas(), x0, y0, w, h, (n - w) / 2, (n - h) / 2, w, h); return iconCache[k] = c;
  }
  const url = id => urls[id] ||= (id.startsWith('hat-') ? hatIcon(id.slice(4)) : icon(id)).toDataURL();
  // A still portrait, cropped square, for menus, the album and the widget.
  function portrait(species, g, pose = {}, silhouette) {
    const B = Object.assign(new PB(W, H), { tight: true }); pet(species, g, pose, B); const c = silhouette ? HD.flat(B.canvas(), '#6a5688') : B.canvas(); c.bb = B.bb; return c;
  }
  // A crayon drawing, 56 by 42, made of the pet's own memories. Every stroke is a little uneven, like wax on paper.
  const doodles = {};
  function doodle(d) {
    const key = d.seed + d.text; if (doodles[key]) return doodles[key]; const c = HD.make(); c.width = 56; c.height = 42; const x = c.getContext('2d'); let s = d.seed; const r = () => (s = (s * 16807 + 11) % 2147483647) / 2147483647;
    x.fillStyle = '#fffaf0'; x.fillRect(0, 0, 56, 42); const wax = (X, Y, q, col) => { x.fillStyle = col; x.beginPath(); x.arc(X, Y, q, 0, 7); x.fill(); }, dot = (X, Y, col) => { x.globalAlpha = .55 + r() * .45; wax(X + .5, Y + .5, .55 + r() * .3, col); x.globalAlpha = 1; };
    const line = (a, b2, e, f, col, w = 1) => { const n = Math.hypot(e - a, f - b2) * 1.3, wb = r() * 6; for (let i = 0; i <= n; i++) { const k = i / n; for (let j = 0; j < w; j++) dot(a + (e - a) * k + Math.sin(k * 5 + wb) * .8, b2 + (f - b2) * k + j, col); } }, ring = (X, Y, R2, col) => { for (let a = 0; a < 6.5; a += .8 / R2) dot(X + Math.cos(a) * R2, Y + Math.sin(a) * R2, col); };
    const stamp = (src, sx, sy, sw, sh, X, Y, w, h) => { const t = HD.make(w, h), q = t.getContext('2d'); q.drawImage(src, sx, sy, sw, sh, 0, 0, w, h); q.globalCompositeOperation = 'destination-out'; q.lineWidth = .28; for (let i = 0; i < 46; i++) { q.globalAlpha = .25 + r() * .4; const a = r() * (w + h) - h, b = r() * h; q.beginPath(); q.moveTo(a, b); q.lineTo(a + 5 + r() * 6, b - 4 - r() * 3); q.stroke(); } x.drawImage(t, X, Y); };   // wax does not quite cover the paper
    const pet2 = (sp, g, X, o = {}) => stamp(portrait(sp, g, { eye: 'happy', mouth: 'open', ...o }), 8, 2, 64, 78, X, 8, 26, 32), G2 = '#5aa845', heart2 = (X, Y) => { x.save(); x.translate(X + 1.5, Y + 2); x.fillStyle = '#e8434f'; x.beginPath(); love(x, 2.6); x.fill(); x.restore(); };
    if (!['rain', 'snow'].includes(d.k)) { ring(4, 3, 6, '#f2a71b'); for (let a = .2; a < 1.6; a += .35) line(4 + Math.cos(a) * 8, 3 + Math.sin(a) * 8, 4 + Math.cos(a) * 12, 3 + Math.sin(a) * 12, '#f2a71b'); } for (let i = 0; i < 3; i++) line(0, 38 + i, 56, 38 + i + r(), G2);
    const me = (X, o) => pet2(d.sp0, d.me, X, { stage: d.st, ...o });
    if (d.k === 'you') { ring(15, 15, 4, '#3b3b6b'); dot(13, 14, '#3b3b6b'); dot(17, 14, '#3b3b6b'); line(13, 17, 17, 17, '#d8434f'); line(15, 19, 15, 29, '#3f7fd0', 2); line(15, 22, 8, 26, '#3b3b6b'); line(15, 22, 27, 25, '#3b3b6b'); line(15, 30, 11, 38, '#3b3b6b'); line(15, 30, 19, 38, '#3b3b6b'); me(27); heart2(24, 9); heart2(48, 5); }
    if (d.k === 'food') { stamp(icon(d.f), 0, 0, 18, 18, 22, 5, 32, 32); me(0); } if (d.k === 'friend') { me(2, { arms: 'up' }); pet2(d.sp, d.g, 28, { arms: 'up' }); heart2(27, 6); }
    if (d.k === 'king') { me(17, { hat: 'crown', arms: 'up' }); for (const [X, Y] of [[44, 8], [48, 20], [12, 24]]) { line(X - 3, Y, X + 3, Y, '#f2a71b'); line(X, Y - 3, X, Y + 3, '#f2a71b'); } } if (d.k === 'home') { for (let i = 0; i < 16; i++) line(30, 22 + i, 50, 22 + i, '#f0a58a'); line(27, 22, 40, 9, '#c8423c', 2); line(40, 9, 53, 22, '#c8423c', 2); line(38, 29, 38, 38, '#7a4c34', 1); line(42, 29, 42, 38, '#7a4c34', 1); line(38, 29, 42, 29, '#7a4c34'); me(2); }
    if (d.k === 'trip') { line(22, 38, 36, 12, '#6b7f9e', 2); line(36, 12, 55, 38, '#6b7f9e', 2); line(33, 17, 40, 17, '#8fb7d8', 2); me(1, { walk: .25, dir: 1 }); } if (d.k === 'rain' || d.k === 'snow') { for (let i = 0; i < 26; i++) { const X = r() * 56, Y = r() * 34; d.k === 'rain' ? line(X, Y, X - 1, Y + 4, '#4a8fd8') : ring(X, Y, 1, '#9cc4e8'); } me(15, { eye: d.k === 'rain' ? 'sad' : 'happy' }); }
    return doodles[key] = c;
  }
  // The five needs, hand-placed on a 12 by 12 grid so they stay sharp at the top of the screen.
  const SIGN = {
    food: B => { B.l(5, 13, 8, 10, 1.3, C.cream); B.e(3.6, 12.6, 1.5, 1.5, C.cream, { sep: false }); B.e(5.2, 14.2, 1.5, 1.5, C.cream, { sep: false }); B.e(10.4, 6.6, 5.4, 4.6, C.orange, { rot: -.7 }); B.e(9, 5, 1.8, 1, C.white, { on: B.part, rot: -.7, tone: 5 }); },
    energy: B => B.p([[6.5, .3], [3, 9.4], [7.2, 9.4], [5, 16.6], [14.2, 6.4], [9.4, 6.4], [12.4, .3]], C.yellow, { r: .8 }),
    clean: B => { B.fill(C.blue[3], q => { q.moveTo(8.5, .6); q.bezierCurveTo(10.5, 4.4, 14, 7.4, 14, 11); q.arc(8.5, 11, 5.5, 0, Math.PI); q.bezierCurveTo(3, 7.4, 6.5, 4.4, 8.5, .6); }); B.q.globalCompositeOperation = 'source-atop'; B.fill('rgba(20,80,170,.28)', q => q.ellipse(11.5, 12.5, 5, 6, .6, 0, 7)); B.fill('rgba(255,255,255,.75)', q => q.ellipse(6, 10.4, 1.2, 2.5, .25, 0, 7)); B.q.globalCompositeOperation = 'source-over'; },
    fun: B => { B.e(4, 10.4, 3.4, 4, C.purple, { rot: .35 }); B.e(12, 10.4, 3.4, 4, C.purple, { rot: -.35, sep: false }); B.e(8, 7.8, 6.6, 3.8, C.purple, { n: 3.4, sep: false }); B.box(3.6, 7.3, 4, 1.3, WHITE); B.box(4.95, 5.95, 1.3, 4, WHITE); B.fill('#ff6b7d', q => q.arc(12.7, 7, 1.05, 0, 7)); B.fill('#ffe27a', q => q.arc(10.9, 9, 1.05, 0, 7)); },
    love: B => { B.q.save(); B.q.translate(8.5, 9); B.fill('#ff5f7e', q => love(q, 6.6)); B.q.globalCompositeOperation = 'source-atop'; B.fill('rgba(170,20,80,.28)', q => q.ellipse(4, 4, 5, 7, .7, 0, 7)); B.fill('rgba(255,255,255,.75)', q => q.ellipse(-3.6, -3, 1.2, 2, .7, 0, 7)); B.q.restore(); },
  }, signs = {};
  function sign(k) { if (signs[k]) return signs[k]; const B = new PB(18, 18); B.q.translate(.5, .5); SIGN[k](B); B.q.resetTransform(); B.outline(.7); return signs[k] = B.canvas().toDataURL(); }
  // Words drawn into the picture, with a soft dark edge.
  const words = new Map();
  function word(s, c = '#fff', z = 11, max = 999, flat) {
    s = String(s).replace(/[’‘]/g, "'").replace(/…/g, '...'); const k = s + c + z + max + (flat ? 1 : 0); let m = words.get(k); if (m) return m; 
    const big = z >= 14, q = z >= 11 ? (big ? Math.min(z, 16) : 9.6) : z; let f = q; const set = () => pen.font = `${big ? 600 : 500} ${f}px Blipkin, sans-serif`; set(); while (f > 6 && pen.measureText(s).width + 4 > max) { f -= .5; set(); }
    m = HD.make(pen.measureText(s).width + 4, f * 1.4 + 3); const x = m.getContext('2d'); m.base = f + 1.5; x.font = pen.font; x.lineJoin = 'round';
    if (!flat) { x.fillStyle = x.strokeStyle = '#4a2f5e'; x.lineWidth = big ? 2.8 : 2.2; x.strokeText(s, 2, m.base + .5); x.strokeText(s, 2, m.base); } x.fillStyle = c; x.fillText(s, 2, m.base);
    if (words.size > 120) words.clear(); words.set(k, m); return m;
  }
  const put = (x, s, X, Y, c, z, flat, max) => { const m = word(s, c, z, max, flat); x.drawImage(m, X - m.width / 2, Y - m.base); }, wide = s => word(s, '#fff', 11, 999, 1).width - 4;
  globalThis.ART = { PB, love, str, blend, word, put, wide, hatIcon, sign, doodle, PB, C, INK, ramp, hsl, hex, pet, egg, icon, url, portrait, palette, ICONS, RIG, W, H, GROUND };
})();
