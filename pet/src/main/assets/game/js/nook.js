// Snug places: tucked up in bed, and the spots it hides in. Each one has an inside and a front, so the Blipkin is really in there.
(() => {
  const C = ART.C, INK = '#2a1a38', pb = WORLD.pb, V = WORLD.V, P = () => G.S.pet, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, px = (c, x, y, w, h) => { cx.fillStyle = c; cx.fillRect(x | 0, y | 0, Math.max(0, Math.round(w)), h | 0); }, small = () => P().stage === 'baby' ? 0 : P().stage === 'child' ? 1 : 2;
  const coat = () => ART.palette(P().g, P().stage === 'elder').main;
  function paw(x, y) { const g = P().g; cx.drawImage(pb(`paw${g.id}-${g.coat}-${P().stage === 'elder'}-${small() > 0}`, 13, 10, B => { const q = small() ? 4 : 3; B.e(6, 5, q, q * .8, coat()); B.dot(5, 6, coat()[1]); B.dot(7, 6, coat()[1]); }), Math.round(x - 6), Math.round(y - 5)); }
  function shade(x, y, rx, ry, a = .22) { cx.fillStyle = `rgba(42,26,56,${a})`; cx.beginPath(); cx.ellipse(x | 0, y | 0, rx, ry, 0, 0, 7); cx.fill(); }
  function part(x, y, w, h, f) { cx.save(); cx.beginPath(); cx.rect(x | 0, y | 0, w | 0, h | 0); cx.clip(); f(); cx.restore(); }

  // ---- the bed: it lies on its side, head on the pillow, and the quilt follows its own shape ----
  const HX = 46, PX = 24, OY = 34, base = () => WORLD.bedY() - 4;
  const flat = (k = G.S.use.quilt) => lump(k, 0, 0, 0, 0);
  // n: where the quilt starts (its neck), f: where its feet are, w: half as wide as it is, b: 0..2 how far the breath is in
  const lump = (k, n, f, w, b) => pb(`q${k}-${n}-${f}-${w}-${b}`, 122, 58 + OY, B => {
    const [, , a, d] = DATA.DECOR.quilt[k] || DATA.DECOR.quilt.red, Q = C[a], y0 = OY + 28;
    if (w) { const h = w * 1.34 + 1 + b * .7, m = (n + f) / 2, r = (f - n) / 2; B.e(m + 6, y0 + 1, r + 5, h * .76, Q, { n: 2.6 }); B.e(m - r * .2, y0 + 1, r * .8, h, Q, { n: 3, sep: false }); if (w > 10) B.e(f - 1, y0 + 1, 8, h * .82, Q, { sep: false, n: 2.2 });   // shoulder, legs, feet
      for (let i = 0; i < w * .8; i++) { B.dot(m + r * .34 + i * .3 | 0, y0 - h * .74 + i | 0, Q[2]); if (i < w * .5) B.dot(n + 13 + i, y0 - h * .55 + i * .45 | 0, Q[2]); }
      for (let X = n + 14, j = 0; X < f - 3; X += 13, j++) { const Y = Math.round(y0 - h * (j % 2 ? .3 : .62)); if (w > 10) for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (u * u + v * v < 6) B.dot(X + u, Y + v, C[d][4]); } }
    B.e(63, OY + 40, 43, 15, Q, { n: 4.6, ...(w ? { sep: false } : {}) }); if (w) for (let X = 30; X < 100; X++) B.dot(X, OY + 27 + (Math.sin(X * .5) > .6 ? 1 : 0), Q[1]);
    for (let i = 0; i < 12; i++) { const X = 26 + i % 6 * 13 + (i > 5 ? 7 : 0), Y = OY + (i > 5 ? 48 : 38); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (u * u + v * v < 6) B.dot(X + u, Y + v, C[d][4]); }
    if (w) { const h = w * 1.34 + b * .7; B.l(n + 5, y0 - h * .86, n + 2, y0 - h * .5, 2.2, C.cream); B.l(n + 2, y0 - h * .5, n + 1, y0, 2.4, C.cream); B.e((20 + n) / 2, y0 + 1, (n - 20) / 2 + 3, 3.2, C.cream, { n: 4 }); } else B.e(63, OY + 25, 42, 4, C.cream, { n: 4 });
  });
  const lay = (art, dx = 0) => part(6, 0, 107, V.H, () => cx.drawImage(art, 6 + Math.round(dx), WORLD.bedY() - 32 - OY));
  const foot = (x = cx, S = G.S) => x.drawImage(WORLD.bedFoot(WORLD.used('bed', S)), 106, WORLD.bedY() - 23);
  function empty(x, S) { x.drawImage(flat(S.use.quilt), 6, WORLD.bedY() - 32 - OY); foot(x, S); }
  const pillow = () => cx.drawImage(pb('pillow', 40, 20, B => { B.e(19, 10, 17, 7.4, C.white, { n: 2.8 }); B.l(8, 13, 16, 15, .6, C.white[2]); }), 19, base() - 9);
  // Half of how wide the body is just under the chin.
  const wide = r => { const D = r.cv.d, W = ART.W; let m = 0; for (const y of [r.mouthY + 2, r.mouthY + 6]) { const o = Math.min(ART.H - 1, Math.round(y)) * W; let l = 0, h = W - 1; while (l < W && !D[o + l]) l++; while (h > l && !D[o + h]) h--; m = Math.max(m, (h - l) / 2); } return Math.max(8, Math.min(20, Math.round(m))); };
  let gauge = {};
  function abed(pose, out, b) {
    const p = P(), key = p.species + p.stage + p.g.id; if (gauge.k !== key) { const r = ART.pet(p.species, p.g, { stage: p.stage, arms: 'down' }); gauge = { k: key, w: wide(r), n: Math.round(r.mouthY + (small() ? 5 : 4) - r.top), len: Math.min(ART.GROUND - r.top, 78), top: r.top }; }
    const q = gauge, neck = PX + q.n, y = base() - q.w, X = PX - q.top + (1 - out) * (q.n + 5); if (out > .02) shade(PX + 12, base() - 1, 14, 4, .14); pillow();
    const r = ART.pet(p.species, p.g, { stage: p.stage, arms: 'down', ...pose }), im = r.cv.canvas(), edge = v => neck + 2 - Math.round(8 * Math.min(1.1, Math.abs(v) / q.w) ** 2);   // rounded off under the chin
    cx.save(); cx.beginPath(); for (let v = -44; v < 40; v++) cx.rect(0, Math.round(y) + v, edge(v), 1); cx.clip(); cx.translate(Math.round(X), Math.round(y)); cx.rotate(-Math.PI / 2); cx.scale(-1, 1); cx.drawImage(im, -40, 0); cx.restore();
    for (let v = -q.w; v <= q.w; v++) if (r.cv.d[Math.round(edge(v) - 1 - X) * ART.W + 40 + v]) px(INK, edge(v) - 1, Math.round(y) + v, 1, 1);
    lay(lump(G.S.use.quilt, neck - 5, small() ? 94 : 74, q.w, b)); foot(); return { top: y - q.w - 4, x: PX + q.n * .5, neck, y };
  }
  let last = { x: 0, t: -9 }, inAt = -9, asleep = false, from = 0;
  function up() { asleep = false; last = { x: A.x, t: G.t }; }
  function sleep() {
    const p = P(); if (!asleep) { asleep = true; if (G.t - last.t < .6) { inAt = G.t; from = last.x; } else inAt = -9; } const t = G.t - inAt, H = HX + 18;
    if (t < .75) {   // hops in
      cx.drawImage(flat(), 6, WORLD.bedY() - 32 - OY); foot(); const k = ease(t / .75), x = from + (H - from) * k, y = V.ground + (WORLD.bedY() + 2 - V.ground) * k - Math.sin(k * Math.PI) * 26; stamp(ART.pet(p.species, p.g, { stage: p.stage, eye: 'happy', arms: 'up', mouth: 'smile', dir: from > H ? -1 : 1 }), x, y); return false;
    }
    const k = ease((t - .75) / .7), br = Math.sin(G.t * 1.7), h = abed({ eye: k < 1 ? 'sleepy' : 'closed', mouth: k < 1 ? 'smile' : br > .75 ? 'o' : 'flat' }, k, br > .5 ? 2 : br > -.4 ? 1 : 0);
    if (k > .9) paw(h.neck - 3, base() - (small() ? 5 : 3) - (br > .5 ? 1 : 0)); G.petX = h.x; G.petTop = h.top; return t > 2;
  }
  // The other way round: it scrambles out of bed instead of appearing in the middle of the room.
  function rise(act) { asleep = false; if (G.room !== 'bedroom' || G.game || G.cine) { A.x = V.W / 2; return react(act); } A.x = HX + 6; ACTOR.go(V.W / 2 + 8, act, { busy: true }); }

  // ---- hiding places. k: how far it is open or dares to peek, 0 to 1. The same place looks the same from outside whether it is in there or not ----
  let has = true, wob = 0;
  const peep = (o = {}) => ({ stage: P().stage, hat: SIM.outfit(G.S), eye: 'wide', mouth: 'cat', wag: G.t * 5, ...o }), giggle = () => wob > 0 ? Math.round(Math.sin(G.t * 30) * wob * 1.8) : 0;
  const eyes = (x, y) => { if (G.t % 2.7 > .16) for (const s of [-4, 3]) { px('#fff6c8', x + s, y, 3, 4); px(INK, x + s + 1, y + 1, 1, 2); } };
  const SPOTS = {
    living: { at: () => [V.W - 37, V.floor - 12], draw(k) {   // inside the cabinet, between its two doors
      const x = V.W - 62, y = V.floor - 24, w = 50, h = 30, o = k < .02 ? 0 : .22 + ease(k) * .78, d = Math.round(24 * (1 - o * .8)), j = giggle(), col = WORLD.D('cabinet', G.S)[2]; px(INK, x - 1 + j, y - 1, w + 2, h + 2); px('#3a2433', x + j, y, w, h); px('#53343d', x + 2 + j, y + 2, w - 4, 2);
      part(x + d, y + 1, w - d * 2, h - 2, () => { if (!has) { for (const [a, b] of [[6, 4], [10, 7], [14, 9]]) px('#8a7a88', x + d + a, y + 2, 1, b); px('#e8604c', x + 21, y + h - 9, 5, 4); px('#e8604c', x + 21, y + h - 6, 10, 3); } else if (k > .06) { const r = ART.pet(P().species, P().g, peep({ sit: 1 })); stamp(r, x + 25, y + h - 11 - r.hy + ART.GROUND + (1 - ease(k)) * 6 + (small() ? 0 : 3)); px(`rgba(42,26,56,${(.5 * (1 - k)).toFixed(2)})`, x, y, w, h); } else eyes(x + 25 + j, y + 13); });
      for (const s of [0, 1]) { const X = (s ? x + w - d : x) + j; px(INK, X - 1, y - 1, d + 2, h + 2); px(col, X, y, d, h); px(WORLD.lt(col, .2), X, y, d, 2); px(WORLD.dk(col, .4), s ? X : X + d - 1, y, 1, h); px('#f3d08a', s ? X + 2 : X + d - 4, y + 14, 2, 3); }
      px(INK, x - 1 + j, y + h - 3, w + 2, 4); px(WORLD.dk(col, .15), x + j, y + h - 2, w, 2); if (has && k > .5 && small()) { paw(x + 15, y + h - 3); paw(x + 35, y + h - 3); }
    } },
    kitchen: { at: () => [V.W - 27, V.floor - 26], draw(k) {   // caught in the fridge, light on, mouth full
      const x = V.W - 45, y = V.floor - 57, w = 36, h = 56, o = k < .02 ? 0 : .12 + ease(k) * .88, d = Math.round(w * (1 - o) + 5 * o), j = giggle(), col = WORLD.D('fridge', G.S)[2]; px(INK, x - 1, y - 1, w + 2, h + 2); px('#e9f4f2', x, y, w, h); px('#ffffff', x + 2, y + 2, w - 4, 3); px('#b7d3d2', x, y + 14, w, 2); px('#e0605e', x + 4, y + 8, 5, 6); px('#ffc145', x + 11, y + 10, 7, 4); px('#6fae62', x + 21, y + 7, 4, 7); px('#cfe3e2', x, y + h - 4, w, 4);
      part(x, y, w - d, h, () => { const n = G.t * 5 % 2 > 1; if (has) stamp(ART.pet(P().species, P().g, peep({ sit: 1, mouth: k > .7 ? 'o' : n ? 'chew' : 'cat', lx: -1 })), x + 15 + j, y + h - 2); });
      const X = x + w - d + j; px(INK, X - 1, y - 1, d + 2, h + 2); px(o > .5 ? WORLD.dk(col, .2) : col, X, y, d, h); px(WORLD.lt(col, .3), X, y, Math.min(d, 2), h); if (d > 12) px('#e8f6f2', X + 4, y + 5, 2, 22);
      cx.globalAlpha = .13 * o; cx.fillStyle = '#ffffff'; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + w - d, y); cx.lineTo(x + w - d - 8, V.floor + 26); cx.lineTo(x - 34, V.floor + 26); cx.fill(); cx.globalAlpha = 1;
    } },
    bedroom: { at: () => [HX + 14, WORLD.bedY() - 16], draw(k) {   // a giggling lump under the quilt
const j = giggle(), e = ease(k); if (!has && k > .2) { pillow(); for (const [a, b] of [[62, 0], [84, 2], [72, -10]]) cx.drawImage(pb('spare', 34, 18, B => B.e(16, 9, 14, 6.4, C.pink, { n: 2.8 })), a - 16, base() - 14 + b); cx.drawImage(flat(), 0, 60, 122, 32, 6, WORLD.bedY() - 6, 122, 32); foot(); return; } cx.save(); cx.translate(j, 0); const h = abed(peep({ hat: null }), has ? e : 0, wob > 0 ? 2 : 0); cx.restore(); if (has && e > .6) paw(h.neck - 3, base() - 5);
    } },
    bath: { at: () => [40, V.floor - 45], draw(k) {   // up to the ears in the tub
      const y = V.floor - 29, e = ease(k), X = 40; if (has) part(0, 0, V.W, y, () => { const r = ART.pet(P().species, P().g, peep({ hat: null, suds: 30 })); stamp(r, X, y - Math.min(r.mouthY + 6, ART.GROUND) + ART.GROUND + (1 - e) * (small() ? 32 : 18) + Math.sin(G.t * 2)); });
      cx.drawImage(pb('foam', 86, 16, B => { for (let i = 0; i < 13; i++) B.e(7 + i * 6, 9 - (i * 7 % 4), 4.5 + i % 3, 4 + i % 2, C.white, { tone: i % 3 ? 5 : 4 }); }), 3 + giggle(), y - 9 + (has ? 0 : e * 5) + (Math.sin(G.t * 2.4) > 0 ? 1 : 0)); if (has && e > .5) { paw(X - 13, y + 2); paw(X + 13, y + 2); } if (Math.random() < .03) WORLD.puff('bub', 14 + Math.random() * 60, y - 6, 1);
    } },
    garden: { at: () => [V.W * .7, V.floor - 6], draw(k) {   // in a bush that was not there this morning
      const X = V.W * .7 | 0, y = V.floor + 22, e = ease(k), j = giggle() + (has ? 0 : Math.round(Math.sin(G.t * 26) * e)); shade(X, y, 33, 5); if (has) part(0, 0, V.W, y - 3, () => { const r = ART.pet(P().species, P().g, peep({ hat: null })); stamp(r, X, y - 29 - Math.min(r.mouthY + 5, ART.GROUND) + ART.GROUND + (1 - e) * (small() ? 40 : 24)); if (e > .3) { const T = y - 29 - Math.min(r.mouthY + 5, ART.GROUND) + r.top + (1 - e) * 40; px(INK, X - 4, T - 4, 9, 5); px('#7cc35f', X - 3, T - 3, 7, 3); } });
      cx.drawImage(pb('bush', 72, 46, B => { for (const [a, b, q] of [[14, 30, 12], [58, 30, 12], [36, 30, 16], [25, 21, 11], [47, 21, 11], [36, 18, 9]]) B.e(a, b, q, q * .92, C.green, { sep: false }); for (const [a, b] of [[17, 27], [30, 19], [45, 24], [57, 31], [36, 33], [24, 36], [48, 37]]) { B.dot(a, b, C.green[1]); B.dot(a + 1, b + 1, C.green[1]); B.dot(a + 2, b, C.green[1]); } for (const [a, b] of [[21, 23], [52, 26], [38, 27], [29, 34]]) B.e(a, b, 2, 2, C.pink, { sep: false, tone: 4 }); }), X - 36 + j, y - 42); if (has && e > .5) { paw(X - 14, y - 27); paw(X + 14, y - 27); }
    } },
  };
  // Things with a lid, or something to crouch behind. Used about the house and out in the street.
  const TUB = {
    carton: { w: 50, h: 32, lid: B => { B.box(2, 3, 50, 4, C.tan[4]); B.box(2, 6, 50, 1, C.tan[2]); B.box(24, 3, 6, 4, C.cream[4]); }, f: B => { B.box(2, 4, 50, 31, C.tan[3]); B.box(2, 4, 50, 3, C.tan[1]); B.box(2, 30, 50, 5, C.tan[2]); B.box(24, 7, 6, 10, C.cream[4]); B.l(38, 27, 38, 17, .8, C.brown); B.l(35, 20, 38, 16, .8, C.brown); B.l(41, 20, 38, 16, .8, C.brown); } },
    pot: { w: 50, h: 32, lid: B => { B.e(27, 5, 24, 3.4, C.grey); B.e(27, 1.5, 3, 2.4, C.red); }, f: B => { B.e(27, 19, 24, 16, C.grey, { n: 6 }); B.box(5, 5, 44, 2, C.grey[1]); B.box(1, 13, 4, 7, C.dark[2]); B.box(49, 13, 4, 7, C.dark[2]); for (let i = 0; i < 40; i++) B.dot(7 + i, 27, C.red[3]); } },
    basket: { w: 50, h: 34, lid: B => { B.e(27, 5, 25, 3.6, C.tan); B.box(23, 0, 8, 3, C.brown[2]); }, f: B => { B.p([[2, 4], [52, 4], [47, 36], [7, 36]], C.tan); for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) if ((i + r) % 2) B.box(7 + i * 5 - (r > 3 ? 0 : 1), 8 + r * 5, 3, 2, C.brown[3]); B.box(2, 4, 50, 3, C.brown[3]); } },
    chest: { w: 50, h: 30, lid: B => { B.e(27, 6, 25, 5.4, C.blue, { n: 4 }); B.box(24, 5, 6, 6, C.gold[3]); }, f: B => { B.box(2, 4, 50, 29, C.blue[3]); B.box(2, 4, 50, 3, C.blue[1]); B.box(6, 4, 4, 29, C.gold[3]); B.box(44, 4, 4, 29, C.gold[3]); B.e(27, 19, 6, 6, C.yellow, { sep: false }); B.box(2, 29, 50, 4, C.blue[2]); } },
    barrel: { w: 46, h: 38, lid: B => { B.e(25, 5, 21, 3.6, C.tan); B.box(12, 4, 26, 1, C.brown[3]); }, f: B => { B.e(25, 21, 23, 20, C.brown, { n: 4 }); for (const X of [13, 21, 29, 37]) B.box(X, 6, 1, 31, C.brown[1]); B.box(4, 11, 42, 3, C.grey[2]); B.box(4, 29, 42, 3, C.grey[2]); } },
    sacks: { w: 60, h: 34, f: B => { for (const [X, Y, c] of [[16, 0, C.tan], [48, 0, C.tan], [32, -1, C.cream]]) { B.e(X, Y + 6, 7, 4, c); B.e(X, Y + 24, 14, 14, c, { n: 3.4 }); B.box(X - 6, Y + 9, 13, 2, C.brown[2]); B.box(X - 6, Y + 21, 13, 9, C.cream[4]); B.l(X, Y + 28, X, Y + 23, .5, C.brown); B.l(X - 3, Y + 25, X, Y + 27, .5, C.brown); B.l(X + 3, Y + 25, X, Y + 27, .5, C.brown); } } },
    crates: { w: 56, h: 36, f: B => { for (const [X, Y, w, h] of [[2, 14, 28, 24], [30, 14, 28, 24], [13, 2, 32, 14]]) { B.box(X, Y, w, h, C.brown[2]); for (let i = 0; i < h - 2; i += 6) B.box(X + 1, Y + 1 + i, w - 2, 4, C.tan[3]); B.box(X + 2, Y, 3, h, C.tan[2]); B.box(X + w - 5, Y, 3, h, C.tan[2]); } } },
    parcels: { w: 56, h: 36, f: B => { for (const [X, Y, w, h, k] of [[2, 18, 26, 20, 'tan'], [28, 12, 30, 26, 'pink'], [8, 3, 24, 16, 'blue']]) { B.box(X, Y, w, h, C[k][3]); B.box(X, Y, w, 2, C[k][4]); B.box(X, Y + h - 3, w, 3, C[k][2]); B.box(X + w / 2 - 2 | 0, Y, 3, h, C.cream[4]); B.box(X, Y + h / 2 - 1 | 0, w, 2, C.cream[4]); } } },
    shrub: { w: 62, h: 38, f: B => { for (const [a, b, q] of [[14, 27, 12], [50, 27, 12], [32, 26, 15], [22, 16, 11], [43, 16, 11]]) B.e(a, b, q, q * .9, C.leaf, { sep: false }); for (const [a, b] of [[15, 25], [28, 14], [40, 21], [51, 28], [31, 31]]) B.e(a, b, 2, 2, C.pink, { sep: false, tone: 4 }); } },
  };
  function tub(id, X, y, k = 0, who = false, w = 0) {
    const T = TUB[id], e = ease(k), j = w > 0 ? Math.round(Math.sin(G.t * 30) * w * 1.8) : 0, top = y - T.h, l = X - T.w / 2 - 2 + j | 0; let lift = e * 9; shade(X, y, T.w * .54, 4);
    if (who && k > .01) { const r = ART.pet(P().species, P().g, peep({ hat: null })), chin = Math.min(r.mouthY + 5, ART.GROUND), up = chin - r.top + 5; part(0, 0, V.W, top + 8, () => stamp(r, X + j, top + 5 - chin + ART.GROUND + (1 - e) * up)); lift = Math.max(lift, e * up - 6); }
    cx.drawImage(pb('tub-' + id, T.w + 4, T.h + 6, T.f), l, top - 2); if (who && e > .6) { paw(X - 13, top + 5); paw(X + 13, top + 5); } if (T.lid) cx.drawImage(pb('lid-' + id, T.w + 4, 13, T.lid), l + (who ? 0 : Math.round(e * 6)), top - 4 - Math.round(lift));
  }
  const MORE = { living: ['carton', .36, 24], kitchen: ['pot', .56, 30], bath: ['basket', .52, 34], bedroom: ['chest', .8, 38], garden: ['barrel', .24, 28] };
  const place = (r, i) => i ? { x: V.W * MORE[r][1] | 0, y: V.floor + MORE[r][2] } : null, at = (r, i = 0) => { const p = place(r, i); return p ? [p.x, p.y - 18] : SPOTS[r].at(); };
  function hide(r, i, k, who = true, w = 0) { const p = place(r, i); if (p) return tub(MORE[r][0], p.x, p.y, k, who, w); has = who; wob = w; SPOTS[r].draw(k); has = true; wob = 0; }
  globalThis.NOOK = { tub, hide, at, sleep, deep: () => asleep && G.t - inAt > 2, up, rise, empty, SPOTS };
})();
