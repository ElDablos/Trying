// The housemate: a second creature with its own looks, character and opinion of your pet.
// It only ever needs snacks and company. It never falls ill and never leaves by itself.
(() => {
  const R = Math.random, M = { x: 0, tx: null, dir: -1, act: 'sit', t: 0, d: 3, then: null, room: '', wait: 14, sc: null, emo: null, sleep: false };
  const me = () => G.S?.mate, on = () => !!me() && !!G.S.pet && !G.S.pet.dead && !G.game && !G.cine && G.room !== 'bath' && !G.S.egg, lim = x => Math.max(24, Math.min(V.W - 24, x));
  const set = (act, d = 3, then = null) => Object.assign(M, { act, d, t: 0, tx: null, then }), go = (x, act = 'idle', o = {}) => { M.tx = lim(x); M.run = o.run; M.t = 0; M.act = o.run ? 'run' : 'walk'; M.then = () => set(act, o.d || 3, o.then); };
  const show = (icon, s = 2.4) => { M.emo = { icon, t: G.t, s }; }, voice = (mood, n = 2) => SND.voice({ stage: me().stage, g: me().g }, mood, n);
  const free = () => here() && !A.busy && !A.held && A.tx === null && !MOMENTS.busy() && !G.sheet && !G.sub && !G.tool && !G.judge && !G.bub && !G.guest && !G.ball?.live && !D && !G.S.pet.sick && !G.S.pet.brat && G.S.light;
  const beside = () => A.x > V.W / 2 ? A.x - 34 : A.x + 34, both = (n, y = 46) => { const X = (A.x + M.x) / 2; WORLD.puff(n, X, V.ground - y, 4, { w: 34 }); };

  // ---- what the two of them get up to ----
  const SCENES = {
    dance: { w: r => .6 + r / 120, go() { go(beside(), 'dance', { d: 4.2, run: true }); ACTOR.setAct('dance', { d: 5, busy: true }); both('note'); done(5, 1.5); } },
    tag: { w: r => .6 + r / 150, go() { const L = A.x > V.W / 2; M.chase = true; ACTOR.go(L ? 28 : V.W - 28, 'jump', { run: true, d: .5, busy: true, then: () => ACTOR.go(L ? V.W - 28 : 28, 'giggle', { run: true, d: 1.4, busy: true }) }); fx('bounce'); done(6.5, 1.5); } },
    secret: { w: r => r / 90, go() { go(beside(), 'giggle', { d: 2.4, then: () => show('love') }); ACTOR.setAct('look', { d: 2.2, busy: true, then: () => { voice('happy', 4); react('giggle', { d: 1.6 }); } }); done(6, 1); } },
    copy: { w: () => .7, go() { const a = any(['spin', 'stretch', 'wave', 'jump', 'tail']); go(beside(), 'look', { d: 1.6 }); ACTOR.setAct('look', { d: 1.5, busy: true, then: () => { react(a, { d: 1.8 }); setTimeout(() => M.sc && set(a, 1.8, () => set(R() < .3 ? 'topple' : 'celebrate', 2)), 700); } }); done(6, 1); } },
    hug: { w: r => r > 55 ? .8 : 0, go() { go(A.x > V.W / 2 ? A.x - 24 : A.x + 24, 'adore', { d: 3 }); ACTOR.setAct('near', { d: 1.6, busy: true, then: () => { react('adore', { d: 2.4 }); both('heart'); fx('purr'); } }); done(5, 1.5); } },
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
    if (!on()) return false; const m = Math.abs(x - M.x) < 22 && y > V.ground - 58 + low() && y < V.ground + 4 + low(), p = here() && Math.abs(x - A.x) < 24 && y > V.ground - 64 && y < V.ground + 6; if (M.row && (m || p)) { peace(); return true; }
    if (!m || (p && Math.abs(x - A.x) <= Math.abs(x - M.x)) || G.tool || MOMENTS.busy()) return false; const c = me(); buzz(10); if (M.sleep) { show('sleep'); voice('sad', 1); return true; } if (c.food < 45) { UI.mate(); return true; }
    c.joy = SIM.clamp(c.joy + 6); stop(); set(R() < .3 ? 'adore' : R() < .5 ? 'giggle' : 'love', 1.5); voice('happy', 3); WORLD.puff('heart', M.x, V.ground - 44, 3); fx('purr');
    if (here() && !A.busy && G.S.pet.g.cuddly > 60 && c.rel < 50 && R() < .3) { react('sulk', { d: 2 }); UI.toast('love', `${G.S.pet.name} wants a cuddle too.`); } changed(); return true;
  }
  // Your pet has just been given food. Will it share? You can praise or scold what it does.
  function meal(id) {
    if (!on() || !here() || me().food > 78 || DATA.FOODS[id].name === 'Mystery mush') return; const ok = SIM.share(G.S, R()), p = G.S.pet, n = me().name; stop(); M.wait = 30;
    if (ok) { go(beside(), 'eat', { run: true, d: 1.7, then: () => { set('love', 1.6); show('love'); } }); M.eat = id; UI.toast(id, `${p.name} saved a bite for ${n}.`); } else { go(beside(), 'beg', { run: true, d: 2, then: () => set('sad', 2.4) }); show(id, 3.4); UI.toast(id, `${p.name} did not share with ${n}.`); } setTimeout(() => here() && !G.sheet && !G.judge && askJudge({ share: ok }), 2600); changed();
  }
  function step(dt) {
    if (!on()) { M.room = ''; stop(); return; } const S = G.S, c = me(), p = S.pet; M.t += dt; M.wait -= dt;
    if (M.room !== G.room) { stop(); M.room = G.room; M.emo = null; M.wait = Math.max(M.wait, 12); const L = R() < .5; M.x = L ? 26 : V.W - 26; M.eat = null; go(L ? V.W * .24 : V.W * .76, 'wave', { d: 1.4 }); }
    const nap = p.asleep || (c.stage === 'baby' && SIM.isNight(p, S.last)); if (nap) { if (!M.sleep) { stop(); M.sleep = true; } M.tx = null; M.x = G.room === 'bedroom' ? V.W * .7 : V.W * .74; M.zz = (M.zz ?? 1) - dt; if (M.zz < 0) { M.zz = 1.9; WORLD.puff('z', M.x + 8, V.ground - 34 + low(), 1, { vx: 8, vy: -11, d: 2 }); } return; }
    if (M.sleep) { M.sleep = false; set('stretch', 1.8); }
    if (M.sc) { if (M.chase && here()) { M.tx = null; const d = A.x - M.x; if (Math.abs(d) > 22) { M.act = 'run'; M.dir = Math.sign(d); M.x = lim(M.x + M.dir * 62 * dt); } else if (A.act !== 'run' && M.act === 'run') { set('giggle', 1.4); } } if (M.row && (M.puff = (M.puff || 0) - dt) < 0) { M.puff = .8; WORLD.puff('anger', R() < .5 ? A.x : M.x, V.ground - 54, 1); } if (!here() || A.held || (G.sheet && !M.row)) stop(); else if (G.t > M.sc.end) { const s = M.sc; M.sc = null; M.chase = false; if (s.rel) { SIM.friendly(S, s.rel); p.fun = SIM.clamp(p.fun + 4); c.joy = SIM.clamp(c.joy + 6); changed(); } s.fn?.(); } }
    if (M.tx !== null) { const d = M.tx - M.x, v = (M.run ? 66 : 15 + c.g.energy * .16) * dt; M.dir = Math.sign(d) || 1; if (Math.abs(d) <= v) { M.x = M.tx; M.tx = null; M.t = 0; const f = M.then; M.then = null; f ? f() : set('idle'); } else M.x += M.dir * v; return; }
    if (M.sc) { if (M.t > M.d && M.then) { const f = M.then; M.then = null; f(); } return; }
    if (free() && M.wait < 0 && Math.abs(A.x - M.x) < 400) { start(); return; }
    if (M.t > M.d) { const f = M.then; M.then = null; M.eat = null; f ? f() : idle(c, p); }
  }
  function idle(c, p) {
    if (c.food < 30 && R() < .5) { show('food'); return set('beg', 3); } if (c.joy < 25 && R() < .4) { show('love'); return set('bored', 4); } if (G.S.trip && R() < .4) return set('window', 4.5);
    const g = c.g, l = ['idle', 'sit', 'look', 'walk', 'walk', g.energy > 60 ? 'jump' : 'nod', g.curious > 60 ? 'look' : 'sit', g.brave > 66 ? 'flex' : g.brave < 34 ? 'shy' : 'stretch', c.stage === 'baby' ? 'feet' : 'tail', c.stage === 'baby' ? 'topple' : 'yawn'], a = any(l); a === 'walk' ? go(30 + R() * (V.W - 60), any(['idle', 'look', 'sit'])) : set(a, 2.4 + R() * 2);
    if (here() && M.tx === null && Math.abs(M.x - A.x) < 20) go(beside(), 'sit');
  }
  // At night it curls up on the floor in front of the bed, so it is drawn after it.
  const low = () => M.sleep && G.room === 'bedroom' ? 16 : 0;
  function draw(front) {
    if (!on() || !M.room || !!front !== !!low()) return; const c = me(), a = M.sleep ? { eye: 'closed', mouth: 'flat', sit: 1, sq: Math.sin(G.t * 1.5) * .02 } : ACTOR.ACT[M.act](M.t), o = { dir: M.tx !== null || M.act === 'run' ? M.dir : M.sc && here() ? Math.sign(A.x - M.x) * .6 : 0, wag: G.t * 4, stage: c.stage, ...a }; if (M.tx !== null || M.act === 'run') o.dir = M.dir;
    ACTOR.flow(M.body ||= {}, o, M.x, o.z || 0, M.act); const x = M.x + (o.ox || 0), y = V.ground - 5 - (o.z || 0) + low(); shadow(x, V.ground - 4 + low(), c.stage === 'baby' ? 9 : c.stage === 'child' ? 12 : 15); stamp(ART.pet(c.species, c.g, o), x, y, o.rot); if (M.act === 'eat' && M.eat) { const h = 18 - Math.min(3, M.t * 2 | 0) * 5; cx.drawImage(ART.icon(M.eat), 0, 18 - h, 18, h, x - 9 | 0, y - 26 + 18 - h | 0, 18, h); }
    if (M.emo) { const q = G.t - M.emo.t; if (q > M.emo.s) M.emo = null; else { const X = Math.max(3, Math.min(V.W - 25, M.x - 11)) | 0, Y = V.ground - 74 - Math.min(1, q * 4) * 3 | 0; cx.fillStyle = '#2a1a38'; cx.fillRect(X, Y + 2, 22, 18); cx.fillRect(X + 2, Y, 18, 22); cx.fillRect(X + 9, Y + 22, 4, 2); cx.fillStyle = '#fff'; cx.fillRect(X + 2, Y + 2, 18, 18); cx.drawImage(ART.icon(M.emo.icon), X + 3, Y + 3, 16, 16); } }
    if (M.row && Math.sin(G.t * 6) > -.3) { cx.font = '600 10px GamePixel, monospace'; cx.textAlign = 'center'; const X = Math.max(46, Math.min(V.W - 46, (A.x + M.x) / 2)); cx.fillStyle = '#2a1a38'; cx.fillRect(X - 42 | 0, V.ground - 88, 84, 15); cx.fillStyle = '#ffe27a'; cx.fillText('Tap to make up', X, V.ground - 77); }
  }
  // Fed by hand from its own page.
  function fed(id) { UI.close(); stop(); if (!on()) return; M.eat = id; set('eat', 1.7, () => { set('love', 1.5); WORLD.puff('heart', M.x, V.ground - 44, 3); }); fx('eat'); }
  globalThis.MATE = { step, draw, tap, meal, fed, begin, M, on };
})();
