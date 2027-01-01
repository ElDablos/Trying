// The housemate: a second creature with its own looks, character and opinion of your pet.
// It only ever needs snacks and company. It never falls ill and never leaves by itself.
(() => {
  const R = Math.random, M = { x: 0, tx: null, dir: -1, act: 'sit', t: 0, d: 3, then: null, room: '', wait: 14, sc: null, emo: null, sleep: false };
  const me = () => G.S?.mate, on = () => !!me() && !!G.S.pet && !G.S.pet.dead && !G.game && !G.cine && G.room !== 'bath' && !G.S.egg, lim = x => Math.max(24, Math.min(V.W - 24, x));
  const set = (act, d = 3, then = null) => Object.assign(M, { act, d, t: 0, tx: null, then }), go = (x, act = 'idle', o = {}) => { M.lie = 0; M.tx = lim(x); M.run = o.run; M.t = 0; M.act = o.run ? 'run' : 'walk'; M.then = () => set(act, o.d || 3, o.then); };
  const show = (icon, s = 2.4) => { M.emo = { icon, t: G.t, s }; }, voice = (mood, n = 2) => SND.voice({ stage: me().stage, g: me().g }, mood, n);
  const free = () => here() && !A.busy && !A.held && A.tx === null && !MOMENTS.busy() && !G.sheet && !G.sub && !G.tool && !G.judge && !G.bub && !G.guest && !G.ball?.live && !D && !(G.S.pet.sick && !SIM.mild(G.S.pet)) && !G.S.pet.brat && G.S.light;
  const beside = () => A.x > V.W / 2 ? A.x - 34 : A.x + 34, both = (n, y = 46) => { const X = (A.x + M.x) / 2; WORLD.puff(n, X, V.ground - y, 4, { w: 34 }); };

  // ---- what the two of them get up to ----
  const SCENES = {
    dance: { w: r => .6 + r / 120, go() { go(beside(), 'dance', { d: 4.2, run: true }); ACTOR.setAct('dance', { d: 5, busy: true }); both('note'); done(5, 1.5); } },
    tag: { w: r => .6 + r / 150, go() { const L = A.x > V.W / 2; M.chase = true; ACTOR.go(L ? 28 : V.W - 28, 'jump', { run: true, d: .5, busy: true, then: () => ACTOR.go(L ? V.W - 28 : 28, 'giggle', { run: true, d: 1.4, busy: true }) }); fx('bounce'); done(6.5, 1.5); } },
    secret: { w: r => r / 90, go() { go(beside(), 'giggle', { d: 2.4, then: () => show('love') }); ACTOR.setAct('look', { d: 2.2, busy: true, then: () => { voice('happy', 4); react('giggle', { d: 1.6 }); } }); done(6, 1); } },
    copy: { w: () => .7, go() { const a = any(['spin', 'stretch', 'wave', 'jump', 'tail']); go(beside(), 'look', { d: 1.6 }); ACTOR.setAct('look', { d: 1.5, busy: true, then: () => { react(a, { d: 1.8 }); setTimeout(() => M.sc && set(a, 1.8, () => set(R() < .3 ? 'topple' : 'celebrate', 2)), 700); } }); done(6, 1); } },
    hug: { w: r => r > 55 ? .8 : 0, go() { go(A.x > V.W / 2 ? A.x - 24 : A.x + 24, 'adore', { d: 3 }); ACTOR.setAct('near', { d: 1.6, busy: true, then: () => { react('adore', { d: 2.4 }); both('heart'); fx('purr'); } }); done(5, 1.5); } },
    // A double act, once it knows a trick.
    show: { w: () => SIM.mateKnows(G.S).length ? .9 : 0, go() { const k = any(SIM.mateKnows(G.S)); go(beside(), k, { d: 3.2, run: true, then: () => set('celebrate', 1.6) }); ACTOR.setAct('look', { d: 1.3, busy: true, then: () => react(k, { d: 2.4, then: () => react('celebrate', { d: 1.4 }) }) }); both('note'); done(6.5, 1.5); } },
    // A row over nothing. Tap them to make peace; left alone they go off in a sulk.
    row: { w: r => .15 + (100 - r) / 130 + (G.S.pet.g.brave + me().g.brave - 100) / 400, go() { go(beside(), 'cross', { d: 9, run: true }); ACTOR.setAct('cross', { d: 9, busy: true }); M.row = true; fx('nope'); voice('sad', 3); done(8.5, 0, () => { if (!M.row) return; M.row = false; SIM.friendly(G.S, -2); A.busy = false; ACTOR.go(A.x > M.x ? V.W - 28 : 28, 'sulk', { d: 4 }); go(A.x > M.x ? 28 : V.W - 28, 'sulk', { d: 4 }); fx('bad'); const p = G.S.pet; if (p.rowDay !== SIM.dayKey(G.S.last)) { p.rowDay = SIM.dayKey(G.S.last); SIM.note(G.S, 'sad', `Had a row with ${me().name}. I was right.`); } changed(); }); } },
  };
  function done(secs, rel, fn) { M.sc = { end: G.t + secs, rel, fn }; }
  function begin(k) { if (!on() || !free()) return false; M.wait = 32 + R() * 34; M.chase = M.row = false; M.last = k; hush(); SCENES[k].go(); return true; }
  function start() { const r = me().rel, l = Object.keys(SCENES).map(k => [k, SCENES[k].w(r) * (k === M.last ? .15 : 1)]); let q = R() * l.reduce((a, b) => a + b[1], 0); for (const [k, w] of l) if ((q -= w) <= 0) return begin(k); }
  function stop() { if (!M.sc) return; M.sc = null; M.row = M.chase = false; }
  function peace() {
    M.row = false; M.sc = null; SIM.friendly(G.S, 2.5); SIM.play(G.S, 6, 'charm', .8); A.busy = false; react('love', { d: 1.4, then: () => react('giggle', { d: 1.2 }) }); set('love', 1.6, () => set('giggle', 1.4)); both('heart'); fx('good'); buzz(20); const p = G.S.pet; talk(p.stage === 'child' ? 'Sorry...' : any(['Fine. We can share the rug.', 'I forgive you. Again.', 'We were only warming up.'])); changed();
  }
  function tap(x, y) {
    if (!on()) return false; if (M.play) return playTap(x, y); if (nestTap(x, y)) return true; const m = !M.away && !M.sleep && !M.lie && Math.abs(x - M.x) < 22 && y > V.ground - 58 + low() && y < V.ground + 4 + low(), p = here() && Math.abs(x - A.x) < 24 && y > V.ground - 64 && y < V.ground + 6; if (M.row && (m || p)) { peace(); return true; }
    if (!m || (p && Math.abs(x - A.x) <= Math.abs(x - M.x)) || G.tool || MOMENTS.busy()) return false; const c = me(); buzz(10); if (c.food < 45) { UI.mate(); return true; }
    stop(); thanks('cuddle', .5); set(R() < .3 ? 'adore' : R() < .5 ? 'giggle' : 'love', 1.5); voice('happy', 3); WORLD.puff('heart', M.x, V.ground - 44, 3); fx('purr');
    if (here() && !A.busy && G.S.pet.g.cuddly > 60 && c.rel < 50 && R() < .3) { react('sulk', { d: 2 }); UI.toast('love', `${G.S.pet.name} wants a cuddle too.`); } changed(); return true;
  }
  // Your pet has just been given food. Will it share? You can praise or scold what it does.
  function meal(id) {
    if (!on() || !here() || M.sleep || M.play || me().food > 78 || DATA.FOODS[id].name === 'Mystery mush') return; const ok = SIM.share(G.S, R()), p = G.S.pet, n = me().name; stop(); M.wait = 30;
    if (ok) { go(beside(), 'eat', { run: true, d: 1.7, then: () => { set('love', 1.6); show('love'); } }); M.eat = id; UI.toast(id, `${p.name} saved a bite for ${n}.`); } else { go(beside(), 'beg', { run: true, d: 2, then: () => set('sad', 2.4) }); show(id, 3.4); UI.toast(id, `${p.name} did not share with ${n}.`); } setTimeout(() => here() && !G.sheet && !G.judge && askJudge({ share: ok }), 2600); changed();
  }
  function step(dt) {
    if (!on()) { M.room = ''; stop(); return; } const S = G.S, c = me(), p = S.pet; M.t += dt; M.wait -= dt;
    if (c.seen !== c.stage) { const was = c.seen; c.seen = c.stage; G.dirty = true; if (was) { M.grew = 1; UI.tray(); } }
    const nap = SIM.mateNaps(S) && !M.play; if (M.room !== G.room) { M.play = null; M.lie = 0; M.away = false; M.bound = false; M.sleep = nap; M.slept = nap; if (nap) { M.room = G.room; M.tx = null; M.away = G.room !== 'bedroom'; } }
    if (M.room !== G.room) { stop(); M.room = G.room; M.emo = null; M.wait = Math.max(M.wait, 12); const L = R() < .5; M.x = L ? 26 : V.W - 26; M.eat = null; go(L ? V.W * .24 : V.W * .76, 'wave', { d: 1.4 }); }
    // Bedtime: it walks to its own bed, or off to the bedroom if you are somewhere else.
    if (nap && !M.sleep) { if (!M.bound) { stop(); M.bound = true; M.act = 'walk'; M.run = false; M.lie = 0; M.then = null; } const X = G.room === 'bedroom' ? nestX() : V.W + 26, d = X - M.x, v = 26 * dt; M.dir = Math.sign(d) || 1; M.tx = X; if (Math.abs(d) <= v) { M.x = X; M.tx = null; M.bound = false; M.sleep = true; M.away = G.room !== 'bedroom'; if (!M.away) fx('rustle'); } else M.x += M.dir * v; return; }
    if (nap) { if (!M.away && (M.zz = (M.zz ?? 1) - dt) < 0) { M.zz = 2.1; WORLD.puff('z', nestX() + 8, nestY() - 34, 1, { vx: 6, vy: -11, d: 2 }); } return; }
    if (M.bound) { M.bound = false; M.tx = null; set('idle', 1); }
    if (M.sleep) { M.sleep = false; if (M.away) { M.away = false; M.x = V.W + 20; go(V.W * .76, 'stretch', { d: 1.8 }); } else { M.x = nestX(); go(V.W * .66, 'stretch', { d: 1.8 }); } }
    if (M.play) return playStep(dt);
    if (M.lie) { if ((M.lie -= dt) <= 0) { M.lie = 0; M.x = nestX(); go(V.W * .62, 'giggle', { d: 1.4 }); } return; }
    if (M.grew && !G.sheet && !M.sc) { M.grew = 0; set('celebrate', 3); fx('grow'); WORLD.puff('spark', M.x, V.ground - 40, 14, { w: 40, h: 40 }); UI.toast('star', `${c.name} is ${c.stage === 'adult' ? 'all grown up' : `a ${c.stage} now`}: a ${DATA.SPECIES[c.species].name}!`, 'Growing up'); }
    if ((M.chk = (M.chk ?? 9) - dt) < 0 && !G.sheet && !M.sc && M.tx === null) { M.chk = 40; const h = S.pet.stage && !S.sitter && SIM.mateHelp(S); if (h) { show(h.icon, 3); set('celebrate', 2); fx('coin'); UI.toast(h.icon, h.text, 'A little help'); changed(); } else { const w = DATA.WANTS[SIM.mateDay(S).want]; if (w) show(w[0], 4); } }
    if (M.sc) { if (M.chase && here()) { M.tx = null; const d = A.x - M.x; if (Math.abs(d) > 22) { M.act = 'run'; M.dir = Math.sign(d); M.x = lim(M.x + M.dir * 62 * dt); } else if (A.act !== 'run' && M.act === 'run') { set('giggle', 1.4); } } if (M.row && (M.puff = (M.puff || 0) - dt) < 0) { M.puff = .8; WORLD.puff('anger', R() < .5 ? A.x : M.x, V.ground - 54, 1); } if (!here() || A.held || (G.sheet && !M.row)) stop(); else if (G.t > M.sc.end) { const s = M.sc; M.sc = null; M.chase = false; if (s.rel) { SIM.friendly(S, s.rel); p.fun = SIM.clamp(p.fun + 4); c.joy = SIM.clamp(c.joy + 6); changed(); } s.fn?.(); } }
    if (M.tx !== null) { const d = M.tx - M.x, v = (M.run ? 66 : 15 + c.g.energy * .16) * dt; M.dir = Math.sign(d) || 1; if (Math.abs(d) <= v) { M.x = M.tx; M.tx = null; M.t = 0; const f = M.then; M.then = null; f ? f() : set('idle'); } else M.x += M.dir * v; return; }
    if (M.sc) { if (M.t > M.d && M.then) { const f = M.then; M.then = null; f(); } return; }
    if (free() && M.wait < 0 && Math.abs(A.x - M.x) < 400) { start(); return; }
    if (M.t > M.d) { const f = M.then; M.then = null; M.eat = null; f ? f() : idle(c, p); }
  }
  function idle(c, p) {
    if (c.food < 30 && R() < .5) { show('food'); return set('beg', 3); } if (c.joy < 25 && R() < .4) { show('love'); return set('bored', 4); } if (G.S.trip && R() < .4) return set('window', 4.5);
    const know = SIM.mateKnows(G.S); if (know.length && R() < .16) return set(any(know), 2.6); if (G.room === 'bedroom' && R() < .14) return lie(5 + R() * 5); if (c.joy > 60 && R() < .14) return set(any(['spin', 'dance', 'roll', 'giggle']), 1.8);
    const g = c.g, l = ['idle', 'sit', 'look', 'walk', 'walk', g.energy > 60 ? 'jump' : 'nod', g.curious > 60 ? 'look' : 'sit', g.brave > 66 ? 'flex' : g.brave < 34 ? 'shy' : 'stretch', c.stage === 'baby' ? 'feet' : 'tail', c.stage === 'baby' ? 'topple' : 'yawn'], a = any(l); a === 'walk' ? go(30 + R() * (V.W - 60), any(['idle', 'look', 'sit'])) : set(a, 2.4 + R() * 2);
    if (here() && M.tx === null && Math.abs(M.x - A.x) < 20) go(beside(), 'sit');
  }
  const low = () => 0;
  function draw(front) {
    if (front) { if (me() && G.room === 'bedroom') drawNest(); if (M.play && on()) playOver(); return; } if (!on() || !M.room || M.sleep || M.lie || M.away || M.in) return; const c = me(), a = ACTOR.ACT[M.act](M.t), o = { dir: M.tx !== null || M.act === 'run' ? M.dir : M.sc && here() ? Math.sign(A.x - M.x) * .6 : 0, wag: G.t * 4, stage: c.stage, hat: SIM.mateWear(G.S), ...a }; if (M.tx !== null || M.act === 'run') o.dir = M.dir;
    ACTOR.flow(M.body ||= {}, o, M.x, o.z || 0, M.act); const x = M.x + (o.ox || 0), y = V.ground - 5 - (o.z || 0) + low(); shadow(x, V.ground - 4 + low(), c.stage === 'baby' ? 9 : c.stage === 'child' ? 12 : 15); stamp(ART.pet(c.species, c.g, o), x, y, o.rot); if (M.act === 'eat' && M.eat) { const h = 18 - Math.min(3, M.t * 2 | 0) * 5; cx.drawImage(ART.icon(M.eat), 0, 18 - h, 18, h, x - 9 | 0, y - 26 + 18 - h | 0, 18, h); }
    if (M.emo) { const q = G.t - M.emo.t; if (q > M.emo.s) M.emo = null; else { const X = Math.max(3, Math.min(V.W - 25, M.x - 11)) | 0, Y = V.ground - 74 - Math.min(1, q * 4) * 3 | 0; cx.fillStyle = '#2a1a38'; cx.fillRect(X, Y + 2, 22, 18); cx.fillRect(X + 2, Y, 18, 22); cx.fillRect(X + 9, Y + 22, 4, 2); cx.fillStyle = '#fff'; cx.fillRect(X + 2, Y + 2, 18, 18); cx.drawImage(ART.icon(M.emo.icon), X + 3, Y + 3, 16, 16); } }
    if (M.row && Math.sin(G.t * 6) > -.3) { const X = Math.max(46, Math.min(V.W - 46, (A.x + M.x) / 2)); cx.fillStyle = '#2a1a38'; cx.fillRect(X - 42 | 0, V.ground - 88, 84, 15); ART.put(cx, 'Tap to make up', X, V.ground - 77, '#ffe27a', 11, 1); }
  }
  // Fed by hand from its own page.
  function fed(id) { UI.close(); stop(); thanks('snack', 1); if (!on() || M.sleep || M.play) return; M.eat = id; set('eat', 1.7, () => { set('love', 1.5); WORLD.puff('heart', M.x, V.ground - 44, 3); }); fx('eat'); }
  // ---- its own little bed. Some are open and some have a door, so it is always really inside ----
  const C = ART.C, pb = WORLD.pb, NEST = {
    basket: { w: 50, h: 24, rim: 8, x: 25, back: B => { B.e(25, 9, 22, 6, C.brown, { n: 3 }); B.e(25, 9, 19, 5, C.pink, { sep: false, n: 3 }); }, f: B => { B.p([[2, 9], [47, 9], [42, 23], [7, 23]], C.tan); for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) if ((i + r) % 2) B.box(6 + i * 5, 12 + r * 4, 4, 2, C.brown[3]); B.e(25, 9, 23, 2.6, C.tan, { n: 4 }); B.e(25, 12, 15, 4.6, C.pink, { n: 3 }); for (const X of [16, 25, 34]) B.box(X, 11, 2, 2, C.white[4]); } },
    slipper: { w: 58, h: 28, rim: 11, x: 38, back: B => B.e(39, 12, 17, 7, C.cream, { n: 3 }), f: B => { B.e(29, 25, 27, 3.4, C.brown, { n: 5 }); B.e(34, 18, 22, 7.4, C.blue, { n: 4 }); B.e(15, 14, 13, 11, C.blue, { sep: false }); B.e(40, 12.5, 15, 2.6, C.cream, { n: 4 }); B.e(12, 7, 5, 4.6, C.red); B.dot(10, 5, C.white[4]); } },
    boat: { w: 56, h: 46, rim: 28, x: 30, back: B => { B.l(10, 2, 10, 32, 1.2, C.brown); B.p([[12, 3], [25, 12], [12, 20]], C.red); B.e(30, 29, 22, 5, C.cream, { n: 4 }); }, f: B => { B.p([[2, 28], [54, 28], [46, 44], [11, 44]], C.brown); B.box(5, 32, 46, 3, C.cream[3]); B.e(28, 28, 27, 2.2, C.tan, { n: 5 }); for (const X of [20, 30, 40]) B.e(X, 39, 2.2, 2.2, C.blue, { sep: false }); } },
    tent: { w: 58, h: 50, door: [29, 48, 15, 30], f: B => { B.p([[29, 2], [56, 48], [2, 48]], C.orange); B.p([[29, 2], [38, 48], [29, 48]], C.cream); B.p([[29, 2], [20, 48], [29, 48]], C.cream); B.l(29, 0, 29, 5, 1, C.brown); B.p([[30, 0], [38, 3], [30, 6]], C.red); } },
    mush: { w: 60, h: 54, door: [30, 52, 15, 27], f: B => { B.e(30, 39, 20, 14, C.cream, { n: 4 }); B.e(30, 17, 28, 15, C.red); B.box(1, 25, 58, 8, 0); B.e(30, 24, 28, 3.6, C.red, { n: 4 }); for (const [a, b, q] of [[15, 15, 4], [31, 9, 4.6], [45, 16, 3.6], [25, 20, 2.4]]) B.e(a, b, q, q * .86, C.white, { sep: false }); } },
    castle: { w: 62, h: 56, door: [31, 54, 14, 27], f: B => { for (const X of [9, 52]) { B.box(X - 7, 14, 15, 40, C.grey[3]); B.box(X + 5, 14, 3, 40, C.grey[2]); for (const k of [-7, -1, 5]) B.box(X + k, 10, 3, 5, C.grey[3]); B.box(X - 1, 22, 3, 6, C.dark[2]); } B.box(16, 22, 30, 32, C.grey[4]); for (const k of [16, 23, 30, 37, 43]) B.box(k, 18, 4, 5, C.grey[4]); for (const [a, b] of [[18, 30], [40, 27], [19, 44], [39, 40]]) B.box(a, b, 4, 1, C.grey[2]); B.l(31, 2, 31, 18, .8, C.brown); B.p([[32, 2], [41, 5], [32, 9]], C.red); } },
  };
  const kind = () => WORLD.used('nest', G.S), nestX = () => V.W - 33, nestY = () => V.ground + 17, piece = (id, k) => pb(`nest-${k}-${id}`, NEST[id].w + 2, NEST[id].h + 2, NEST[id][k]);
  const arch = (g, [a, b, r, h], X, Y) => { g.beginPath(); g.moveTo(X + a - r, Y + b); g.lineTo(X + a - r, Y + b - h + r); g.ellipse(X + a, Y + b - h + r, r, r, 0, Math.PI, 0); g.lineTo(X + a + r, Y + b); g.closePath(); };
  // who: null for an empty bed, or the pose of whoever is in it. g: where to draw. X, Y: the middle of its bottom edge.
  function nest(g, id, X, Y, who) {
    const N = NEST[id] || NEST.basket, l = Math.round(X - N.w / 2), t = Math.round(Y - N.h), c = me(), r = who && ART.pet(c.species, c.g, { stage: c.stage, hat: SIM.mateWear(G.S), ...who }), im = r && (r.cv.canvas ? r.cv.canvas() : r.cv); g.fillStyle = 'rgba(42,26,56,.24)'; g.fillRect(l + 2, Y - 1, N.w - 4, 4);
    if (N.door) { const [a, b, q, h] = N.door; g.drawImage(piece(id, 'f'), l, t); g.save(); arch(g, [a, b, q + 1, h + 1], l, t); g.fillStyle = '#2a1a38'; g.fill(); arch(g, N.door, l, t); g.clip(); g.fillStyle = '#4b3552'; g.fillRect(l, t, N.w, N.h); g.fillStyle = '#8a6ad0'; g.fillRect(l + a - q, t + b - 4, q * 2, 4); if (r) g.drawImage(im, l + a - 40, Math.round(t + b - 7 - r.mouthY + (who.dy || 0))); g.restore(); if (r) { g.fillStyle = '#2a1a38'; g.fillRect(l + a - q, t + b - 4, q * 2, 1); g.fillStyle = '#a58be0'; g.fillRect(l + a - q, t + b - 3, q * 2, 3); } return; }
    g.drawImage(piece(id, 'back'), l, t); if (r) { const y = t + N.rim + 2; g.save(); g.beginPath(); g.rect(l - 20, y - 90, N.w + 40, 90); g.clip(); g.drawImage(im, l + N.x - 40, Math.round(y - Math.min(r.mouthY + 4, ART.GROUND) + (who.dy || 0))); g.restore(); } g.drawImage(piece(id, 'f'), l, t);
  }
  function picture(id) { const N = NEST[id], k = document.createElement('canvas'); k.width = N.w + 6; k.height = N.h + 8; nest(k.getContext('2d'), id, k.width / 2, N.h + 4, null); return k; }
  function drawNest() { const br = Math.sin(G.t * 1.5), pose = M.sleep && !M.away ? { eye: 'closed', mouth: br > .8 ? 'o' : 'flat', dy: br > .3 ? 1 : 0 } : M.lie ? { eye: G.t % 3 < .3 ? 'closed' : 'happy', mouth: 'smile', dy: Math.sin(G.t * 5) > 0 ? 1 : 0, lx: Math.round(Math.sin(G.t)) } : null; nest(cx, kind(), nestX(), nestY(), on() ? pose : null); }
  function lie(d = 6) { go(nestX(), 'idle'); M.tx = nestX(); M.then = () => { M.lie = d; fx('rustle'); }; }
  function nestTap(x, y) {
    if (G.room !== 'bedroom' || MOMENTS.busy() || G.tool) return false; const N = NEST[kind()]; if (Math.abs(x - nestX()) > N.w / 2 || y < nestY() - Math.max(N.h, M.sleep || M.lie ? 42 : 0) || y > nestY() + 5) return false; const n = me().name; buzz(10);
    if (M.sleep) { voice('sad', 1); fx('purr'); UI.toast('sleep', any([`${n} mumbles something about biscuits.`, `${n} is fast asleep.`, `${n} turns over and smiles.`])); } else if (M.lie) { M.lie = Math.max(M.lie, 2); voice('happy', 2); thanks('cuddle', .5); WORLD.puff('heart', nestX(), nestY() - 36, 3); } else { stop(); M.run = true; lie(7); M.run = true; M.act = 'run'; voice('happy', 3); }
    return true;
  }
  // Something nice happened between you and it.
  function thanks(k, n) { const g = SIM.mateJoy(G.S, k, n), c = me(); if (!g) return; if (g.want) { UI.toast('coin', `That was just what ${c.name} wanted. +12 coins`, 'Wish granted'); WORLD.puff('spark', M.x, V.ground - 40, 10, { w: 30, h: 30 }); fx('win'); } if (g.gift) setTimeout(() => { UI.toast('gift', `${c.name} gave you ${g.gift} coins it had been saving.`, SIM.youWord(c.you)); fx('coin'); }, 900); changed(); return g; }

  // ---- games for you and it ----
  const spotX = i => V.W * [.2, .5, .8][i], floorY = () => V.ground + 19;
  function play(k) {
    if (!me()) return; if (G.room === 'bath') room('living'); if (M.sleep || SIM.mateNaps(G.S)) return UI.toast('sleep', `${me().name} is asleep.`); if (!on() || MOMENTS.busy() || G.guest) return UI.toast('games', 'In a minute. Something is going on.');
    stop(); M.room = G.room; M.emo = null; UI.sub(null); M.lie = 0; M.away = false; M.in = false; M.then = null; M.tx = null; voice('happy', 3); if (here() && !acting()) ACTOR.go(k === 'cups' ? V.W * .35 : 26, 'look', { run: true, d: 4 });
    M.play = k === 'fetch' ? { k, n: 0, s: 'ready', idle: 0 } : { k, n: 0, s: 'in', t: 0, won: 0, at: 1, pos: [0, 1, 2], open: [0, 0, 0], idle: 0 }; if (k === 'fetch') go(V.W / 2, 'look', { run: true, d: 99 }); else hop();
  }
  function hop() { const P = M.play; P.s = 'in'; P.t = 0; P.at = R() * 3 | 0; P.pos = [0, 1, 2]; P.open = [0, 0, 0]; P.open[P.at] = 1; M.in = false; go(spotX(P.at), 'jump', { run: true, d: 99 }); }
  function over(text) { const P = M.play; M.play = null; M.in = false; if (!P) return; set('celebrate', 2.4, () => set('love', 1.4)); thanks(P.k, P.k === 'fetch' ? 2 : 1 + P.won); if (text) UI.toast(P.k === 'fetch' ? 'ball' : 'games', text); if (here() && !acting()) react(any(['celebrate', 'jump', 'giggle']), { d: 1.6 }); fx('win'); }
  function playTap(x, y) {
    const P = M.play; P.idle = 0; if (P.k === 'fetch') { if (P.s !== 'ready' || M.tx !== null) return true; P.s = 'fly'; P.t = 0; P.to = lim(x); if (Math.abs(P.to - M.x) < 26) P.to = lim(M.x + (M.x > V.W / 2 ? -50 : 50)); P.hi = 40 + Math.min(50, Math.max(0, V.ground - y) * .5); fx('throw'); buzz(12); return true; }
    if (P.s !== 'pick') return true; const i = [0, 1, 2].findIndex(i => Math.abs(x - spotX(P.pos[i])) < 21); if (i < 0) return true; P.s = 'show'; P.t = 0; P.got = i === P.at; P.pick = i; P.n++; if (P.got) { P.won++; fx('good'); voice('happy', 4); } else fx('nope'); buzz(P.got ? 25 : 10); return true;
  }
  const swapTime = P => Math.max(.3, .62 - P.n * .11 - (me().stage === 'baby' ? 0 : .05));
  function playStep(dt) {
    const P = M.play, c = me(); P.t += dt; P.idle += dt; if (G.sheet || P.idle > 25 || G.S.trip) { M.play = null; M.in = false; set('idle'); return; }
    if (M.tx !== null) { const d = M.tx - M.x, v = (P.k === 'fetch' ? 78 : 90) * dt; M.dir = Math.sign(d) || 1; M.act = 'run'; if (Math.abs(d) <= v) { M.x = M.tx; M.tx = null; M.t = 0; const f = M.then; M.then = null; f?.(); P.t = 0; } else M.x += M.dir * v; if (M.tx !== null && P.s !== 'fly') return; }
    if (P.k === 'fetch') {
      if (P.s === 'fly') { if (P.t > .25 && !P.chase) { P.chase = 1; M.tx = P.to; M.then = null; } if (P.t > .75 && M.tx === null && P.chase) { P.chase = 0; P.s = 'back'; fx('pop'); voice('happy', 1); go(V.W / 2, 'adore', { run: true, d: 99 }); } }
      else if (P.s === 'back') { P.n++; P.s = 'ready'; c.joy = SIM.clamp(c.joy + 2); WORLD.puff('heart', M.x, V.ground - 42, 2); fx('bounce'); if (P.n >= 4) over(`${c.name} could do that all day.`); }
      return;
    }
    if (P.s === 'in') { if (P.t > .9) { M.in = true; P.open[P.at] = Math.max(0, P.open[P.at] - dt * 4); if (!P.open[P.at]) { P.s = 'mix'; P.left = 3 + P.n * 2; P.sw = null; fx('pop'); } } }
    else if (P.s === 'mix') { if (!P.sw) { if (!P.left--) { P.s = 'pick'; fx('tap'); return; } const a = R() * 3 | 0; P.sw = [a, (a + 1 + (R() * 2 | 0)) % 3]; P.q = 0; fx('rustle'); } else if ((P.q += dt / swapTime(P)) >= 1) { const [a, b] = P.sw; [P.pos[a], P.pos[b]] = [P.pos[b], P.pos[a]]; P.sw = null; } }
    else if (P.s === 'show') { const i = P.t < .9 ? P.pick : P.at; P.open[i] = Math.min(1, P.open[i] + dt * 5); if (P.t > (P.got ? 1.7 : 2.4)) { M.x = spotX(P.pos[P.at]); M.in = false; if (P.n >= 3) over(P.won === 3 ? `Three out of three. ${c.name} is amazed.` : P.won ? `Found ${P.won} out of 3.` : `${c.name} won that one.`); else hop(); } }
  }
  const label = (s, c = '#ffe27a') => ART.put(cx, s, V.W / 2, V.top + 84, c, 11, 0, V.W - 6);
  function playOver() {
    const P = M.play, c = me();
    if (P.k === 'fetch') { let x = M.x + M.dir * 9, y = V.ground - 20; if (P.s === 'ready' && M.tx === null) { x = V.W / 2; y = V.ground + 10; } if (P.s === 'fly') { const k = Math.min(1, P.t / .75), b = Math.max(0, P.t - .75), from = V.W / 2; x = from + (P.to - from) * k; y = V.ground + 10 - (k < 1 ? Math.sin(k * Math.PI) * P.hi : Math.abs(Math.sin(b * 7)) * Math.max(0, 9 - b * 12)) - k * 6; } cx.drawImage(ART.icon('ball'), 1, 1, 16, 16, x - 7 | 0, y - 12 | 0, 14, 14); if (P.s === 'ready' && M.tx === null) label(P.n ? `Again! (${P.n}/4)` : 'Tap to throw'); return; }
    const Y = floorY(), at = i => { let X = spotX(P.pos[i]), y = Y, z = 0; if (P.sw && P.sw.includes(i)) { const o = P.sw[0] === i ? P.sw[1] : P.sw[0], k = P.q * P.q * (3 - 2 * P.q), s = P.sw[0] === i ? 1 : -1; X += (spotX(P.pos[o]) - X) * k; y += Math.sin(P.q * Math.PI) * 7 * s; z = s; } return [X, y, z]; };
    const box = pb('mbox', 40, 32, B => { B.box(1, 3, 37, 27, C.tan[3]); B.box(1, 3, 37, 3, C.tan[1]); B.box(1, 26, 37, 4, C.tan[2]); B.box(17, 6, 5, 8, C.cream[4]); B.e(19.5, 20, 4, 4, C.red, { sep: false }); }), lid = pb('mlid', 42, 8, B => { B.box(1, 1, 39, 5, C.tan[4]); B.box(18, 1, 5, 5, C.cream[4]); });
    for (const i of [0, 1, 2].sort((a, b) => at(a)[1] - at(b)[1])) { const [X, y] = at(i), l = Math.round(X - 20), t = Math.round(y - 30), o = P.open[i], in1 = i === P.at && (P.s === 'show' || (P.s === 'in' && M.in)); cx.fillStyle = 'rgba(42,26,56,.24)'; cx.fillRect(l + 2, t + 29, 36, 4); let up = o * 8;
      if (in1 && o > 0) { const r = ART.pet(c.species, c.g, { stage: c.stage, hat: SIM.mateWear(G.S), eye: P.s === 'show' && !P.got ? 'happy' : 'wide', mouth: 'open', arms: 'down' }), im = r.cv.canvas ? r.cv.canvas() : r.cv, chin = Math.min(r.mouthY + 5, ART.GROUND), h = chin - r.top; cx.save(); cx.beginPath(); cx.rect(l - 20, t - 90, 80, 95); cx.clip(); cx.drawImage(im, l + 20 - 40, Math.round(t + 4 - chin + (1 - o) * h)); cx.restore(); up = Math.max(up, o * (h - 2)); }
      cx.drawImage(box, l, t); cx.drawImage(lid, l - 1, Math.round(t - 1 - up)); }
    label(P.s === 'pick' ? `Where is ${c.name}?` : P.s === 'show' ? P.t < .25 ? '' : P.got ? 'Found!' : P.t > .9 ? 'Over here!' : 'Empty...' : P.s === 'mix' ? 'Watch closely' : `Round ${P.n + 1} of 3`, P.s === 'show' && P.got ? '#9cf0a0' : '#ffe27a');
  }
  // A lesson, or showing off what it has learned.
  function teach(id) {
    const c = me(), name = DATA.MATE_TRICKS[id]; if (M.sleep || SIM.mateNaps(G.S)) return UI.toast('sleep', `${c.name} is asleep.`); const r = SIM.mateTeach(G.S, id); if (r === 'no') return UI.toast('train', `${c.name} is too little for tricks. Soon!`); if (r === 'tired') return UI.toast('sleep', `${c.name} has learned enough for today. Tomorrow!`);
    UI.close(); if (G.room === 'bath') room('living'); stop(); M.lie = 0; M.tx = null; M.room = G.room; thanks('trick', r === 'knows' ? .5 : 1.5); const n = c.tricks[id];
    if (r === 'try') set(id, .9 + n * .5, () => set(R() < .6 ? 'topple' : 'dizzy', 1.8, () => set('giggle', 1.4))), UI.toast('train', `${name}: lesson ${n} of 3. ${n === 1 ? 'A wobbly start.' : 'Nearly!'}`); else { set(id, 3.4, () => set('celebrate', 2)); voice('happy', 4); if (r === 'learned') { fx('win'); UI.toast('train', `${c.name} can do the ${name.toLowerCase()} now!`, 'Trick learned'); } }
  }
  globalThis.MATE = { play, teach, picture, nest, lie, step, draw, tap, meal, fed, begin, M, on };
})();
