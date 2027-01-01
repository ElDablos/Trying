// Rooms, sky, weather and particles, all drawn at pixel-art resolution.
(() => {
  const { PB, C, INK } = ART, V = { W: 154, H: 340, top: 40, bottom: 250, floor: 170, ground: 220 };
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => { a = rgb(a); b = rgb(b); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const dk = (c, t = .2) => mix(c, '#2a1a4a', t), lt = (c, t = .25) => mix(c, '#fff6dc', t);

  function layout(W, H, top, bottom) { Object.assign(V, { W, H, top, bottom }); const h = bottom - top; V.floor = Math.round(top + h * .64); V.ground = Math.round(bottom - Math.max(16, h * .13)); cache.clear(); }
  const cache = new Map();
  const cached = (k, f) => { let c = cache.get(k); if (!c) { if (cache.size > 140) cache.clear(); cache.set(k, c = f()); } return c; };
  // Things made of light and air have no outline.
  const air = (k, w, h, f) => cached('air' + k, () => { const B = new PB(w, h); f(B); const c = cvs(w, h); c.getContext('2d').drawImage(B.canvas(), 0, 0); return c; });
  const shade = (x, X, Y, rx, a = .2) => { x.fillStyle = `rgba(42,26,74,${a})`; for (const [k, h] of [[1, 2], [.86, 4], [.6, 6]]) x.fillRect(Math.round(X - rx * k), Math.round(Y - h / 2), Math.round(rx * 2 * k), h); };
  const pb = (k, w, h, f) => cached('pb' + k, () => { const B = new PB(w, h); f(B); B.outline(); const c = cvs(w, h); c.getContext('2d').drawImage(B.canvas(), 0, 0); return c; });

  const PUFFY = ['#a9c3e6', '#bfd3ee', '#d6e5f6', '#f1f7fd', '#ffffff', '#ffffff'].map(ART.hex), SMOG = ['#8e97b5', '#9da6c2', '#b0b8cf', '#c6ccdd', '#d8dce8', '#e6e9f1'].map(ART.hex);

  // ---- sky ----
  const SKY = [[0, '#121230', '#2b2a5c'], [5, '#23235a', '#5d4a86'], [6.5, '#6f7fc4', '#f9b79a'], [8.5, '#62b4ee', '#d2f0f7'], [12, '#4fa9ee', '#bfe8fa'], [16.5, '#5dade8', '#f5e5c0'], [18.6, '#5a5cb0', '#fb9a6b'], [20, '#2a2960', '#94528a'], [21.5, '#15153a', '#302e64'], [24, '#121230', '#2b2a5c']];
  function skyAt(now) { const d = new Date(now), h = d.getHours() + d.getMinutes() / 60; let i = 0; while (SKY[i + 1][0] <= h) i++; const [a, b] = [SKY[i], SKY[i + 1]], t = (h - a[0]) / (b[0] - a[0]); return { h, top: mix(a[1], b[1], t), low: mix(a[2], b[2], t), dark: h < 5.5 || h > 20 ? 1 : h < 7 ? (7 - h) / 1.5 : h > 18.5 ? (h - 18.5) / 1.5 : 0 }; }
  function sky(x, X, Y, w, h, now, t, pad = 0, wx = SIM.weather(now)) {
    const s = skyAt(now), grey = wx.sky === 'clear' ? 0 : wx.sky === 'cloudy' ? .3 : .5, key = ['sky', w, h, s.top, s.low, wx.sky].join();
    x.drawImage(cached(key, () => {
      const c = cvs(w, h), g = c.getContext('2d'), a = mix(s.top, s.dark > .5 ? '#20203c' : '#8a94ac', grey), b = mix(s.low, s.dark > .5 ? '#34345a' : '#c3c9d6', grey), n = 9;
      for (let y = 0; y < h; y++) { const f = y / h * n, k = Math.floor(f), fr = f - k; g.fillStyle = mix(a, b, k / n); g.fillRect(0, y, w, 1); if (fr > .72) { g.fillStyle = mix(a, b, Math.min(1, (k + 1) / n)); for (let i = (y & 1); i < w; i += 2) g.fillRect(i, y, 1, 1); } }
      if (s.dark > .3 && grey < .4) for (let i = 0; i < w * h / 260; i++) { g.fillStyle = i % 5 ? '#cfd0f5' : '#fff6c8'; g.fillRect(SIM.hash01('sx' + i) * w | 0, SIM.hash01('sy' + i) * h * .75 | 0, 1, 1); }
      return c;
    }), X, Y);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip();
    const day = s.h > 6 && s.h < 20, k = day ? (s.h - 6) / 14 : ((s.h + 4) % 24) / 10, ox = X + w * (.12 + k * .76), oy = Y + pad + (h - pad) * (.5 - Math.sin(k * Math.PI) * .32);
    if (grey < .45) { for (const [q, al] of [[24, .07], [18, .1], [14, .14]]) { x.globalAlpha = al * (day ? 1 : .6); x.fillStyle = day ? '#fff3b0' : '#dfe6ff'; const e = q + Math.sin(t * 1.2) * .8; for (let j = -e; j <= e; j++) { const u = Math.sqrt(e * e - j * j); x.fillRect(Math.round(ox - u), Math.round(oy + j), Math.round(u * 2), 1); } } x.globalAlpha = 1; x.drawImage(air(day ? 'sun' : 'moon', 22, 22, B => { B.e(10.5, 10.5, 8, 8, day ? C.yellow : C.cream); if (!day) { B.e(8, 8, 2, 2, C.cream, { on: 1, tone: 2 }); B.e(13, 13, 2.4, 2, C.cream, { on: 1, tone: 2 }); } }), Math.round(ox - 11), Math.round(oy - 11)); }
    const n = wx.sky === 'clear' ? 2 : 5, span = w + 60; for (let i = 0; i < n; i++) { const cx = (SIM.hash01('c' + i) * span + t * (1.2 + i * .5)) % span - 40; x.globalAlpha = s.dark > .5 ? .35 : .92; x.drawImage(air('cloud' + i % 3 + (grey > .4), 48, 24, B => { const R = grey > .4 ? SMOG : PUFFY, o = { sep: false }; B.e(24, 17, 21, 4, R); B.e(13, 13, 8, 6, R, o); B.e(34, 13, 9, 6, R, o); B.e(24, 9, 10, 8, R, o); if (i % 2) B.e(16, 8, 6, 5, R, o); if (i % 3 === 2) B.e(32, 8, 5, 4, R, o); }), Math.round(X + cx), Math.round(Y + pad + (h - pad) * (.06 + SIM.hash01('cy' + i) * .36))); }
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
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const on = kind === 'stripes' ? x % 16 < 8 : kind === 'dots' ? ((x % 14 - 3) ** 2 + (y % 14 - 3) ** 2 < 5) || (((x + 7) % 14 - 3) ** 2 + ((y + 7) % 14 - 3) ** 2 < 5) : kind === 'diamond' ? (Math.abs(x % 16 - 8) + Math.abs(y % 16 - 8)) % 16 < 2 || Math.abs(x % 16 - 8) + Math.abs(y % 16 - 8) === 8 : kind === 'gingham' ? (x % 12 < 6) !== (y % 12 < 6) && (x + y) % 2 === 0 || (x % 12 < 6 && y % 12 < 6) : kind === 'waves' ? (y + Math.round(Math.sin(x * .39) * 2)) % 12 < 2 : kind === 'tiles' ? x % 10 === 0 || y % 10 === 0 : kind === 'hearts' ? (() => { const u = (x + ((y / 14 | 0) & 1) * 7) % 14, v = y % 14; return ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'][v]?.[u] === '1'; })() : kind === 'logs' ? y % 11 === 0 || (y % 11 === 5 && (x * 7 + y * 3) % 23 < 9) : false; if (on) g.fillRect(x, y, 1, 1); }
    if (kind === 'confetti') for (let i = 0; i < w * h / 70; i++) { g.fillStyle = ['#e0605e', '#3aa39a', '#f3b13f', '#6d5bb0', '#5aa9dc'][i % 5]; g.fillRect(SIM.hash01('cx' + i) * w | 0, SIM.hash01('cy' + i) * h | 0, i % 2 ? 2 : 3, i % 2 ? 3 : 2); }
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
  function box(g, x, y, w, h, c) { g.fillStyle = dk(c, .68); g.fillRect(x - 1, y, w + 2, h); g.fillRect(x, y - 1, w, h + 2); g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = lt(c, .4); g.fillRect(x, y, w, 1); g.fillRect(x, y, 1, h); g.fillStyle = dk(c, .25); g.fillRect(x, y + h - 2, w, 2); g.fillRect(x + w - 1, y, 1, h); }
  function win(x, X, Y, w, h, now, t, curtain) {
    x.fillStyle = '#7d5870'; x.fillRect(X - 4, Y - 4, w + 8, h + 8); x.fillStyle = '#fff3dc'; x.fillRect(X - 3, Y - 3, w + 6, h + 6); x.fillStyle = '#d9c2a8'; x.fillRect(X - 3, Y + h + 1, w + 6, 2); const s = sky(x, X, Y, w, h, now, t);
    x.save(); x.beginPath(); x.rect(X, Y, w, h); x.clip(); x.fillStyle = mix('#6fae62', '#1d2748', s.dark * .75); for (let i = 0; i < w; i++) { const q = 6 + Math.sin(i * .16) * 3; x.fillRect(X + i, Y + h - q | 0, 1, q + 1); } fallout(x, X, Y, w, h, s.wx, t); x.restore();
    x.fillStyle = '#fff3dc'; x.fillRect(X + (w >> 1) - 1, Y, 2, h); x.fillRect(X, Y + (h >> 1) - 1, w, 2); x.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 12; i++) x.fillRect(X + 4 + i, Y + 14 - i, 3, 1);
    x.fillStyle = 'rgba(42,26,74,.14)'; x.fillRect(X - 5, Y + h + 8, w + 10, 3); x.fillStyle = '#7d5870'; x.fillRect(X - 7, Y + h + 3, w + 14, 5); x.fillStyle = '#fff3dc'; x.fillRect(X - 6, Y + h + 4, w + 12, 3);
    if (curtain) { for (const s2 of [0, 1]) for (let i = 0; i < 9; i++) { const X2 = s2 ? X + w + 4 - i : X - 5 + i, hh = h + 5 - (i > 5 ? (i - 5) * 9 : 0); x.fillStyle = i % 3 === 1 ? lt(curtain, .25) : i % 3 === 2 ? curtain : dk(curtain, .2); x.fillRect(X2, Y - 5, 1, hh); } x.fillStyle = '#7a4c34'; x.fillRect(X - 9, Y - 7, w + 18, 2); x.fillStyle = '#c98f5c'; x.fillRect(X - 9, Y - 7, w + 18, 1); }
    return s;
  }
  // A tapped object wobbles for a moment.
  const jogT = {}, jog = id => { jogT[id] = performance.now(); }, jig = id => { const q = (performance.now() - (jogT[id] || -1e4)) / 600; return q < 1 ? Math.round(Math.sin(q * 20) * 3 * (1 - q)) : 0; };
  const spot = {};      // tappable places, refreshed on every draw

  // ---- furniture you can buy ----
  const rug = k => pb('rug' + k, 110, 34, B => { const [, , a, b] = DATA.DECOR.rug[k] || DATA.DECOR.rug.teal, i = B.e(55, 17, 53, 15, C[a], { tone: 3 }); B.e(55, 17, 45, 12, C[b], { on: i, tone: 3 }); B.e(55, 17, 38, 9.5, C[a], { on: i, tone: 4 }); B.e(55, 17, 18, 4, C[b], { on: i, tone: 3 }); });
  const quilt = k => pb('blanket' + k, 122, 40, B => { const [, , a, b] = DATA.DECOR.quilt[k] || DATA.DECOR.quilt.red, i = B.e(66, 20, 42, 15, C[a], { n: 4.5 }); for (const [p, q] of [[36, 12], [54, 20], [72, 12], [90, 20], [44, 28], [80, 28]]) B.e(p, q, 3, 3, C[b], { on: i, tone: 4 }); B.e(66, 7, 43, 3.4, C.cream, { n: 4 }); });
  // ---- furniture that comes in several styles. D(slot, S) is the one in use. ----
  const D = (k, S) => DATA.DECOR[k][S.use[k]] || Object.values(DATA.DECOR[k])[0], used = (k, S) => DATA.DECOR[k][S.use[k]] ? S.use[k] : Object.keys(DATA.DECOR[k])[0];
  const own = (S, k, room, was) => { const id = S.use[k + '_' + room]; return (k === 'wall' ? DATA.WALLS : DATA.FLOORS)[id] || was; };
  const mat = (k, id, w) => pb('m-' + k + id, w, 26, B => { const [, , a, b] = DATA.DECOR[k][id], i = B.e(w / 2, 13, w / 2 - 2, 11, C[a], { tone: 3, n: 3 }); B.e(w / 2, 13, w / 2 - 8, 8, C[b], { on: i, tone: 3, n: 3 }); });
  const TUB = {
    white: (B, R = C.white) => { B.e(12, 45, 5, 4, C.gold); B.e(78, 45, 5, 4, C.gold); B.e(45, 28, 42, 17, R, { n: 3.4 }); B.e(45, 13, 44, 4.4, R, { n: 3 }); taps(B); }, pink: B => TUB.white(B, C.pink), copper: B => { TUB.white(B, C.orange); for (let x = 10; x < 82; x += 8) for (const y of [20, 38]) { B.dot(x, y, C.orange[5]); B.dot(x, y + 1, C.orange[1]); } },
    barrel: B => { const i = B.e(45, 29, 42, 18, C.brown, { n: 6 }); for (let x = 9; x < 84; x += 8) for (let y = 14; y < 46; y++) if (B.m[y * 98 + x] === i) B.dot(x, y, C.brown[1]); for (const y of [21, 38]) { B.e(45, y, 43, 1.7, C.grey, { on: i, n: 8, tone: 3 }); } B.e(45, 13, 44, 4.4, C.brown, { n: 4 }); taps(B); },
    rock: B => { B.e(45, 30, 38, 16, C.grey, { n: 4 }); for (const [x, y, q] of [[10, 38, 9], [27, 41, 10], [46, 40, 11], [65, 41, 10], [81, 37, 9], [8, 24, 8], [84, 23, 8]]) B.e(x, y, q, q * .8, C.grey); B.e(45, 13, 43, 4.6, C.grey, { n: 3 }); B.e(18, 33, 4, 2, C.leaf, { sep: false }); B.e(60, 34, 5, 2, C.leaf, { sep: false }); B.l(90, 24, 90, 3, 2, C.leaf); B.l(90, 4, 80, 8, 1.6, C.leaf); },
    swan: B => { B.e(42, 29, 38, 17, C.white, { n: 2.8 }); B.p([[2, 30], [0, 8], [18, 20]], C.white); for (const [x, y] of [[28, 28], [40, 32], [52, 28]]) B.e(x, y, 9, 6, C.white, { rot: -.3 }); B.e(42, 14, 41, 4, C.white, { n: 3 }); B.l(80, 28, 89, 14, 4, C.white, 3); B.l(89, 14, 86, 6, 3, C.white); B.e(86, 5, 5, 4.4, C.white); B.p([[90, 3], [97, 7], [89, 8]], C.orange); B.box(86, 4, 2, 2, INK); B.p([[82, 1], [81, -3], [84, 0], [86, -4], [88, 0], [91, -2], [90, 2]], C.gold); },
  }, taps = B => { B.l(88, 14, 90, 4, 1.6, C.gold); B.l(90, 4, 82, 3, 1.6, C.gold); };
  const TOYS = {
    duck: B => { B.e(9, 13, 7, 4.6, C.yellow); B.e(13, 7, 4.4, 4.2, C.yellow); B.e(18, 8, 2.2, 1.2, C.orange); B.box(13, 5, 2, 2, INK); }, boat: B => { B.p([[1, 11], [21, 11], [17, 18], [5, 18]], C.red); B.box(6, 6, 9, 5, C.white[4]); B.box(8, 7, 2, 2, C.blue[3]); B.box(12, 7, 2, 2, C.blue[3]); B.box(9, 1, 4, 5, C.dark[3]); B.box(9, 2, 4, 1, C.yellow[4]); },
    whale: B => { B.e(10, 12, 9, 6, C.blue); B.e(9, 15, 6, 2.4, C.white, { on: B.part, tone: 4 }); B.p([[17, 11], [21, 4], [19, 7], [15, 5]], C.blue); B.box(5, 10, 2, 2, INK); B.l(9, 6, 9, 3, .6, C.teal); B.dot(7, 2, C.teal[4]); B.dot(11, 2, C.teal[4]); }, octo: B => { for (const x of [4, 8, 13, 17]) B.l(10.5 + (x - 10.5) * .5, 12, x, 18, 1.5, C.purple); B.e(10.5, 8, 7, 6.6, C.purple); B.box(7, 8, 2, 3, INK); B.box(12, 8, 2, 3, INK); B.box(10, 12, 1, 1, INK); },
    croc: B => { B.e(8, 13, 7, 4, C.green); B.e(16, 13, 5, 2.6, C.green, { n: 4 }); B.e(11, 8, 2.4, 2.4, C.green); B.box(11, 7, 2, 2, INK); for (const x of [14, 17, 20]) B.dot(x, 15, C.white[4]); for (const x of [2, 5, 8]) B.p([[x, 10], [x + 1.5, 7], [x + 3, 10]], C.leaf); }, sub: B => { B.e(10, 12, 9.4, 5.4, C.yellow, { n: 2.6 }); B.box(8, 4, 5, 4, C.yellow[3]); B.l(10, 4, 10, 1, .6, C.grey); B.box(10, 1, 4, 1, C.grey[3]); for (const x of [6, 12]) B.e(x, 12, 1.8, 1.8, C.blue); B.box(19, 9, 2, 7, C.red[3]); },
  };
  const loo = (id, w = 40) => pb('loo' + id, w, 54, B => { const R = C[DATA.DECOR.loo[id][2]]; B.e(20, 12, 14, 10, R, { n: 5 }); B.e(20, 2.5, 15, 2.4, R, { n: 4 }); B.e(20, 44, 9, 8, R, { n: 4 }); B.e(20, 32, 15, 10, R); B.e(20, 27, 16, 5, R); B.e(20, 27, 11, 3, C.blue, { sep: false }); B.box(9, 6, 4, 2, C.grey[2]); if (id === 'gold') B.e(20, 13, 3, 3, C.red); });
  const bedFrame = id => pb('bed' + id, 122, 68, B => {
    const [, , c, top] = DATA.DECOR.bed[id], R = C[c]; const o = 6;
    if (top === 'racer') { B.e(14, o + 34, 11, 20, R, { n: 4 }); B.p([[2, o + 14], [26, o + 14], [24, o + 19], [4, o + 19]], C.dark); B.e(14, o + 32, 5, 5, C.white, { sep: false }); B.box(13, o + 29, 2, 7, INK); } else { B.e(12, o + 26, 7, 24, R, { n: 5 }); B.box(8, o + 48, 6, 12, R[2]); }
    if (top === 'ball') B.e(12, o, 4, 4, C.gold); if (top === 'heart') { B.e(9, o, 3.6, 3.4, C.red); B.e(15, o, 3.6, 3.4, C.red, { sep: false }); B.p([[5.6, o + 1], [18.4, o + 1], [12, o + 8]], C.red, { sep: false }); } if (top === 'star') { B.p([[4, o + 4], [3, o - 6], [8, o - 1], [12, o - 6], [16, o - 1], [21, o - 6], [20, o + 4]], C.gold); B.box(11, o - 1, 3, 3, C.red[3]); }
    B.e(60, o + 41, 48, 11, C.white, { n: 6 }); B.e(36, o + 24, 19, 12, C.white, { n: 2.7 }); B.l(50, o + 30, 53, o + 34, .5, C.grey);
  });
  const bedFoot = id => pb('foot' + id, 24, 44, B => { const [, , c, top] = DATA.DECOR.bed[id], R = C[c], o = 4; if (top === 'racer') { B.e(11, o + 16, 7, 13, R, { n: 4 }); B.e(11, o + 30, 8, 8, C.dark); B.e(11, o + 30, 3.6, 3.6, C.grey); B.e(15, o + 10, 2.4, 2.4, C.yellow, { sep: false }); return; } B.box(5, o + 26, 6, 11, R[1]); B.e(8, o + 15, 5.4, 14, R, { n: 5 }); if (top) B.e(8, o, 3.2, 3.2, top === 'heart' ? C.red : C.gold); });
  const wheel = () => pb('wheel', 20, 20, B => { B.e(10, 10, 8, 8, C.dark); B.e(10, 10, 3.6, 3.6, C.grey); });
  const lampArt = (id, on) => pb('lampB' + id + on, 26, 30, B => { const [, , c, kind] = DATA.DECOR.lamp[id], R = on ? C[c] : C.grey; B.e(12.5, 27, 6, 2, C.brown); if (kind === 1) { B.e(12.5, 21, 4, 6, C.cream, { n: 3 }); B.e(12.5, 11, 11, 8, R); B.box(0, 15, 26, 4, 0); B.e(12.5, 14, 11, 2, R); for (const [a, b] of [[7, 9], [14, 6], [18, 11]]) B.e(a, b, 1.8, 1.6, C.white, { sep: false }); return; } if (kind === 2) { B.e(12.5, 23, 3, 3, C.brown); B.e(12.5, 11, 9.5, 9.5, R); for (const [a, b, q] of [[8, 8, 2.4], [16, 12, 2], [11, 16, 1.6]]) B.e(a, b, q, q, R, { on: B.part, tone: 2 }); return; } B.l(12.5, 26, 12.5, 14, 1.2, C.brown); B.p([[7, 2], [18, 2], [23, 15], [2, 15]], R); });
  const RAINBOW = ['#f08a80', '#f7b267', '#fbe28a', '#9ed39a', '#8fc4e8', '#b9a0dd'];
  // A small picture of any style, for the decorating sheet.
  function sample(slot, id) {
    const key = slot.split('_')[0]; return cached('smp' + slot + id, () => {
      const c = cvs(72, 60), g = c.getContext('2d'), mid = im => { const k = Math.min(1, 70 / im.width, 58 / im.height), w = im.width * k, h = im.height * k; g.imageSmoothingEnabled = false; g.drawImage(im, (72 - w) / 2 | 0, (60 - h) / 2 | 0, w | 0, h | 0); }, d = DATA.DECOR[key]?.[id];
      if (key === 'wall') wallpaper(g, 72, 60, DATA.WALLS[id]); else if (key === 'floor') flooring(g, 0, 72, 60, DATA.FLOORS[id]);
      else if (key === 'rug') mid(rug(id)); else if (key === 'quilt') mid(quilt(id)); else if (PIECE[id] && (key === 'corner' || key === 'yard')) mid(pieceArt(id)); else if (key === 'kmat') mid(mat(key, id, 100)); else if (key === 'bmat') mid(mat(key, id, 96)); else if (key === 'tub') mid(pb('tub' + id, 98, 50, TUB[id])); else if (key === 'tubtoy') { const t = pb('toy-' + id, 22, 20, TOYS[id]); g.imageSmoothingEnabled = false; g.drawImage(t, 14, 10, 44, 40); } else if (key === 'loo') mid(loo(id));
      else if (key === 'nest') mid(MATE.picture(id)); else if (key === 'bed') { const b = cvs(122, 68), q = b.getContext('2d'); q.drawImage(bedFrame(id), 0, 0); q.drawImage(quilt('red'), 0, 28); q.drawImage(bedFoot(id), 100, 23); mid(b); } else if (key === 'lamp') { g.imageSmoothingEnabled = false; g.drawImage(lampArt(id, true), 10, 0, 52, 60); }
      else if (key === 'curtain') { g.fillStyle = '#8fc4e8'; g.fillRect(14, 8, 44, 46); for (const s of [0, 1]) for (let i = 0; i < 15; i++) { g.fillStyle = i % 3 === 1 ? lt(d[2], .25) : i % 3 === 2 ? d[2] : dk(d[2], .2); g.fillRect(s ? 60 - i : 11 + i, 6, 1, 52 - (i > 10 ? (i - 10) * 7 : 0)); } g.fillStyle = '#7a4c34'; g.fillRect(6, 4, 60, 3); }
      else if (key === 'poster') { box(g, 20, 6, 32, 46, d[3]); g.imageSmoothingEnabled = false; g.drawImage(ART.icon(d[2]), 22, 14, 28, 28); } else if (key === 'fridge') { box(g, 22, 2, 28, 56, d[2]); g.fillStyle = dk(d[2], .3); g.fillRect(22, 22, 28, 1); g.fillStyle = lt(d[2], .8); g.fillRect(25, 8, 2, 10); g.fillRect(25, 27, 2, 14); }
      else if (key === 'cabinet') { box(g, 8, 16, 56, 34, d[2]); g.fillStyle = dk(d[2], .35); g.fillRect(36, 19, 1, 28); g.fillStyle = '#f3d08a'; g.fillRect(32, 31, 2, 4); g.fillRect(39, 31, 2, 4); } else if (key === 'counter') { box(g, 5, 16, 62, 38, d[2]); box(g, 3, 12, 66, 6, '#fff3dc'); for (const X of [9, 38]) box(g, X, 22, 25, 26, lt(d[2], .2)); }
      else if (key === 'fence') for (let i = 0, X = 3; X < 68; X += 11, i++) { const col = d[2] === 'rainbow' ? RAINBOW[i % 6] : d[2]; g.fillStyle = '#2a1a38'; g.fillRect(X - 1, 11, 10, 42); g.fillStyle = col; g.fillRect(X, 12, 8, 40); g.fillRect(X + 2, 10, 4, 2); g.fillStyle = d[3]; g.fillRect(X, 24, 8, 1); g.fillRect(X, 42, 8, 1); }
      return c;
    });
  }
  const PIECE = {
    tank: B => { B.box(6, 34, 42, 14, C.brown[2]); B.box(6, 34, 42, 3, C.brown[4]); B.box(24, 40, 6, 2, C.gold[3]); B.e(27, 20, 22, 14, C.blue, { n: 7, tone: 4 }); B.box(8, 29, 38, 4, C.tan[3]); B.box(8, 6, 38, 3, C.dark[2]); for (const [a, h] of [[13, 12], [17, 8], [40, 14]]) B.l(a, 29, a + 1, 29 - h, 1, C.leaf); B.e(31, 28, 5, 3, C.grey); },
    record: B => { B.box(8, 30, 38, 18, C.brown[2]); B.box(8, 30, 38, 3, C.brown[4]); B.box(12, 36, 14, 10, C.brown[1]); B.box(28, 36, 14, 10, C.brown[1]); B.e(23, 27, 13, 3.4, C.dark); B.e(23, 27, 3.4, 1.2, C.red); B.l(38, 27, 40, 17, 1.2, C.gold); B.e(38, 10, 11, 9, C.gold); B.e(36, 10, 6, 5.4, C.brown); },
    scope: B => { for (const a of [10, 26, 42]) B.l(26, 26, a, 47, 1.3, C.brown); B.l(10, 27, 40, 11, 4, C.blue); B.l(38, 12, 45, 8, 5, C.gold); B.l(6, 29, 10, 27, 2, C.dark); B.e(26, 24, 3, 3, C.gold); },
    tent: B => { B.p([[27, 5], [50, 47], [4, 47]], C.red); B.p([[27, 5], [33, 47], [21, 47]], C.yellow); B.p([[27, 20], [36, 47], [18, 47]], C.dark); B.box(26, 0, 2, 8, C.brown[2]); B.p([[28, 0], [36, 3], [28, 6]], C.teal); for (const [a, b] of [[13, 38], [41, 38], [38, 28], [16, 28]]) B.e(a, b, 2, 2, C.cream); },
    piano: B => { B.box(4, 14, 46, 34, C.dark[1]); B.box(2, 11, 50, 4, C.dark[3]); B.box(6, 17, 42, 8, C.dark[2]); B.box(18, 3, 18, 8, C.white[4]); B.box(20, 5, 14, 1, INK); B.box(20, 8, 10, 1, INK); B.box(2, 27, 50, 8, C.dark[3]); B.box(4, 28, 46, 6, C.white[4]); for (let i = 1; i < 8; i++) B.box(4 + i * 46 / 8 | 0, 28, 1, 6, C.grey[2]); for (const i of [1, 2, 4, 5, 6]) B.box((4 + i * 46 / 8 | 0) - 1, 28, 3, 3, INK); B.box(25, 44, 4, 2, C.gold[3]); },
    arcade: B => { B.p([[12, 2], [42, 2], [42, 48], [12, 48]], C.purple); B.box(14, 4, 26, 6, C.yellow[4]); B.box(17, 6, 20, 2, C.red[2]); B.box(15, 12, 24, 16, INK); B.box(10, 30, 34, 5, C.dark[3]); B.box(17, 27, 2, 4, C.grey[3]); B.e(18, 26, 2, 2, C.red); B.box(27, 31, 3, 2, C.yellow[4]); B.box(32, 31, 3, 2, C.teal[4]); B.box(23, 39, 8, 6, C.dark[2]); B.box(26, 40, 2, 3, C.gold[4]); },
    clock: B => { B.p([[27, 0], [40, 8], [14, 8]], C.brown); B.box(16, 7, 22, 16, C.brown[2]); B.e(27, 15, 7.4, 7, C.cream); B.box(19, 23, 16, 19, C.brown[2]); B.box(21, 25, 12, 15, C.dark[1]); B.box(14, 42, 26, 6, C.brown[3]); },
    gum: B => { B.box(24, 34, 6, 12, C.grey[2]); B.e(27, 46, 10, 2.4, C.grey); B.box(17, 26, 20, 10, C.red[2]); B.box(17, 26, 20, 2, C.red[4]); B.box(24, 30, 6, 4, C.grey[4]); B.e(27, 14, 13, 12, C.white, { tone: 4 }); [['red', 20, 19], ['yellow', 26, 21], ['teal', 32, 19], ['blue', 23, 15], ['pink', 30, 14], ['orange', 35, 15], ['leaf', 18, 14], ['purple', 26, 10]].forEach(([c, a, b]) => B.e(a, b, 2.8, 2.8, C[c])); B.box(19, 1, 16, 3, C.red[2]); },
    bouncer: B => { for (const a of [6, 26, 46]) B.box(a, 36, 3, 12, C.grey[2]); B.e(27, 36, 26, 6, C.blue); B.e(27, 35, 21, 4, C.dark); },
    fire: B => { for (const [a, b] of [[8, 44], [16, 47], [27, 48], [38, 47], [46, 44]]) B.e(a, b, 5, 3.4, C.grey); B.l(14, 43, 40, 36, 2.4, C.brown); B.l(14, 36, 40, 43, 2.4, C.brown); },
    crow: B => { B.box(26, 24, 3, 24, C.brown[2]); B.l(8, 22, 46, 22, 1.4, C.brown); B.e(27, 26, 8, 9, C.red, { n: 4 }); B.e(14, 22, 7, 3.4, C.red, { n: 4 }); B.e(40, 22, 7, 3.4, C.red, { n: 4 }); B.box(25, 26, 4, 4, C.yellow[4]); for (const a of [6, 45]) B.box(a, 20, 3, 5, C.yellow[3]); B.e(27, 12, 7, 6.4, C.tan); B.box(23, 11, 2, 2, INK); B.box(30, 11, 2, 2, INK); B.box(24, 15, 7, 1, INK); B.e(27, 7, 11, 2, C.brown); B.e(27, 4, 6, 4, C.brown); },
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
    if (k === 'arcade') { const q = t * 2 | 0; x.fillStyle = '#77e08a'; for (let i = 0; i < 3; i++) x.fillRect(X + 18 + i * 6 + (q & 1) * 2, Y + 14 + (q >> 1 & 1), 4, 3); x.fillStyle = '#ffe27a'; x.fillRect(X + 26 + Math.sin(t * 1.7) * 8 | 0, Y + 25, 4, 2); x.fillStyle = '#ffffff'; x.fillRect(X + 28 + Math.sin(t * 1.7) * 8 | 0, Y + 24 - (t * 9 % 7), 1, 2); }
    if (k === 'clock') { const d = new Date(now), m = d.getMinutes() / 60, h = (d.getHours() % 12 + m) / 12, hand = (a, n) => { for (let i = 0; i <= n; i++) x.fillRect(X + 27 + Math.sin(a * 6.283) * i | 0, Y + 15 - Math.cos(a * 6.283) * i | 0, 1, 1); }; x.fillStyle = '#2a1a38'; hand(m, 5); x.fillStyle = '#c03a4a'; hand(h, 3); const s = Math.sin(t * 3.14) * 3; x.fillStyle = '#ffd05a'; for (let i = 0; i < 9; i++) x.fillRect(X + 27 + s * i / 9 | 0, Y + 25 + i, 1, 1); x.fillRect(X + 25 + s | 0, Y + 34, 5, 4); }
    if (k === 'fire') { x.globalAlpha = .1 + Math.sin(t * 5) * .03; x.fillStyle = '#ffb02e'; for (const r of [30, 20]) { x.beginPath(); x.arc(X + 27, Y + 34, r, 0, 7); x.fill(); } x.globalAlpha = 1; for (const [c, w, h, s] of [['#ff5a3c', 9, 24, 9], ['#ffb02e', 6, 17, 11], ['#fff3a0', 3, 9, 13]]) { x.fillStyle = c; for (let i = 0; i < h; i += 2) { const k = 1 - i / h, n = w * Math.sqrt(k) * (1 + Math.sin(t * s + i) * .12); x.fillRect(X + 27 - n + Math.sin(t * 6 + i * .3) * (i / h) * 3 | 0, Y + 41 - i, n * 2 | 0, 2); } } }
    if (k === 'record') { x.fillStyle = '#ffffff'; x.fillRect(X + 23 + Math.cos(t * 3) * 9 | 0, Y + 27 + Math.sin(t * 3) * 2 | 0, 2, 1); }
    if (k === 'pond') { const a = (t * .3) % 1; x.globalAlpha = 1 - a; x.fillStyle = '#ffffff'; x.fillRect(X + 28 - a * 6, Y + 38, 1 + a * 12, 1); x.globalAlpha = 1; }
    if (k === 'lantern') { x.globalAlpha = .1 + Math.sin(t * 1.4) * .025; x.fillStyle = '#ffe27a'; for (const r of [26, 17, 10]) { x.beginPath(); x.arc(X + 17, Y + 27, r, 0, 7); x.fill(); } x.globalAlpha = 1; }
  }

  const ROOMS = {
    living(x, S, now, t) {
      const { W, H, floor: f, top } = V, wall = DATA.WALLS[S.use.wall], fl = DATA.FLOORS[S.use.floor];
      x.drawImage(cached('living' + S.use.wall + S.use.floor + W + H + f, () => { const c = cvs(W, H), g = c.getContext('2d'); wallpaper(g, W, f, wall); flooring(g, f, W, H - f, fl); return c; }), 0, 0);
      const wh = Math.min(46, f - top - 56), wy = f - 34 - wh; const s = win(x, 14, wy, 50, wh, now, t, D('curtain', S)[2]); s.pane = [14, wy, 50, wh]; spot.window = [8, wy - 6, 62, wh + 14];
      const sx = W - 62; const cab = D('cabinet', S)[2]; box(x, sx, f - 46, 52, 4, cab === '#c07a4a' ? '#a9693f' : cab);                                         // shelf
      for (const [i, c, h] of [[3, '#e0605e', 14], [8, '#3aa39a', 17], [13, '#f3b13f', 13], [17, '#6d5bb0', 16]]) box(x, sx + i, f - 47 - h, 4, h, c);
      x.drawImage(pb('plant', 26, 34, B => { for (const [a, b, r] of [[6, 14, .9], [20, 14, -.9], [9, 9, .3], [17, 9, -.3], [13, 12, 0]]) B.e(a, b, 3, 7, C.leaf, { rot: -r }); B.e(13, 26, 6, 6, C.orange, { n: 3.4 }); B.e(13, 21, 7, 1.8, C.orange, { n: 4 }); }), sx + 26 + jig('plant'), f - 80);
      const an = S.album[0]; const fy = f - 104; if (fy > top + 4) { box(x, sx + 12, fy, 26, 24, '#d9a441'); x.fillStyle = '#cfe6e0'; x.fillRect(sx + 15, fy + 3, 20, 18); if (an) x.drawImage(cached('an' + an.g.id, () => ART.portrait(an.species, an.g, {})), 18, 20, 44, 40, sx + 15, fy + 3, 20, 18); else x.drawImage(ART.icon('love'), sx + 16, fy + 3); }
      shade(x, sx + 25, f + 6, 27); box(x, sx + 2, f - 22, 46, 26, cab); x.fillStyle = dk(cab, .35); x.fillRect(sx + 24, f - 19, 1, 20); x.fillStyle = '#f3d08a'; x.fillRect(sx + 20, f - 10, 2, 3); x.fillRect(sx + 27, f - 10, 2, 3);   // cabinet
      x.drawImage(rug(S.use.rug), W / 2 - 55 | 0, V.ground - 16); piece(x, S.use.corner, 4, f + 10, now, t);
      return s;
    },
    kitchen(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached(['kit', W, H, f, S.use.wall_kitchen, S.use.floor_kitchen].join(), () => {
        const c = cvs(W, H), g = c.getContext('2d'); g.fillStyle = '#fbe3b0'; g.fillRect(0, 0, W, f); g.fillStyle = '#f4d592'; for (let y = f % 12; y < f; y += 12) g.fillRect(0, y, W, 1); for (let x2 = 6; x2 < W; x2 += 12) g.fillRect(x2, 0, 1, f);
        const mine = own(S, 'wall', 'kitchen'); if (mine) wallpaper(g, W, f, mine); else { g.fillStyle = '#e8785a'; for (let i = 0; i < W; i += 12) g.fillRect(i, f - 62, 6, 6), g.fillRect(i + 6, f - 56, 6, 6); } flooring(g, f, W, H - f, own(S, 'floor', 'kitchen', ['', 0, '#f3ead8', '#7fc0b4', 'check'])); return c;
      }), 0, 0);
      const wh = Math.min(34, f - top - 74); const s = wh > 14 ? { ...win(x, 16, f - 68 - wh, 44, wh, now, t, '#f3b13f'), pane: [16, f - 68 - wh, 44, wh] } : { dark: skyAt(now).dark, wx: SIM.weather(now) };
      const fr = D('fridge', S)[2], un = D('counter', S)[2]; shade(x, W - 27, f + 2, 22); shade(x, 4 + (W - 56) / 2, f + 4, (W - 50) / 2); box(x, W - 46, f - 92, 38, 92, fr); x.fillStyle = dk(fr, .3); x.fillRect(W - 45, f - 58, 36, 1); x.fillStyle = lt(fr, .8); x.fillRect(W - 42, f - 82, 2, 16); x.fillRect(W - 42, f - 52, 2, 22); box(x, W - 26, f - 80, 8, 9, '#fff3dc'); x.fillStyle = '#e0605e'; x.fillRect(W - 24, f - 77, 4, 3);   // fridge
      spot.fridge = [W - 46, f - 92, 38, 92]; spot.art = (S.art || []).slice(0, 2).map((d, i) => [W - 43 + i * 4, f - (i ? 53 : 85), 28, 21]); (S.art || []).slice(0, 2).forEach((d, i) => { const X = W - 43 + i * 4, Y = f - (i ? 53 : 85); x.fillStyle = '#2a1a38'; x.fillRect(X - 1, Y - 1, 30, 23); x.drawImage(ART.doodle(d), X, Y, 28, 21); x.fillStyle = i ? '#ffc145' : '#e0605e'; x.fillRect(X + 12, Y - 2, 4, 4); });
      box(x, 4, f - 30, W - 56, 32, un); box(x, 2, f - 34, W - 52, 5, '#fff3dc'); for (const i of [0, 1, 2]) { const X = 8 + i * ((W - 60) / 3 | 0); box(x, X, f - 25, (W - 76) / 3 | 0, 20, un === '#c07a4a' ? '#d79460' : lt(un, .2)); x.fillStyle = dk(un, .5); x.fillRect(X + 4, f - 21, 5, 1); }
      x.drawImage(pb('pot', 30, 24, B => { B.e(14, 14, 10, 7, C.red, { n: 3.4 }); B.e(14, 8, 11, 2.2, C.red); B.e(14, 5, 2, 1.6, C.dark); B.e(3, 12, 2, 1.6, C.dark); B.e(25, 12, 2, 1.6, C.dark); }), 58 + jig('pot'), f - 55); for (let i = 0; i < 3; i++) { const q = (t * .5 + i / 3) % 1; x.globalAlpha = (1 - q) * .5; x.fillStyle = '#fff'; x.fillRect(70 + Math.sin(q * 6 + i) * 3 | 0, f - 54 - q * 20 | 0, 3, 3); } x.globalAlpha = 1;
      x.drawImage(pb('fruit', 28, 22, B => { B.e(9, 9, 4, 4, C.red); B.e(16, 7, 4, 4, C.orange); B.e(20, 10, 3.6, 3.6, C.leaf); B.e(14, 15, 10, 4, C.blue, { n: 2.6 }); }), 16 + jig('fruit'), f - 52);
      x.drawImage(mat('kmat', used('kmat', S), 100), W / 2 - 50 | 0, V.ground - 13); return s;
    },
    bath(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached(['bath', W, H, f, S.use.wall_bath, S.use.floor_bath].join(), () => {
        const c = cvs(W, H), g = c.getContext('2d'); g.fillStyle = '#a9dcea'; g.fillRect(0, 0, W, f); for (let y = f - 10, r = 0; y > -10; y -= 10, r++) for (let i = -1; i < W / 10 + 1; i++) { g.fillStyle = r === 5 ? (i & 1 ? '#3f9fc0' : '#fff') : (i * 7 + r * 5) % 11 === 0 ? '#c6ebf3' : '#b6e3ee'; g.fillRect(i * 10 + (r & 1) * 5, y, 9, 9); } const mine = own(S, 'wall', 'bath'); if (mine) wallpaper(g, W, f, mine); flooring(g, f, W, H - f, own(S, 'floor', 'bath', ['', 0, '#e9f4f8', '#8fc6da', 'check'])); return c;
      }), 0, 0);
      const my = f - 100; if (my > top) { x.drawImage(pb('mirror', 40, 46, B => { const i = B.e(20, 23, 17, 20, C.gold); B.e(20, 23, 14, 17, C.blue, { on: i, tone: 5 }); B.e(15, 16, 3, 5, C.white, { on: i, tone: 5, rot: .5 }); }), 14 + jig('mirror'), my); }
      const tb = used('tub', S), ty = used('tubtoy', S); shade(x, 46, f + 9, 43); shade(x, W - 24, f + 15, 14); x.drawImage(pb('tub' + tb, 98, 50, TUB[tb]), 0, f - 40);
      x.drawImage(pb('foam', 90, 18, B => { for (let i = 0; i < 12; i++) B.e(9 + i * 6.4, 10 + (i * 5 % 4), 4.6, 4.4, C.white); }), 2, f - 41 + Math.round(Math.sin(t) * .6)); x.drawImage(pb('toy-' + ty, 22, 20, TOYS[ty]), 26 + Math.round(Math.sin(t * .4) * 5), f - 51 + Math.round(Math.sin(t * 1.3)) - Math.abs(jig('duck')) * 2);
      const tx = W - 44; x.drawImage(loo(used('loo', S)), tx, f - 38); spot.toilet = [tx, f - 38, 40, 54];
      box(x, W - 42, f - 84, 34, 3, '#d9a441'); box(x, W - 38, f - 82, 14, 24, '#e0605e'); box(x, W - 21, f - 82, 10, 18, '#f3b13f');
      x.drawImage(mat('bmat', used('bmat', S), 96), W / 2 - 48 | 0, V.ground - 13);
      { const a = 8, b = V.ground - 5 + jig('scale'); box(x, a, b, 30, 9, '#f4f7fb'); x.fillStyle = '#c3ccd9'; x.fillRect(a + 2, b + 6, 26, 2); x.fillStyle = '#2a1a38'; x.fillRect(a + 10, b + 1, 10, 4); x.fillStyle = '#8fe0c8'; x.fillRect(a + 11, b + 2, 8, 2); spot.scale = [a - 3, b - 6, 36, 20]; } return { dark: skyAt(now).dark, wx: SIM.weather(now) };
    },
    bedroom(x, S, now, t) {
      const { W, H, floor: f, top } = V; x.drawImage(cached(['bedr', W, H, f, S.use.wall_bedroom, S.use.floor_bedroom].join(), () => {
        const c = cvs(W, H), g = c.getContext('2d'); wallpaper(g, W, f, own(S, 'wall', 'bedroom', ['', 0, '#6f7cc0', '#7e8bcd', 'dots'])); flooring(g, f, W, H - f, own(S, 'floor', 'bedroom', ['', 0, '#a8876f', '#94745d', 'boards']));
        const cols = ['#ffd84a', '#ff8f8f', '#8fe0c8', '#fff3dc']; for (let i = 0; i <= 10; i++) { const X = i * W / 10, y = top + 8 + Math.sin(i / 10 * Math.PI * 3) ** 2 * 7; g.fillStyle = '#4a4a8a'; g.fillRect(X, y - 2, W / 10 + 1, 1); g.fillStyle = cols[i % 4]; g.fillRect(X, y, 3, 4); g.fillRect(X - 1, y + 1, 5, 2); } return c;
      }), 0, 0);
      const wh = Math.min(48, f - top - 64), wy = f - 44 - wh, s = win(x, W - 62, wy, 46, wh, now, t, '#8a6a9e'); s.pane = [W - 62, wy, 46, wh]; spot.window = [W - 66, wy, 56, wh];
      const py = f - 88; if (py > top + 16) { const po = D('poster', S); box(x, 14, py, 28, 34, po[3]); x.drawImage(ART.icon(po[2]), 19, py + 6); x.fillStyle = po[2] === 'star' ? '#ffd84a' : dk(po[3], .2); for (const [a, b] of [[18, 26], [36, 5], [33, 28], [24, 30]]) x.fillRect(14 + a - 8, py + b, 1, 1); }
      shade(x, W - 23, f + 5, 16); box(x, W - 36, f - 24, 26, 28, '#c07a4a'); x.fillStyle = '#7a4c34'; x.fillRect(W - 35, f - 11, 24, 1); x.fillStyle = '#f3d08a'; x.fillRect(W - 25, f - 18, 4, 2); x.fillRect(W - 25, f - 5, 4, 2);
      spot.chart = null; if (S.pet && f - 86 > top + 8) { const X = 48, Y = f - 84, h = 76, at = c => Math.round(Y + h - 2 - c * 1.75); spot.chart = [X - 2, Y - 8, 14, h + 8];   // how tall it was, and when
        box(x, X, Y, 10, h, '#ffe6a8'); x.fillStyle = '#e0605e'; x.fillRect(X, Y, 10, 3); for (let c = 0; c <= 40; c += 4) { x.fillStyle = '#b98a4a'; x.fillRect(X, at(c), c % 20 ? 3 : 6, 1); }
        const st = ['baby', 'child', 'teen', 'adult', 'elder'], n = st.indexOf(S.pet.stage); for (let i = 0; i <= n; i++) { x.fillStyle = ['#ff8aa5', '#2bb3a3', '#5b7be0', '#b04fa8', '#8a6a4a'][i]; x.fillRect(X + 3, at(SIM.tall(S.pet, i < n ? st[i] : null)), 7, 1); } }
      x.drawImage(lampArt(used('lamp', S), S.light), W - 36, f - 54); spot.lamp = [W - 42, f - 58, 38, 32];
      shade(x, 66, bedY() + 22, 58); x.drawImage(bedFrame(used('bed', S)), 6, bedY() - 46); if (!S.pet?.asleep && !(MOMENTS.hidden() && MOMENTS.peek())) NOOK.empty(x, S); spot.bed = [8, bedY() - 40, 118, 60]; return s;
    },
    garden(x, S, now, t) {
      const { W, H, floor: f, bottom } = V, s = sky(x, 0, 0, W, f + 4, now, t, V.top), sd = s.h > 6 && s.h < 20, sk = sd ? (s.h - 6) / 14 : ((s.h + 4) % 24) / 10, n = s.dark * .7, wt = s.wx.season === 'winter', au = s.wx.season === 'autumn', G = c => mix(c, '#1a2350', n);
      x.drawImage(cached(['gar', W, H, f, bottom, n.toFixed(2), s.wx.season, S.use.fence].join(), () => {
        const c = cvs(W, H), g = c.getContext('2d'), hill = (y, a, q, p, col) => { g.fillStyle = G(col); for (let i = 0; i < W; i++) { const v = y + Math.sin(i * q + p) * a + Math.sin(i * q * 2.7 + p) * a * .3 | 0; g.fillRect(i, v, 1, H - v); } };
        hill(f - 26, 9, .035, 1, wt ? '#b9cfe0' : '#8fc3a8'); hill(f - 12, 6, .05, 3, wt ? '#d3e2ec' : au ? '#c9b25c' : '#77b574'); 
        // Far trees and hedges, softer the further away they are.
        const dim = (im, X, Y, far) => { const k = cvs(im.width, im.height), q = k.getContext('2d'); q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; if (far) { q.globalAlpha = far; q.fillStyle = mix(s.low, '#8fc3a8', .4); q.fillRect(0, 0, 999, 999); } q.globalAlpha = n; q.fillStyle = '#1a2350'; q.fillRect(0, 0, 999, 999); g.drawImage(k, X | 0, Y | 0); }, LF = wt ? C.white : au ? C.orange : C.green, L2 = wt ? C.white : au ? C.yellow : C.leaf;
        const far = air('far' + s.wx.season, 40, 40, B => { B.l(20, 38, 20, 24, 2, C.brown); B.e(20, 17, 13, 14, LF); B.e(11, 22, 8, 8, LF, { sep: false }); B.e(29, 22, 8, 8, LF, { sep: false }); }), fir = air('fir' + s.wx.season, 30, 46, B => { for (let i = 0; i < 4; i++) B.p([[15, 2 + i * 9], [25 - (3 - i) * 2, 16 + i * 9], [5 + (3 - i) * 2, 16 + i * 9]], wt ? C.white : C.leaf, { sep: i > 0 }); });
        for (const [X, Y, k, a] of [[.42, 50, 0, .5], [.56, 56, 1, .55], [.66, 54, 1, .5], [.8, 50, 0, .45], [.95, 53, 0, .5]]) dim(k ? fir : far, W * X - 15, f - Y, a);
        const gr = wt ? '#edf4f8' : au ? '#b7b257' : '#86c85c'; g.fillStyle = G(gr); g.fillRect(0, f, W, H - f); g.fillStyle = G(lt(gr, .3)); g.fillRect(0, f, W, 1); for (let y = f + 1, i = 0; y < H; y += 9 + i * 2, i++) { g.fillStyle = G(i % 2 ? lt(gr, .1) : dk(gr, .045)); g.fillRect(0, y, W, 9 + i * 2); } for (let i = 0; i < 26; i++) { g.fillStyle = G(dk(gr, .16)); g.fillRect(i * W / 26 | 0, f + 1, 4, 2 + i % 3); }
        for (let i = 0; i < 90; i++) { const X = SIM.hash01('gx' + i) * W | 0, y = f + 3 + SIM.hash01('gy' + i) * (H - f) | 0; g.fillStyle = G(i % 3 ? dk(gr, .14) : lt(gr, .3)); g.fillRect(X, y, 2, 1); g.fillRect(X + 1, y - 1, 1, 1); if (i % 11 === 0 && !wt) { g.fillStyle = G(['#fff', '#ffd84a', '#ff9ec0'][i % 3]); g.fillRect(X, y - 2, 2, 2); } }
        const fe = D('fence', S), rb = i => fe[2] === 'rainbow' ? RAINBOW[i % 6] : fe[2]; for (let X = -3, i = 0; X < W; X += 12, i++) { g.fillStyle = G(dk(rb(i), .6)); g.fillRect(X - 1, f - 19, 9, 22); g.fillStyle = G(rb(i)); g.fillRect(X, f - 18, 7, 20); g.fillRect(X + 2, f - 20, 3, 2); g.fillStyle = G(fe[3]); g.fillRect(X + 6, f - 18, 1, 20); } g.fillStyle = G(fe[2] === 'rainbow' ? '#f7ead2' : fe[2]); g.fillRect(0, f - 13, W, 3); g.fillRect(0, f - 5, W, 3); g.fillStyle = G(fe[3]); g.fillRect(0, f - 10, W, 1); g.fillRect(0, f - 2, W, 1);
        // A flower bed along the fence, and stepping stones in the grass.
        const bed = i => pb('bed-fl' + i + s.wx.season, 30, 22, B => { for (const [a, b, q] of [[7, 15, 6], [16, 13, 8], [24, 16, 5]]) B.e(a, b, q, q * .8, i % 2 ? L2 : LF, { sep: false }); if (!wt) for (const [a, b, k] of [[6, 12, 0], [12, 15, 1], [17, 8, 2], [21, 13, 0], [25, 15, 1]]) { const K = [C.pink, C.yellow, C.white, C.purple][(i + k) % 4]; B.e(a, b, 2, 2, K, { sep: false }); B.dot(a, b, C.gold[3]); } });
        for (const [i, X] of [[0, .36], [1, .5], [2, .7], [3, .88]]) dim(bed(i), W * X - 8, f - 13, 0);
        for (const [a, b, q] of [[.55, 12, 7], [.63, 19, 9], [.52, 27, 10]]) { g.fillStyle = G(dk(gr, .3)); g.beginPath(); g.ellipse(W * a | 0, f + b + 1, q + 1, q * .42 + 1, 0, 0, 7); g.fill(); g.fillStyle = G('#cfc7cf'); g.beginPath(); g.ellipse(W * a | 0, f + b, q, q * .42, 0, 0, 7); g.fill(); g.fillStyle = G('#e6e0e6'); g.fillRect((W * a | 0) - q / 2, f + b - 2, q, 1); } return c;
      }), 0, 0);
      if (s.wx.sky === 'clear' || s.wx.sky === 'cloudy') spot.sun = [Math.round(W * (.12 + sk * .76)), Math.round(V.top + (f + 4 - V.top) * (.5 - Math.sin(sk * Math.PI) * .32)), sd];
      shade(x, 20, f + 13, 26, .18 * (1 - s.dark * .5)); x.save(); x.filter = 'none'; const tree = pb('tree' + s.wx.season + (n > .4), 74, 92, B => { const R = n > .4 ? ART.ramp(150, 30, 26) : wt ? C.white : au ? C.orange : s.wx.season === 'spring' ? C.pink : C.green; B.l(36, 90, 36, 52, 6, C.brown, 4.5); B.l(36, 60, 50, 46, 3, C.brown); B.e(20, 40, 17, 15, R); B.e(54, 42, 16, 14, R); B.e(37, 26, 22, 20, R); for (const [a, b] of [[24, 38], [50, 30], [38, 18], [56, 44]]) if (!wt && s.wx.season === 'summer') B.e(a, b, 2.6, 2.6, C.red); }); x.drawImage(tree, -16 + jig('tree'), f - 78); x.restore();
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
  function room(x, name, S, now, t) { for (const k in spot) delete spot[k]; const s = ROOMS[name](x, S, now, t); if (name !== 'garden') glow(x, S, s, t); return s; }
  // Daylight: it falls in through the window, lies on the floor and makes the dust dance. The corners stay a little darker.
  function glow(x, S, s, t) {
    const { W, H, floor: f, top } = V; x.drawImage(cached(['glow', W, H, f, top].join(), () => { const c = cvs(W, H), g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, f); a.addColorStop(0, 'rgba(74,38,92,.2)'); a.addColorStop(.45, 'rgba(74,38,92,0)'); g.fillStyle = a; g.fillRect(0, 0, W, f); const b = g.createRadialGradient(W / 2, V.ground - 12, 10, W / 2, V.ground - 12, W * .78); b.addColorStop(0, 'rgba(255,246,214,.24)'); b.addColorStop(.55, 'rgba(255,246,214,0)'); b.addColorStop(1, 'rgba(74,38,92,.16)'); g.fillStyle = b; g.fillRect(0, f, W, H - f); return c; }), 0, 0);
    const k = (1 - Math.min(1, s.dark * 1.6)) * (s.wx.sky === 'clear' ? 1 : s.wx.sky === 'cloudy' ? .45 : 0); if (!s.pane || k < .05 || !S.light) return; const [X, Y, w, h] = s.pane, d = X < W / 2 ? 1 : -1, y0 = Y + h + 9, y1 = Math.min(V.bottom, f + 46);
    x.fillStyle = '#fff4c2'; x.globalAlpha = .1 * k; for (let y = y0; y < y1; y++) x.fillRect(Math.round(X + d * (y - Y - h) * .42), y, w, 1);
    x.globalAlpha = .2 * k; for (let y = f + 7; y < y1; y++) { const q = Math.round(X + d * (y - Y - h) * .42), m = (y - f - 7) / (y1 - f - 7); if (m > .46 && m < .54) continue; x.fillRect(q + 2, y, (w >> 1) - 4, 1); x.fillRect(q + (w >> 1) + 2, y, (w >> 1) - 4, 1); }
    x.fillStyle = '#ffffff'; for (let i = 0; i < 7; i++) { const a = SIM.hash01('du' + i), y = y0 + ((a * 97 + t * (2 + a * 3)) % (y1 - y0)); x.globalAlpha = (.25 + Math.sin(t * 1.3 + i * 2) * .25) * k; x.fillRect(Math.round(X + d * (y - Y - h) * .42 + SIM.hash01('dv' + i) * w + Math.sin(t * .5 + i) * 3), Math.round(y), 1, 1); } x.globalAlpha = 1;
  }
  // A line of soft trees on the horizon, sliding past slower than everything near by.
  function woods(x, y, cam, col, seed = 0) { const k = cached('woods' + col, () => { const c = cvs(200, 46), g = c.getContext('2d'), R = [-.16, -.1, -.04, 0, .1, .18].map(v => hex2(v < 0 ? dk(col, -v) : lt(col, v))), o = { sep: false }, B = new PB(200, 46); for (let i = 0; i < 9; i++) { const X = 12 + i * 22 + SIM.hash01('wd' + i) * 8, q = 9 + SIM.hash01('we' + i) * 5; if (i % 4 === 2) for (let j = 0; j < 4; j++) B.p([[X, 4 + j * 9], [X + 5 + j * 2, 16 + j * 9], [X - 5 - j * 2, 16 + j * 9]], R, o); else { B.e(X, 40 - q, q, q, R, o); B.e(X - q * .7, 44 - q * .6, q * .7, q * .6, R, o); B.e(X + q * .7, 44 - q * .6, q * .7, q * .6, R, o); } } g.drawImage(B.canvas(), 0, 0); return c; }); for (let X = -((Math.round(cam) + seed * 60) % 200 + 200) % 200; X < V.W; X += 200) x.drawImage(k, X, y - 42); }
  const hex2 = c => { const m = /(\d+)\D+(\d+)\D+(\d+)/.exec(c); return ART.hex(m && c[0] !== '#' ? '#' + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, '0')).join('') : c); };
  // The rounded white panel that words are spoken in.
  function bub(x, X, Y, w, h) { const q = (c, a, b, W, H) => { x.fillStyle = c; x.fillRect(X + a, Y + b, W, H); }; q('rgba(42,26,74,.22)', 2, 3, w - 4, h); q('#8d6fa5', 3, 0, w - 6, h); q('#8d6fa5', 0, 3, w, h - 6); q('#8d6fa5', 1, 1, w - 2, h - 2); q('#ffffff', 3, 1, w - 6, h - 2); q('#ffffff', 1, 3, w - 2, h - 6); q('#ffffff', 2, 2, w - 4, h - 4); }
  function bar(x, X, Y, w, h) { x.fillStyle = '#8d6fa5'; x.fillRect(X - 1, Y - 2, w + 2, h + 4); x.fillRect(X - 2, Y - 1, w + 4, h + 2); x.fillStyle = '#fff3dc'; x.fillRect(X, Y - 1, w, h + 2); x.fillRect(X - 1, Y, w + 2, h); }
  // A round callout for anything that wants you: white rim, soft colour, a little tail.
  function tag(x, X, Y, col, left = false) { X |= 0; Y |= 0; const q = (c, a, b, w, h) => { x.fillStyle = c; x.fillRect(X + a, Y + b, w, h); }; for (const [c, o, y] of [['rgba(42,26,74,.28)', 0, 2], [dk(col, .5), 0, 0]]) { q(c, 3, y, 18, 24); q(c, 1, y + 1, 22, 22); q(c, 0, y + 3, 24, 18); } q('#ffffff', 3, 1, 18, 22); q('#ffffff', 1, 3, 22, 18); q('#ffffff', 2, 2, 20, 20); q(col, 4, 3, 16, 18); q(col, 3, 4, 18, 16); q(lt(col, .5), 5, 4, 14, 2); const a = left ? 3 : 16; q(dk(col, .5), a, 24, 5, 2); q(dk(col, .5), a + 1, 26, 3, 1); q('#ffffff', a + 1, 22, 3, 3); }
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
  function particles(x, dt) { for (const p of P) { p.t += dt; p.vy += p.g * dt; p.x += (p.vx + (p.g ? 0 : Math.sin(p.t * 5 + p.s) * 6)) * dt; p.y += p.vy * dt; if (p.t > p.d * .75 && ((p.t * 20) & 1)) continue; const m = SHAPE[p.kind], X = Math.round(p.x - m[0].length / 2), Y = Math.round(p.y - m.length / 2); if (['heart', 'note', 'z', 'q', 'anger'].includes(p.kind)) { x.fillStyle = p.c === '#ffffff' ? '#5b3f78' : dk(p.c, .72); m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') x.fillRect(X + i - 1, Y + j - 1, 3, 3); }); } x.fillStyle = p.c; m.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') x.fillRect(X + i, Y + j, 1, 1); }); } P = P.filter(p => p.t < p.d); }

  globalThis.WORLD = { bar, woods, bub, air, shade, tag, D, used, sample, bedFoot, dk, lt, pieceArt, rug, quilt, jog, dreamCloud, V, layout, room, light, sky, skyAt, puff, particles, spot, bedY, blanket, pb, mix, clearFx: () => { P = []; } };
})();
