// Snug places: tucked up in bed, and the spots it hides in. Each one has an inside and a front, so the Blipkin is really in there.
(() => {
  const C = ART.C, INK = '#2a1a38', pb = WORLD.pb, V = WORLD.V, P = () => G.S.pet, ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); }, px = (c, x, y, w, h) => { cx.fillStyle = c; cx.fillRect(x | 0, y | 0, Math.max(0, Math.round(w)), h | 0); }, small = () => P().stage === 'baby' ? 0 : P().stage === 'child' ? 1 : 2;
  const coat = () => ART.palette(P().g, P().stage === 'elder').main;
  function paw(x, y) { const g = P().g; cx.drawImage(pb(`paw${g.id}-${g.coat}-${P().stage === 'elder'}-${small() > 0}`, 13, 10, B => { const q = small() ? 4 : 3; B.e(6, 5, q, q * .8, coat()); B.dot(5, 6, coat()[1]); B.dot(7, 6, coat()[1]); }), Math.round(x - 6), Math.round(y - 5)); }
  function shade(x, y, rx, ry, a = .22) { cx.fillStyle = `rgba(42,26,56,${a})`; cx.beginPath(); cx.ellipse(x | 0, y | 0, rx, ry, 0, 0, 7); cx.fill(); }
  function part(x, y, w, h, f) { cx.save(); cx.beginPath(); cx.rect(x | 0, y | 0, w | 0, h | 0); cx.clip(); f(); cx.restore(); }

  // ---- the bed ----
  const HEM = () => WORLD.bedY() - 7, HX = 46;
  // s: how big a lump is under it (0 none, 1 baby, 2 child, 3 grown), b: 0..2 how far the breath is in
  const quilt = (s, b, k = G.S.use.quilt) => pb(`q${k}-${s}-${b}`, 122, 58, B => {
    const [, , a, d] = DATA.DECOR.quilt[k] || DATA.DECOR.quilt.red, Q = C[a], id = B.e(63, 40, 43, 16, Q, { n: 4.6 });
    if (s) { const w = [0, 17, 24, 29][s], x = 44 + w * .75; B.e(x, 28, w, [0, 8, 11, 13][s] + b * .7, Q, { sep: false }); if (s > 1) { B.e(x + w * .95, 29, w * .55, 8 + b * .35, Q, { sep: false }); B.e(x + w * 1.55, 27, 6, 7, Q, { sep: false }); } B.box(24, 34, 78, 5, Q[3]); }
    for (let i = 0; i < 12; i++) { const X = 26 + i % 6 * 13 + (i > 5 ? 7 : 0), Y = i > 5 ? 49 : 40; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) if (u * u + v * v < 6) B.dot(X + u, Y + v, C[d][4]); }
    if (s) { for (let i = 0; i < 9; i++) B.dot(50 + i * 2, 33 + (i * i * .1 | 0), Q[1]); for (let i = 0; i < 7; i++) B.dot(28 + i, 47 - i, Q[2]); }   // folds
    if (s) { B.e(39, 27, 21, 4.5, C.cream, { n: 3 }); for (const X of [24, 32, 45, 53]) B.dot(X, 28, C.cream[2]); } else { B.e(63, 25, 42, 4, C.cream, { n: 4 }); }
  });
  // The head goes between: in front of its own body, behind the turned-down edge.
  const drawQuilt = (s, b, dx = 0, head) => { const y = WORLD.bedY() - 32, q = () => cx.drawImage(quilt(s, b), 6 + Math.round(dx), y); part(6, 0, 107, V.H, q); if (head) { head(); part(6, HEM() - 2, 107, 70, q); } foot(); };
  const foot = (x = cx, S = G.S) => x.drawImage(WORLD.bedFoot(WORLD.used('bed', S)), 106, WORLD.bedY() - 23);
  function empty(x, S) { x.drawImage(quilt(0, 0, S.use.quilt), 6, WORLD.bedY() - 32); foot(x, S); }
  let last = { x: 0, t: -9 }, inAt = -9, asleep = false, from = 0;
  function up() { asleep = false; last = { x: A.x, t: G.t }; }
  function headIn(pose, drop = 0, tilt = -.2, x = HX) {
    const p = P(), r = ART.pet(p.species, p.g, { stage: p.stage, sit: 1, arms: 'down', ...pose }), chin = Math.min(r.mouthY + (small() ? 6 : 5), ART.GROUND), y = HEM() + 1 - chin + ART.GROUND + drop, mid = y - ART.GROUND + r.hy;
    part(0, 0, V.W, HEM() + 4, () => { cx.translate(Math.round(x), Math.round(mid)); cx.rotate(tilt); cx.drawImage(r.cv.canvas(), -40, -Math.round(r.hy)); }); return { top: y - ART.GROUND + r.top, mid };
  }
  function sleep() {
    const p = P(), n = small() + 1; if (!asleep) { asleep = true; if (G.t - last.t < .6) { inAt = G.t; from = last.x; } else inAt = -9; } const t = G.t - inAt;
    if (t < .75) {   // hops in
      drawQuilt(0, 0, 0); const k = ease(t / .75), x = from + (HX - from) * k, y = V.ground + (WORLD.bedY() + 2 - V.ground) * k - Math.sin(k * Math.PI) * 26; stamp(ART.pet(p.species, p.g, { stage: p.stage, eye: 'happy', arms: 'up', mouth: 'smile', dir: from > HX ? -1 : 1 }), x, y); return false;
    }
    const k = ease((t - .75) / .8), turn = Math.floor((G.t + p.g.id % 9) / 17) % 3, br = Math.sin(G.t * 1.7), side = [-.22, -.22, .1][turn], since = (G.t + p.g.id % 9) % 17, roll = Math.min(1, since * 1.4), prev = [.1, -.22, -.22][turn], tilt = (prev + (side - prev) * ease(roll)) * k;
    shade(HX - 2, HEM() - 6, small() ? 17 : 12, 6, .16); let h; drawQuilt(n, br > .5 ? 2 : br > -.4 ? 1 : 0, (1 - k) * 46, () => { h = headIn({ eye: k < 1 ? 'sleepy' : 'closed', mouth: k < 1 ? 'smile' : br > .75 ? 'o' : 'flat', dir: turn === 2 ? .5 : 0 }, br > .2 ? 0 : 1, tilt); });
    if (k > .9) { const y = HEM() + 2 - (br > .5 ? 1 : 0); paw(HX - 10, y); if (small()) paw(HX + 9, y); } G.petX = HX; G.petTop = h.top; return t > 2;
  }
  // The other way round: it scrambles out of bed instead of appearing in the middle of the room.
  function rise(act) { asleep = false; if (G.room !== 'bedroom' || G.game || G.cine) { A.x = V.W / 2; return react(act); } A.x = HX + 6; ACTOR.go(V.W / 2 + 8, act, { busy: true }); }

  // ---- hiding places. k: how far it dares to peek, 0 to 1 ----
  const peep = (o = {}) => ({ stage: P().stage, hat: SIM.outfit(G.S), eye: 'wide', mouth: 'cat', wag: G.t * 5, ...o }), giggle = k => k < .1 ? Math.round(Math.sin(G.t * 30) * Math.max(0, Math.sin(G.t * 1.9) - .6) * 3) : 0;
  const eyes = (x, y) => { if (G.t % 2.7 > .16) for (const s of [-4, 3]) { px('#fff6c8', x + s, y, 3, 4); px(INK, x + s + 1, y + 1, 1, 2); } };
  const SPOTS = {
    living: { at: () => [V.W - 37, V.floor - 12], draw(k) {   // inside the cabinet, between its two doors
      const x = V.W - 62, y = V.floor - 24, w = 50, h = 30, o = .22 + ease(k) * .78, d = Math.round(24 * (1 - o * .8)), j = giggle(k), col = WORLD.D('cabinet', G.S)[2]; px(INK, x - 1 + j, y - 1, w + 2, h + 2); px('#3a2433', x + j, y, w, h); px('#53343d', x + 2 + j, y + 2, w - 4, 2);
      part(x + d, y + 1, w - d * 2, h - 2, () => { if (k > .06) { const r = ART.pet(P().species, P().g, peep({ sit: 1 })); stamp(r, x + 25, y + h - 11 - r.hy + ART.GROUND + (1 - ease(k)) * 6 + (small() ? 0 : 3)); px(`rgba(42,26,56,${(.5 * (1 - k)).toFixed(2)})`, x, y, w, h); } else eyes(x + 25 + j, y + 13); });
      for (const s of [0, 1]) { const X = (s ? x + w - d : x) + j; px(INK, X - 1, y - 1, d + 2, h + 2); px(col, X, y, d, h); px(WORLD.lt(col, .2), X, y, d, 2); px(WORLD.dk(col, .4), s ? X : X + d - 1, y, 1, h); px('#f3d08a', s ? X + 2 : X + d - 4, y + 14, 2, 3); }
      px(INK, x - 1 + j, y + h - 3, w + 2, 4); px(WORLD.dk(col, .15), x + j, y + h - 2, w, 2); if (k > .5 && small()) { paw(x + 15, y + h - 3); paw(x + 35, y + h - 3); }
    } },
    kitchen: { at: () => [V.W - 27, V.floor - 26], draw(k) {   // caught in the fridge, light on, mouth full
      const x = V.W - 45, y = V.floor - 57, w = 36, h = 56, o = .12 + ease(k) * .88, d = Math.round(w * (1 - o) + 5 * o), j = giggle(k), col = WORLD.D('fridge', G.S)[2]; px(INK, x - 1, y - 1, w + 2, h + 2); px('#e9f4f2', x, y, w, h); px('#ffffff', x + 2, y + 2, w - 4, 3); px('#b7d3d2', x, y + 14, w, 2); px('#e0605e', x + 4, y + 8, 5, 6); px('#ffc145', x + 11, y + 10, 7, 4); px('#6fae62', x + 21, y + 7, 4, 7); px('#cfe3e2', x, y + h - 4, w, 4);
      part(x, y, w - d, h, () => { const n = G.t * 5 % 2 > 1; stamp(ART.pet(P().species, P().g, peep({ sit: 1, mouth: k > .7 ? 'o' : n ? 'chew' : 'cat', lx: -1 })), x + 15 + j, y + h - 2); });
      const X = x + w - d + j; px(INK, X - 1, y - 1, d + 2, h + 2); px(o > .5 ? WORLD.dk(col, .2) : col, X, y, d, h); px(WORLD.lt(col, .3), X, y, Math.min(d, 2), h); if (d > 12) px('#e8f6f2', X + 4, y + 5, 2, 22);
      cx.globalAlpha = .13 * o; cx.fillStyle = '#ffffff'; cx.beginPath(); cx.moveTo(x, y); cx.lineTo(x + w - d, y); cx.lineTo(x + w - d - 8, V.floor + 26); cx.lineTo(x - 34, V.floor + 26); cx.fill(); cx.globalAlpha = 1;
    } },
    bedroom: { at: () => [HX + 8, WORLD.bedY() - 16], draw(k) {   // a giggling lump under the quilt
      const j = giggle(k), e = ease(k); drawQuilt(small() + 1, Math.sin(G.t * 5) > 0 ? 2 : 0, j, () => e > .02 && headIn(peep({ hat: null, ly: 0 }), (1 - e) * (small() ? 40 : 24) + 3, 0)); if (e > .5) { paw(HX - 11, HEM() + 1); paw(HX + 11, HEM() + 1); }
    } },
    bath: { at: () => [40, V.floor - 45], draw(k) {   // up to the ears in the tub
      const y = V.floor - 29, e = ease(k), X = 40; part(0, 0, V.W, y, () => { const r = ART.pet(P().species, P().g, peep({ hat: null, suds: 30 })); stamp(r, X, y - Math.min(r.mouthY + 6, ART.GROUND) + ART.GROUND + (1 - e) * (small() ? 32 : 18) + Math.sin(G.t * 2)); });
      cx.drawImage(pb('foam', 86, 16, B => { for (let i = 0; i < 13; i++) B.e(7 + i * 6, 9 - (i * 7 % 4), 4.5 + i % 3, 4 + i % 2, C.white, { tone: i % 3 ? 5 : 4 }); }), 3, y - 9 + (Math.sin(G.t * 2.4) > 0 ? 1 : 0)); if (e > .5) { paw(X - 13, y + 2); paw(X + 13, y + 2); } if (Math.random() < .03) WORLD.puff('bub', 14 + Math.random() * 60, y - 6, 1);
    } },
    garden: { at: () => [V.W * .7, V.floor - 6], draw(k) {   // in a bush that was not there this morning
      const X = V.W * .7 | 0, y = V.floor + 22, e = ease(k), j = giggle(k); shade(X, y, 33, 5); part(0, 0, V.W, y - 3, () => { const r = ART.pet(P().species, P().g, peep({ hat: null })); stamp(r, X, y - 29 - Math.min(r.mouthY + 5, ART.GROUND) + ART.GROUND + (1 - e) * (small() ? 40 : 24)); if (e > .3) { const T = y - 29 - Math.min(r.mouthY + 5, ART.GROUND) + r.top + (1 - e) * 40; px(INK, X - 4, T - 4, 9, 5); px('#7cc35f', X - 3, T - 3, 7, 3); } });
      cx.drawImage(pb('bush', 72, 46, B => { for (const [a, b, q] of [[14, 30, 12], [58, 30, 12], [36, 30, 16], [25, 21, 11], [47, 21, 11], [36, 18, 9]]) B.e(a, b, q, q * .92, C.green, { sep: false }); for (const [a, b] of [[17, 27], [30, 19], [45, 24], [57, 31], [36, 33], [24, 36], [48, 37]]) { B.dot(a, b, C.green[1]); B.dot(a + 1, b + 1, C.green[1]); B.dot(a + 2, b, C.green[1]); } for (const [a, b] of [[21, 23], [52, 26], [38, 27], [29, 34]]) B.e(a, b, 2, 2, C.pink, { sep: false, tone: 4 }); }), X - 36 + j, y - 42); if (e > .5) { paw(X - 14, y - 27); paw(X + 14, y - 27); }
    } },
  };
  globalThis.NOOK = { sleep, deep: () => asleep && G.t - inAt > 2, up, rise, empty, SPOTS, at: r => SPOTS[r].at(), hide(r, k) { SPOTS[r].draw(k); } };
})();
