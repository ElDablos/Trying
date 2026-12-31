// Rooms, sky, weather and particles, all drawn at pixel-art resolution.
(() => {
  const { PB, C, INK } = ART, V = { W: 154, H: 340, top: 40, bottom: 250, floor: 170, ground: 220 };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => { a = rgb(a); b = rgb(b); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t = .2) => mix(c, '#2a1a4a', t), lt = (c, t = .25) => mix(c, '#fff6dc', t);

  function layout(W, H, top, bottom) { Object.assign(V, { W, H, top, bottom }); const h = bottom - top; V.floor = Math.round(top + h * .64); V.ground = Math.round(bottom - Math.max(16, h * .13)); cache.clear(); }
  const cache = new Map();
  const cached = (k, f) => { let c = cache.get(k); if (!c) { if (cache.size > 140) cache.clear(); cache.set(k, c = f()); } return c; };
  const pb = (k, w, h, f) => cached('pb' + k, () => { const B = new PB(w, h); f(B); B.outline(); const c = cvs(w, h); c.getContext('2d').drawImage(B.canvas(), 0, 0); return c; });

  // ---- sky ----
  const SKY = [[0, '#121230', '#2b2a5c'], [5, '#23235a', '#5d4a86'], [6.5, '#6f7fc4', '#f9b79a'], [8.5, '#62b4ee', '#d2f0f7'], [12, '#4fa9ee', '#bfe8fa'], [16.5, '#5dade8', '#f5e5c0'], [18.6, '#5a5cb0', '#fb9a6b'], [20, '#2a2960', '#94528a'], [21.5, '#15153a', '#302e64'], [24, '#121230', '#2b2a5c']];
  function skyAt(now) { const d = new Date(now), h = d.getHours() + d.getMinutes() / 60; let i = 0; while (SKY[i + 1][0] <= h) i++; const [a, b] = [SKY[i], SKY[i + 1]], t = (h - a[0]) / (b[0] - a[0]); return { h, top: mix(a[1], b[1], t), low: mix(a[2], b[2], t), dark: h < 5.5 || h > 20 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 18.5 ? (h - 18.5) / 1.5 : 0 }; }
  function sky(x, X, Y, w, h, now, t, pad = 0) {
    const wx = SIM.weather(now), s = skyAt(now), grey = wx.sky === 'clear' ? 0 : wx.sky === 'cloudy' ? .3 : .5, key = ['sky', w, h, s.top, s.low, wx.sky].join();
    x.drawImage(cached(key, () => {
      const c = cvs(w, h), g = c.getContext('2d'), a = mix(s.top, s.dark > .5 ? '#20203c' : '#8a94ac', grey), b = mix(s.low, s.dark > .5 ? '#34345a' : '#c3c9d6', grey), n = 9;
      for (let y = 0; y < h; y++) { const f = y / h * n, k = Math.floor(f), fr = f - k; g.fillStyle = mix(a, b, k / n); g.fillRect(0, y, w, 1); if (fr > .72) { g.fillStyle = mix(a, b, Math.min(1, (k + 1) / n)); for (let i = (y & 1); i < w; i += 2) g.fillRect(i, y, 1, 1); } }
      if (s.dark > .3 && grey < .4) for (let i = 0; i < w * h / 260; i++) { g.fillStyle = i % 5 ? '#cfd0f5' : '#fff6c8'; g.fillRect(SIM.hash01('sx' + i) * w | 0, SIM.hash01('sy' + i) * h * .75 | 0, 1, 1); }
      return c;
    }), X, Y);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
    const day = s.h > 6 && s.h < 20, k = day ? (s.h - 6) / 14 : ((s.h + 4) % 24) / 10, ox = X + w * (.12 + k * .76), oy = Y + pad + (h - pad) * (.5 - Math.sin(k * Math.PI) * .32);
    if (grey < .45) { x.drawImage(pb(day ? 'sun' : 'moon', 22, 22, B => { B.e(10.5, 10.5, 8, 8, day ? C.yellow : C.cream); if (!day) { B.e(8, 8, 2, 2, C.cream, { on: 1, tone: 2 }); B.e(13, 13, 2.4, 2, C.cream, { on: 1, tone: 2 }); } }), Math.round(ox - 11), Math.round(oy - 11)); }
    const n = wx.sky === 'clear' ? 2 : 5, span = w + 60; for (let i = 0; i < n; i++) { const cx = (SIM.hash01('c' + i) * span + t * (1.2 + i * .5)) % span - 40; x.globalAlpha = s.dark > .5 ? .35 : .92; x.drawImage(pb('cloud' + i % 3 + (grey > .4), 44, 20, B => { const R = grey > .4 ? C.grey : C.white; B.e(14, 12, 9, 5, R); B.e(24, 9, 9, 7, R, { sep: false }); B.e(32, 13, 8, 4, R, { sep: false }); if (i % 2) B.e(18, 7, 6, 5, R, { sep: false }); }), Math.round(X + cx), Math.round(Y + pad + (h - pad) * (.06 + SIM.hash01('cy' + i) * .36))); }
    x.globalAlpha = 1; x.restore(); return { ...s, wx };
  }
  function fallout(x, X, Y, w, h, wx, t) {   // rain, snow, petals, leaves
    const kind = wx.sky === 'rain' || wx.sky === 'snow' ? wx.sky : wx.season === 'spring' ? 'petal' : wx.season === 'autumn' ? 'leaf' : null; if (!kind) return;
    const n = kind === 'rain' ? w * h / 330 : kind === 'snow' ? w * h / 500 : w * h / 3500;
    for (let i = 0; i < n; i++) { const a = SIM.hash01('f' + i), b = SIM.hash01('g' + i), v = kind === 'rain' ? 190 : 14 + a * 10, y = (b * h + t * v) % h, px = ((a * w + (kind === 'rain' ? -t * 26 : Math.sin(t + i) * 5 + t * 5)) % w + w) % w; x.fillStyle = { rain: '#a9d3f5', snow: '#ffffff', petal: '#ffc0d6', leaf: i % 2 ? '#e88a3c' : '#c9572f' }[kind]; x.fillRect(X + px | 0, Y + y | 0, kind === 'petal' || kind === 'leaf' ? 2 : 1, kind === 'rain' ? 4 : kind === 'leaf' ? 2 : 1); }
  }

  // ---- surfaces ----
  function wallpaper(g, w, h, [, , a, b, kind]) {
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const on = kind === 'stripes' ? x % 16 < 8 : kind === 'dots' ? ((x % 14 - 3) ** 2 + (y % 14 - 3) ** 2 < 5) || (((x + 7) % 14 - 3) ** 2 + ((y + 7) % 14 - 3) ** 2 < 5) : kind === 'diamond' ? (Math.abs(x % 16 - 8) + Math.abs(y % 16 - 8)) % 16 < 2 || Math.abs(x % 16 - 8) + Math.abs(y % 16 - 8) === 8 : kind === 'logs' ? y % 11 === 0 || (y % 11 === 5 && (x * 7 + y * 3) % 23 < 9) : false; if (on) g.fillRect(x, y, 1, 1); }
    if (kind === 'stars') for (let i = 0; i < w * h / 190; i++) { const x = SIM.hash01('wx' + i) * w | 0, y = SIM.hash01('wy' + i) * h | 0; g.globalAlpha = i % 3 ? .5 : 1; g.fillRect(x, y, 1, 1); if (i % 9 === 0) { g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); } g.globalAlpha = 1; }
    g.fillStyle = lt(a, .55); g.fillRect(0, h - 9, w, 8); g.fillStyle = lt(a, .8); g.fillRect(0, h - 9, w, 1); g.fillStyle = dk(a, .5); g.fillRect(0, h - 1, w, 1);
  }
  function flooring(g, y0, w, h, [, , a, b, kind]) {
    g.fillStyle = a; g.fillRect(0, y0, w, h); g.fillStyle = b;
    if (kind === 'boards') { let y = y0, s = 7, r = 0; while (y < y0 + h) { g.fillStyle = dk(a, .28); g.fillRect(0, y, w, 1); g.fillStyle = lt(a, .18); g.fillRect(0, y + 1, w, 1); g.fillStyle = b; for (let x = (r * 29) % 50; x < w; x += 50) g.fillRect(x, y + 1, 1, s - 1); for (let i = 0; i < 5; i++) g.fillRect(SIM.hash01('b' + r + i) * w | 0, y + 3 + (i % 3), 8, 1); y += s; s += 2; r++; } }
    if (kind === 'check') { let y = y0, s = 7, r = 0; while (y < y0 + h) { const q = s * 2.2; for (let i = -10; i < 12; i++) if ((i + r) & 1) g.fillRect(Math.round(w / 2 + i * q), y, Math.round(q), s); y += s; s += 2; r++; } }
    if (kind === 'tufts') for (let i = 0; i < w * h / 40; i++) { const x = SIM.hash01('tx' + i) * w | 0, y = y0 + SIM.hash01('ty' + i) * h | 0; g.fillRect(x, y, 2, 1); g.fillRect(x, y - 1, 1, 1); }
    g.fillStyle = 'rgba(42,26,74,.22)'; g.fillRect(0, y0, w, 3); g.fillStyle = 'rgba(42,26,74,.1)'; g.fillRect(0, y0 + 3, w, 4);
  }
  function box(g, x, y, w, h, c) { g.fillStyle = '#2a1a38'; g.fillRect(x - 1, y, w + 2, h); g.fillRect(x, y - 1, w, h + 2); g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = lt(c, .4); g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = dk(c, .25); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 1, y, 1, h); }
  function win(x, X, Y, w, h, now, t, curtain) {
    x.fillStyle = '#2a1a38'; x.fillRect(X - 4, Y - 4, w + 8, h + 8); x.fillStyle = '#fff3dc'; x.fillRect(X - 3, Y - 3, w + 6, h + 6); x.fillStyle = '#d9c2a8'; x.fillRect(X - 3, Y + h + 1, w + 6, 2); const s = sky(x, X, Y, w, h, now, t);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = mix('#6fae62', '#1d2748', s.dark * .75); for (let i = 0; i < w; i++) { const q = 6 + Math.sin(i * .16) * 3; x.fillRect(X + i, Y + h - q | 0, 1, q + 1); } fallout(x, X, Y, w, h, s.wx, t); x.restore();
    x.fillStyle = '#fff3dc'; x.fillRect(X + (w >> 1) - 1, Y, 2, h); x.fillRect(X, Y + (h >> 1) - 1, w, 2); x.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i++) x.fillRect(X + 4 + i, Y + 14 - i, 3, 1);
    x.fillStyle = '#2a1a38'; x.fillRect(X - 7, Y + h + 3, w + 14, 5); x.fillStyle = '#fff3dc'; x.fillRect(X - 6, Y + h + 4, w + 12, 3);
    if (curtain) { for (const s2 of [0, 1]) for (let i = 0; i < 9; i++) { const X2 = s2 ? X + w + 4 - i : X - 5 + i, hh = h + 5 - (i > 5 ? (i - 5) * 9 : 0); x.fillStyle = i % 3 === 1 ? lt(curtain, .25) : i % 3 === 2 ? curtain : dk(curtain, .2); x.fillRect(X2, Y - 5, 1, hh); } x.fillStyle = '#7a4c34'; x.fillRect(X - 9, Y - 7, w + 18, 2); x.fillStyle = '#c98f5c'; x.fillRect(X - 9, Y - 7, w + 18, 1); }
    return s;
  }
  // A tapped object wobbles for a moment.
  const jogT = {}, jog = id => { jogT[id] = performance.now(); }, jig = id => { const q = (performance.now() - (jogT[id] || -1e4)) / 600; return q < 1 ? Math.round(Math.sin(q * 20) * 3 * (1 - q)) : 0; };
  const spot = {};      // tappable places, refreshed on every draw

  // ---- furniture you can buy ----
  const rug = k => pb('rug' + k, 110, 34, B => { const [, , a, b] = DATA.DECOR.rug[k] || DATA.DECOR.rug.teal, i = B.e(55, 17, 53, 15, C[a], { tone: 3 }); B.e(55, 17, 45, 12, C[b], { on: i, tone: 3 }); B.e(55, 17, 38, 9.5, C[a], { on: i, tone: 4 }); B.e(55, 17, 18, 4, C[b], { on: i, tone: 3 }); });
  const quilt = k => pb('blanket' + k, 122, 40, B => { const [, , a, b] = DATA.DECOR.quilt[k] || DATA.DECOR.quilt.red, i = B.e(66, 20, 42, 15, C[a], { n: 4.5 }); for (const [p, q] of [[36, 12], [54, 20], [72, 12], [90, 20], [44, 28], [80, 28]]) B.e(p, q, 3, 3, C[b], { on: i, tone: 4 }); B.e(66, 7, 43, 3.4, C.cream, { n: 4 }); });
  const PIECE = {
    tank: B => { B.box(6, 34, 42, 14, C.brown[2]); B.box(6, 34, 42, 3, C.brown[4]); B.box(24, 40, 6, 2, C.gold[3]); B.e(27, 20, 22, 14, C.blue, { n: 7, tone: 4 }); B.box(8, 29, 38, 4, C.tan[3]); B.box(8, 6, 38, 3, C.dark[2]); for (const [a, h] of [[13, 12], [17, 8], [40, 14]]) B.l(a, 29, a + 1, 29 - h, 1, C.leaf); B.e(31, 28, 5, 3, C.grey); },
    record: B => { B.box(8, 30, 38, 18, C.brown[2]); B.box(8, 30, 38, 3, C.brown[4]); B.box(12, 36, 14, 10, C.brown[1]); B.box(28, 36, 14, 10, C.brown[1]); B.e(23, 27, 13, 3.4, C.dark); B.e(23, 27, 3.4, 1.2, C.red); B.l(38, 27, 40, 17, 1.2, C.gold); B.e(38, 10, 11, 9, C.gold); B.e(36, 10, 6, 5.4, C.brown); },
    scope: B => { for (const a of [10, 26, 42]) B.l(26, 26, a, 47, 1.3, C.brown); B.l(10, 27, 40, 11, 4, C.blue); B.l(38, 12, 45, 8, 5, C.gold); B.l(6, 29, 10, 27, 2, C.dark); B.e(26, 24, 3, 3, C.gold); },
    tent: B => { B.p([[27, 5], [50, 47], [4, 47]], C.red); B.p([[27, 5], [33, 47], [21, 47]], C.yellow); B.p([[27, 20], [36, 47], [18, 47]], C.dark); B.box(26, 0, 2, 8, C.brown[2]); B.p([[28, 0], [36, 3], [28, 6]], C.teal); for (const [a, b] of [[13, 38], [41, 38], [38, 28], [16, 28]]) B.e(a, b, 2, 2, C.cream); },
    birds: B => { B.box(25, 24, 4, 24, C.brown[2]); B.box(15, 10, 24, 16, C.teal[3]); B.p([[27, 0], [44, 12], [10, 12]], C.red); B.e(27, 17, 4, 4, C.dark); B.box(26, 23, 3, 2, C.gold[3]); },
    pond: B => { B.e(27, 38, 26, 9.5, C.grey); B.e(27, 38, 22, 7, C.blue, { tone: 3 }); B.e(18, 39, 6, 2.6, C.leaf); B.e(37, 36, 5, 2.2, C.leaf); B.e(18, 36, 3, 2.6, C.pink); },
    gnome: B => { B.e(27, 40, 9, 8, C.blue); B.box(19, 40, 17, 2, C.dark[2]); B.e(27, 29, 7, 6, C.tan); B.e(27, 34, 7, 6, C.white); B.p([[27, 5], [36, 26], [18, 26]], C.red); B.e(27, 29, 2, 1.6, C.red); B.box(23, 27, 2, 2, INK); B.box(30, 27, 2, 2, INK); },
    lantern: B => { B.box(25, 14, 3, 34, C.dark[2]); B.box(14, 12, 14, 3, C.dark[2]); B.box(17, 15, 1, 5, C.dark[2]); B.e(17, 27, 7, 8, C.gold); B.e(17, 27, 4.4, 5.4, C.yellow, { tone: 5 }); B.box(13, 18, 9, 2, C.dark[2]); B.box(13, 34, 9, 2, C.dark[2]); },
  };
  const pieceArt = k => pb('piece-' + k, 54, 50, PIECE[k]);
  // b: where its feet are
  function piece(x, k, X, b, now, t) {
    if (!PIECE[k]) return; const Y = b - 49, q = jig(k); if (k === 'gnome') X += Math.round((SIM.hash01('gnome' + Math.floor(now / 5.4e6)) - .5) * 20);   // nobody ever sees it move
    x.drawImage(pieceArt(k), X + q, Y); spot.piece = [X + 2, Y, 50, 50];
    if (k === 'tank') for (const [i, c] of [[0, '#ff8a3c'], [1, '#ffe27a'], [2, '#ff9ec0']]) { const a = t * (.5 + i * .17) + i * 2, fx = X + 27 + Math.sin(a) * 14 | 0, fy = Y + 14 + i * 5 + Math.sin(a * 2.3) * 1.5 | 0, d = Math.cos(a) > 0 ? 1 : -1; x.fillStyle = c; x.fillRect(fx - 2, fy, 5, 3); x.fillRect(fx - d * 4, fy - 1, 2, 5); x.fillStyle = '#2a1a38'; x.fillRect(fx + d * 2, fy + 1, 1, 1); }
    if (k === 'record') { x.fillStyle = '#ffffff'; x.fillRect(X + 23 + Math.cos(t * 3) * 9 | 0, Y + 27 + Math.sin(t * 3) * 2 | 0, 2, 1); }
    if (k === 'pond') { const a = (t * .3) % 1; x.globalAlpha = 1 - a; x.fillStyle = '#ffffff'; x.fillRect(X + 28 - a * 6, Y + 38, 1 + a * 12, 1); x.globalAlpha = 1; }
    if (k === 'lantern') { x.globalAlpha = .1 + Math.sin(t * 1.4) * .025; x.fillStyle = '#ffe27a'; for (const r of [26, 17, 10]) { x.beginPath(); x.arc(X + 17, Y + 27, r, 0, 7); x.fill(); } x.globalAlpha = 1; }
  }

  const ROOMS = {
    living(x, S, now, t) {
      const { W, H, floor: f, top } = V, wall = DATA.WALLS[S.use.wall], fl = DATA.FLOORS[S.use.floor];
      x.drawImage(cached('living' + S.use.wall + S.use.floor + W + H + f, () => { const c = cvs(W, H), g = c.getContext('2d'); wallpaper(g, W, f, wall); flooring(g, f, W, H - f, fl); return c; }), 0, 0);
      const wh = Math.min(46, f - top - 56), wy = f - 34 - wh; const s = win(x, 14, wy, 50, wh, now, t, '#e0605e'); spot.window = [8, wy - 6, 62, wh + 14];
      const sx = W - 62; box(x, sx, f - 46, 52, 4, '#a9693f');                                         // shelf
      for (const [i, c, h] of [[3, '#e0605e', 14], [8, '#3aa39a', 17], [13, '#f3b13f', 13], [17, '#6d5bb0', 16]]) box(x, sx + i, f - 47 - h, 4, h, c);
      x.drawImage(pb('plant', 24, 30, B => { for (const [a, b, r] of [[6, 10, .9], [18, 10, -.9], [9, 5, .3], [15, 5, -.3], [12, 9, 0]]) B.e(a, b, 3, 7, C.leaf, { rot: -r }); B.e(12, 22, 6, 6, C.orange, { n: 3.4 }); B.e(12, 17, 7, 1.8, C.orange, { n: 4 }); }), sx + 27 + jig('plant'), f - 76);
      const an = S.album[0]; const fy = f - 104; if (fy > top + 4) { box(x, sx + 12, fy, 26, 24, '#d9a441'); x.fillStyle = '#cfe6e0'; x.fillRect(sx + 15, fy + 3, 20, 18); if (an) x.drawImage(cached('an' + an.g.id, () => ART.portrait(an.species, an.g, {})), 18, 20, 44, 40, sx + 15, fy + 3, 20, 18); else x.drawImage(ART.icon('love'), sx + 16, fy + 3); }
      box(x, sx + 2, f - 22, 46, 26, '#c07a4a'); x.fillStyle = '#8c5331'; x.fillRect(sx + 24, f - 19, 1, 20); x.fillStyle = '#f3d08a'; x.fillRect(sx + 20, f - 10, 2, 3); x.fillRect(sx + 27, f - 10, 2, 3);   // cabinet
      x.drawImage(rug(S.use.rug), W / 2 - 55 | 0, V.ground - 16); piece(x, S.use.corner, 4, f + 10, now, t);
      return s;
    },
    kitchen(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached('kit' + W + H + f, () => {
        const c = cvs(W, H), g = c.getContext('2d'); g.fillStyle = '#fbe3b0'; g.fillRect(0, 0, W, f); g.fillStyle = '#f4d592'; for (let y = f % 12; y < f; y += 12) g.fillRect(0, y, W, 1); for (let x2 = 6; x2 < W; x2 += 12) g.fillRect(x2, 0, 1, f);
        g.fillStyle = '#e8785a'; for (let i = 0; i < W; i += 12) g.fillRect(i, f - 62, 6, 6), g.fillRect(i + 6, f - 56, 6, 6); flooring(g, f, W, H - f, ['', 0, '#f3ead8', '#7fc0b4', 'check']); return c;
      }), 0, 0);
      const wh = Math.min(34, f - top - 74); const s = wh > 14 ? win(x, 16, f - 68 - wh, 44, wh, now, t, '#f3b13f') : { dark: skyAt(now).dark, wx: SIM.weather(now) };
      box(x, W - 46, f - 92, 38, 92, '#7cc7bd'); x.fillStyle = '#4f9a92'; x.fillRect(W - 45, f - 58, 36, 1); x.fillStyle = '#e8f6f2'; x.fillRect(W - 42, f - 82, 2, 16); x.fillRect(W - 42, f - 52, 2, 22); box(x, W - 26, f - 80, 8, 9, '#fff3dc'); x.fillStyle = '#e0605e'; x.fillRect(W - 24, f - 77, 4, 3);   // fridge
      spot.fridge = [W - 46, f - 92, 38, 92]; spot.art = (S.art || []).slice(0, 2).map((d, i) => [W - 43 + i * 4, f - (i ? 53 : 85), 28, 21]); (S.art || []).slice(0, 2).forEach((d, i) => { const X = W - 43 + i * 4, Y = f - (i ? 53 : 85); x.fillStyle = '#2a1a38'; x.fillRect(X - 1, Y - 1, 30, 23); x.drawImage(ART.doodle(d), X, Y, 28, 21); x.fillStyle = i ? '#ffc145' : '#e0605e'; x.fillRect(X + 12, Y - 2, 4, 4); });
      box(x, 4, f - 30, W - 56, 32, '#c07a4a'); box(x, 2, f - 34, W - 52, 5, '#fff3dc'); for (const i of [0, 1, 2]) { const X = 8 + i * ((W - 60) / 3 | 0); box(x, X, f - 25, (W - 76) / 3 | 0, 20, '#d79460'); x.fillStyle = '#7a4c34'; x.fillRect(X + 4, f - 21, 5, 1); }
      x.drawImage(pb('pot', 30, 24, B => { B.e(14, 14, 10, 7, C.red, { n: 3.4 }); B.e(14, 8, 11, 2.2, C.red); B.e(14, 5, 2, 1.6, C.dark); B.e(3, 12, 2, 1.6, C.dark); B.e(25, 12, 2, 1.6, C.dark); }), 58 + jig('pot'), f - 55); for (let i = 0; i < 3; i++) { const q = (t * .5 + i / 3) % 1; x.globalAlpha = (1 - q) * .5; x.fillStyle = '#fff'; x.fillRect(70 + Math.sin(q * 6 + i) * 3 | 0, f - 54 - q * 20 | 0, 3, 3); } x.globalAlpha = 1;
      x.drawImage(pb('fruit', 28, 22, B => { B.e(9, 9, 4, 4, C.red); B.e(16, 7, 4, 4, C.orange); B.e(20, 10, 3.6, 3.6, C.leaf); B.e(14, 15, 10, 4, C.blue, { n: 2.6 }); }), 16 + jig('fruit'), f - 52);
      x.drawImage(pb('mat', 100, 26, B => { const i = B.e(50, 13, 48, 11, C.orange, { tone: 3, n: 3 }); B.e(50, 13, 42, 8, C.cream, { on: i, tone: 3, n: 3 }); }), W / 2 - 50 | 0, V.ground - 13); return s;
    },
    bath(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached('bath' + W + H + f, () => {
        const c = cvs(W, H), g = c.getContext('2d'); g.fillStyle = '#a9dcea'; g.fillRect(0, 0, W, f); for (let y = f - 10, r = 0; y > -10; y -= 10, r++) for (let i = -1; i < W / 10 + 1; i++) { g.fillStyle = r === 5 ? (i & 1 ? '#3f9fc0' : '#fff') : (i * 7 + r * 5) % 11 === 0 ? '#c6ebf3' : '#b6e3ee'; g.fillRect(i * 10 + (r & 1) * 5, y, 9, 9); } flooring(g, f, W, H - f, ['', 0, '#e9f4f8', '#8fc6da', 'check']); return c;
      }), 0, 0);
      const my = f - 100; if (my > top) { x.drawImage(pb('mirror', 40, 46, B => { const i = B.e(20, 23, 17, 20, C.gold); B.e(20, 23, 14, 17, C.blue, { on: i, tone: 5 }); B.e(15, 16, 3, 5, C.white, { on: i, tone: 5, rot: .5 }); }), 14 + jig('mirror'), my); }
      x.drawImage(pb('tub', 98, 50, B => { B.e(12, 45, 5, 4, C.gold); B.e(78, 45, 5, 4, C.gold); B.e(45, 28, 42, 17, C.white, { n: 3.4 }); B.e(45, 13, 44, 4.4, C.white, { n: 3 }); B.l(88, 14, 90, 4, 1.6, C.gold); B.l(90, 4, 82, 3, 1.6, C.gold); }), 0, f - 40);
      x.drawImage(pb('foam', 90, 18, B => { for (let i = 0; i < 12; i++) B.e(9 + i * 6.4, 10 + (i * 5 % 4), 4.6, 4.4, C.white); }), 2, f - 41 + Math.round(Math.sin(t) * .6)); x.drawImage(pb('duck', 22, 20, B => { B.e(9, 13, 7, 4.6, C.yellow); B.e(13, 7, 4.4, 4.2, C.yellow); B.e(18, 8, 2.2, 1.2, C.orange); B.box(13, 5, 2, 2, INK); }), 26 + Math.round(Math.sin(t * .4) * 5), f - 51 + Math.round(Math.sin(t * 1.3)) - Math.abs(jig('duck')) * 2);
      const tx = W - 44; x.drawImage(pb('loo', 40, 54, B => { B.e(20, 12, 14, 10, C.white, { n: 5 }); B.e(20, 2.5, 15, 2.4, C.white, { n: 4 }); B.e(20, 44, 9, 8, C.white, { n: 4 }); B.e(20, 32, 15, 10, C.white); B.e(20, 27, 16, 5, C.white); B.e(20, 27, 11, 3, C.blue, { sep: false }); B.box(9, 6, 4, 2, C.grey[2]); }), tx, f - 38); spot.toilet = [tx, f - 38, 40, 54];
      box(x, W - 42, f - 84, 34, 3, '#d9a441'); box(x, W - 38, f - 82, 14, 24, '#e0605e'); box(x, W - 21, f - 82, 10, 18, '#f3b13f');
      x.drawImage(pb('bmat', 96, 26, B => { const i = B.e(48, 13, 46, 11, C.blue, { tone: 4, n: 2.6 }); B.e(48, 13, 40, 8, C.white, { on: i, tone: 4 }); }), W / 2 - 48 | 0, V.ground - 13); return { dark: skyAt(now).dark, wx: SIM.weather(now) };
    },
    bedroom(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached('bed' + W + H + f, () => {
        const c = cvs(W, H), g = c.getContext('2d'); wallpaper(g, W, f, ['', 0, '#6f7cc0', '#7e8bcd', 'dots']); flooring(g, f, W, H - f, ['', 0, '#a8876f', '#94745d', 'boards']);
        const cols = ['#ffd84a', '#ff8f8f', '#8fe0c8', '#fff3dc']; for (let i = 0; i <= 10; i++) { const X = i * W / 10, y = top + 8 + Math.sin(i / 10 * Math.PI * 3) ** 2 * 7; g.fillStyle = '#4a4a8a'; g.fillRect(X, y - 2, W / 10 + 1, 1); g.fillStyle = cols[i % 4]; g.fillRect(X, y, 3, 4); g.fillRect(X - 1, y + 1, 5, 2); } return c;
      }), 0, 0);
      const wh = Math.min(48, f - top - 64), wy = f - 44 - wh, s = win(x, W - 62, wy, 46, wh, now, t, '#8a6a9e'); spot.window = [W - 66, wy, 56, wh];
      const py = f - 88; if (py > top + 16) { box(x, 14, py, 28, 34, '#2c2a55'); x.drawImage(ART.icon('star'), 19, py + 6); x.fillStyle = '#ffd84a'; for (const [a, b] of [[18, 26], [36, 5], [33, 28], [24, 30]]) x.fillRect(14 + a - 8, py + b, 1, 1); }
      box(x, W - 36, f - 24, 26, 28, '#c07a4a'); x.fillStyle = '#7a4c34'; x.fillRect(W - 35, f - 11, 24, 1); x.fillStyle = '#f3d08a'; x.fillRect(W - 25, f - 18, 4, 2); x.fillRect(W - 25, f - 5, 4, 2);
      x.drawImage(pb('lampB' + S.light, 26, 30, B => { B.e(12.5, 27, 6, 2, C.brown); B.l(12.5, 26, 12.5, 14, 1.2, C.brown); B.p([[7, 2], [18, 2], [23, 15], [2, 15]], S.light ? C.yellow : C.grey); }), W - 36, f - 54); spot.lamp = [W - 42, f - 58, 38, 32];
      x.drawImage(pb('bed', 122, 62, B => { B.e(12, 26, 7, 24, C.brown, { n: 5 }); B.box(8, 48, 6, 12, C.brown[2]); B.e(60, 41, 48, 11, C.white, { n: 6 }); B.e(36, 24, 19, 12, C.white, { n: 2.7 }); B.l(50, 30, 53, 34, .5, C.grey); }), 6, bedY() - 40); if (!S.pet?.asleep && !(MOMENTS.hidden() && MOMENTS.peek())) NOOK.empty(); spot.bed = [8, bedY() - 40, 118, 60]; return s;
    },
    garden(x, S, now, t) {
      const { W, H, floor: f, bottom } = V, s = sky(x, 0, 0, W, f + 4, now, t, V.top), sd = s.h > 6 && s.h < 20, sk = sd ? (s.h - 6) / 14 : ((s.h + 4) % 24) / 10, n = s.dark * .7, wt = s.wx.season === 'winter', au = s.wx.season === 'autumn', G = c => mix(c, '#1a2350', n);
      x.drawImage(cached(['gar', W, H, f, bottom, n.toFixed(2), s.wx.season].join(), () => {
        const c = cvs(W, H), g = c.getContext('2d'), hill = (y, a, q, p, col) => { g.fillStyle = G(col); for (let i = 0; i < W; i++) { const v = y + Math.sin(i * q + p) * a + Math.sin(i * q * 2.7 + p) * a * .3 | 0; g.fillRect(i, v, 1, H - v); } };
        hill(f - 26, 9, .035, 1, wt ? '#b9cfe0' : '#8fc3a8'); hill(f - 12, 6, .05, 3, wt ? '#d3e2ec' : au ? '#c9b25c' : '#77b574'); const gr = wt ? '#edf4f8' : au ? '#b7b257' : '#86c85c'; g.fillStyle = G(gr); g.fillRect(0, f, W, H - f); g.fillStyle = G(lt(gr, .3)); g.fillRect(0, f, W, 1);
        for (let i = 0; i < 90; i++) { const X = SIM.hash01('gx' + i) * W | 0, y = f + 3 + SIM.hash01('gy' + i) * (H - f) | 0; g.fillStyle = G(i % 3 ? dk(gr, .14) : lt(gr, .3)); g.fillRect(X, y, 2, 1); g.fillRect(X + 1, y - 1, 1, 1); if (i % 11 === 0 && !wt) { g.fillStyle = G(['#fff', '#ffd84a', '#ff9ec0'][i % 3]); g.fillRect(X, y - 2, 2, 2); } }
        for (let X = -3; X < W; X += 12) { g.fillStyle = G('#2a1a38'); g.fillRect(X - 1, f - 19, 9, 22); g.fillStyle = G('#f7ead2'); g.fillRect(X, f - 18, 7, 20); g.fillRect(X + 2, f - 20, 3, 2); g.fillStyle = G('#cdb796'); g.fillRect(X + 6, f - 18, 1, 20); } g.fillStyle = G('#f7ead2'); g.fillRect(0, f - 13, W, 3); g.fillRect(0, f - 5, W, 3); g.fillStyle = G('#cdb796'); g.fillRect(0, f - 10, W, 1); g.fillRect(0, f - 2, W, 1); return c;
      }), 0, 0);
      if (s.wx.sky === 'clear' || s.wx.sky === 'cloudy') spot.sun = [Math.round(W * (.12 + sk * .76)), Math.round(V.top + (f + 4 - V.top) * (.5 - Math.sin(sk * Math.PI) * .32)), sd];
      x.save(); x.filter = 'none'; const tree = pb('tree' + s.wx.season + (n > .4), 74, 92, B => { const R = n > .4 ? ART.ramp(150, 30, 26) : wt ? C.white : au ? C.orange : s.wx.season === 'spring' ? C.pink : C.green; B.l(36, 90, 36, 52, 6, C.brown, 4.5); B.l(36, 60, 50, 46, 3, C.brown); B.e(20, 40, 17, 15, R); B.e(54, 42, 16, 14, R); B.e(37, 26, 22, 20, R); for (const [a, b] of [[24, 38], [50, 30], [38, 18], [56, 44]]) if (!wt && s.wx.season === 'summer') B.e(a, b, 2.6, 2.6, C.red); }); x.drawImage(tree, -16 + jig('tree'), f - 78); x.restore();
      piece(x, S.use.yard, W - 58, f + 14, now, t);
      const pw = Math.min(34, (W - 14) / 4 | 0), py = bottom - 17; spot.plots = []; for (let i = 0; i < 4; i++) { const X = Math.round(W / 2 + (i - 2) * (pw + 2) + 1), b = S.garden[i]; spot.plots.push([X, py - 22, pw, 38]); const wet = b && b.wet > now;
        x.drawImage(pb('soil' + wet + pw, 40, 18, B => { const R = wet ? ART.ramp(20, 45, 26) : C.brown; B.e(pw / 2, 8, pw / 2 - 1.5, 6, R, { n: 3 }); for (const q of [-8, 0, 8]) B.box(pw / 2 + q - 2, 7, 4, 1, R[1]); }), X, py);
        if (b) { const g = b.grow, cx = X + pw / 2 - 9 | 0, sw = Math.round(Math.sin(t * 1.5 + i)); if (g >= 1) { x.drawImage(pb('stem', 20, 20, B => { B.l(10, 19, 10, 9, 1, C.leaf); B.e(5, 13, 4, 2, C.leaf, { rot: .5 }); B.e(15, 13, 4, 2, C.leaf, { rot: -.5 }); }), cx - 1, py - 9); x.drawImage(ART.icon(b.crop), cx + sw, py - 18 + Math.round(Math.sin(t * 3 + i))); } else x.drawImage(pb('sp' + (g * 4 | 0), 20, 22, B => { const q = g * 4 | 0; if (!q) { B.e(10, 19, 2, 1.4, C.tan); return; } B.l(10, 21, 10, 19 - q * 4, .9, C.leaf); for (let k = 0; k < q; k++) { B.e(6, 18 - k * 5, 4, 1.8, C.leaf, { rot: .5 }); B.e(14, 18 - k * 5, 4, 1.8, C.leaf, { rot: -.5 }); } }), cx + (g > .5 ? sw : 0), py - 14);
          if (g < 1) { x.fillStyle = '#2a1a38'; x.fillRect(X + 4, py + 11, pw - 8, 4); x.fillStyle = '#b6e487'; x.fillRect(X + 5, py + 12, Math.max(1, Math.round((pw - 10) * g)), 2); }
          if (!wet && g < 1 && Math.sin(t * 3) > 0) x.drawImage(ART.icon('clean'), 2, 1, 14, 14, cx + 4, py - 26, 10, 10); } }
      return s;
    },
  };
  const bedY = () => V.floor + Math.round((V.ground - V.floor) * .55);
  // Front of the bed, drawn over a sleeping pet.
  function blanket(x, t) { x.drawImage(quilt(G.S.use.quilt), 6, bedY() - 14 + (Math.sin(t * 1.6) > .3 ? -1 : 0)); }

  // A thought cloud above the bed, showing whatever is on its mind.
  function dreamCloud(x, S, d, t) {
    const y = bedY() - 92 + Math.round(Math.sin(t) * 1.5), X = 62; x.globalAlpha = Math.min(1, t * 1.5) * .95; x.drawImage(pb('dream', 74, 62, B => { B.e(36, 27, 27, 19, C.white, { tone: 4 }); for (const [a, b, q] of [[14, 24, 11], [26, 13, 12], [47, 14, 12], [59, 27, 11], [46, 39, 12], [25, 40, 11]]) B.e(a, b, q, q * .85, C.white, { tone: 4, sep: false }); B.e(8, 52, 4, 3.4, C.white, { tone: 4 }); B.e(2.5, 59, 2, 2, C.white, { tone: 4 }); }), X, y);
    const p = S.pet; if (d.k === 'food') x.drawImage(ART.icon(d.f), X + 18, y + 8, 36, 36); else { const g = d.g || p.g, c = cached('dr' + d.text + p.species, () => { const k = cvs(80, 84); k.getContext('2d').drawImage(ART.portrait(d.sp || p.species, g, { stage: d.sp ? '' : p.stage, eye: 'happy', mouth: 'open', arms: 'up', hat: d.k === 'king' ? 'crown' : null }), 0, 0); return k; }); x.drawImage(c, 6, 8, 68, 72, X + 17, y + 6, 34, 36); if (d.k === 'you') x.drawImage(ART.icon('love'), X + 46, y + 6); if (d.k === 'home') x.drawImage(ART.icon('living'), X + 46, y + 20); if (d.k === 'trip') x.drawImage(ART.icon('trip'), X + 46, y + 20); }
    x.globalAlpha = 1; spot.dream = [X, y, 74, 56];
  }
  function room(x, name, S, now, t) { for (const k in spot) delete spot[k]; const s = ROOMS[name](x, S, now, t); return s; }
  // Lighting on top of everything in the room.
  function light(x, name, S, s, t) {
    const { W, H } = V;
    if (name === 'garden') { if (s.wx) fallout(x, 0, 0, W, H, s.wx, t); if (s.dark > .4 && s.wx.season === 'summer') for (let i = 0; i < 9; i++) { x.globalAlpha = .5 + Math.sin(t * 2 + i * 2) * .5; x.fillStyle = '#f7ff9a'; x.fillRect(W * SIM.hash01('ff' + i) + Math.sin(t * .6 + i) * 12 | 0, V.floor - 20 + SIM.hash01('fg' + i) * 60 + Math.cos(t * .5 + i) * 8 | 0, 2, 2); } x.globalAlpha = 1; return; }
    if (S.light) { if (s.dark > .3) { x.fillStyle = `rgba(255,170,80,${.09 * s.dark})`; x.fillRect(0, 0, W, H); } return; }
    // Lamp off. By day the room is only shady and the window stays bright; it turns blue as the evening comes.
    const k = Math.min(1, s.dark * 1.6), win = spot.window; x.save(); if (win) { x.beginPath(); x.rect(0, 0, W, H); x.rect(...win); x.clip('evenodd'); } x.globalCompositeOperation = 'multiply'; x.fillStyle = mix('#cfc6c4', '#4a4d96', k); x.fillRect(0, 0, W, H); x.restore();
    if (spot.window) { const [a, b, w, h] = spot.window; x.fillStyle = k > .5 ? 'rgba(190,205,255,.09)' : 'rgba(255,240,190,.2)'; for (let i = 0; i < V.ground - b - h; i++) x.fillRect(a - i * .6 | 0, b + h + i, w, 1); }
  }

  // ---- particles ----
  let P = [];
  const SHAPE = { heart: ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'], note: ['00111', '00101', '00100', '11100', '11100'], z: ['1111', '0010', '0100', '1111'], spark: ['00100', '00100', '11111', '00100', '00100'], drop: ['010', '111', '111'], bub: ['0110', '1001', '1001', '0110'], sq: ['11', '11'], crumb: ['1'], q: ['0110', '1001', '0010', '0100', '0000', '0100'], anger: ['01010', '11011', '00000', '11011', '01010'], stink: ['010', '100', '010', '001', '010'] };
  function puff(kind, x, y, n = 1, o = {}) { const col = { heart: ['#ff5f7e', '#ff9ab0'], note: ['#6d5bb0', '#e0605e'], z: ['#ffffff'], spark: ['#ffe27a', '#ffffff'], drop: ['#8fd3ff'], bub: ['#ffffff', '#bfe8ff'], crumb: ['#e8b878', '#c98f5c'], sq: ['#ff6b5e', '#ffc145', '#2bb3a3', '#8a6ad0', '#ff9ec0'], q: ['#ffffff'], anger: ['#e23b3b'], stink: ['#9db04a'] }[kind]; for (let i = 0; i < n; i++) P.push({ kind, x: x + (Math.random() - .5) * (o.w || 10), y: y + (Math.random() - .5) * (o.h || 6), vx: (Math.random() - .5) * (o.vx ?? 14), vy: (o.vy ?? -18) * (.7 + Math.random() * .6), g: o.g || 0, t: 0, d: (o.d || 1.2) * (.7 + Math.random() * .6), c: o.c || col[Math.random() * col.length | 0], s: Math.random() * 6 }); if (P.length > 160) P.splice(0, P.length - 160); }
  function particles(x, dt) { for (const p of P) { p.t += dt; p.vy += p.g * dt; p.x += (p.vx + (p.g ? 0 : Math.sin(p.t * 5 + p.s) * 6)) * dt; p.y += p.vy * dt; if (p.t > p.d * .75 && ((p.t * 20) & 1)) continue; const m = SHAPE[p.kind], X = Math.round(p.x - m[0].length / 2), Y = Math.round(p.y - m.length / 2); if (['heart', 'note', 'z', 'q', 'anger'].includes(p.kind)) { x.fillStyle = '#2a1a38'; m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') x.fillRect(X + i - 1, Y + j - 1, 3, 3); }); } x.fillStyle = p.c; m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') x.fillRect(X + i, Y + j, 1, 1); }); } P = P.filter(p => p.t < p.d); }

  globalThis.WORLD = { pieceArt, rug, quilt, jog, dreamCloud, V, layout, room, light, sky, skyAt, puff, particles, spot, bedY, blanket, pb, mix, clearFx: () => { P = []; } };
})();
