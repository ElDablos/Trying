// Special days: New Year fireworks you launch yourself, meteor nights, weekly birthdays, bunting and a present.
(() => {
  const R = Math.random, COL = ['#ff6b5e', '#ffc145', '#2bb3a3', '#8fd3ff', '#ff9ec0', '#b487f0', '#fff6c8'];
  let rockets = [], sparks = [], meteors = [], nextAuto = 1, nextMet = 2, lastTap = 0, bell = false;
  const dark = () => WORLD.skyAt(now()).dark > .4, fest = () => SIM.festival(now()), open = () => G.room === 'garden' && !G.game && !G.cine && !!G.S?.pet;
  function launch(x, y) { if (rockets.length > 8) return; rockets.push({ x: x + (R() - .5) * 16, y: V.floor - 6, tx: x, ty: Math.max(V.top + 14, Math.min(V.floor - 60, y)), c: any(COL), k: R() * 4 | 0 }); fx('rocket'); }
  function boom(r) {
    const n = 46, c2 = any(COL); for (let i = 0; i < n; i++) { const a = i / n * 6.283, v = r.k === 0 ? 62 : r.k === 1 ? 30 + (i % 3) * 22 : r.k === 2 ? 34 + Math.abs(Math.sin(a * 2.5)) * 40 : 0; let vx = Math.cos(a) * v, vy = Math.sin(a) * v; if (r.k === 3) { vx = 16 * Math.sin(a) ** 3 * 3.6; vy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 3.6; } sparks.push({ x: r.tx, y: r.ty, vx, vy, t: 0, d: 1.1 + R() * .7, c: i % 3 ? r.c : c2 }); }
    if (sparks.length > 420) sparks.splice(0, sparks.length - 420); fx('boom'); if (here() && !A.busy && !MOMENTS.busy() && A.tx === null) { if (R() < .3) { react('celebrate', { d: 1.2 }); if (R() < .5) talk(any(P().stage === 'baby' ? ['Ooooh!', 'Bup!'] : P().stage === 'child' ? ['BOOM!', 'Again! Again!', 'Pretty!'] : ['Ooooh.', 'Do a big one!', 'That one was mine.'])); } else ACTOR.setAct('cross2', { d: 1.4 }); }
  }
  const P = () => G.S.pet;
  function step(dt) {
    const S = G.S; if (!S?.pet || G.game || G.cine) return;
    if (open() && fest()?.id === 'newyear' && dark() && !S.pet.asleep && (nextAuto -= dt) < 0) { nextAuto = 1.6 + R() * 3; launch(18 + R() * (V.W - 36), V.top + 20 + R() * 60); }
    if (open() && dark() && SIM.meteorNight(now()) && (nextMet -= dt) < 0) { nextMet = 2.4 + R() * 4; meteors.push({ x: V.W * (.5 + R() * .6), y: V.top + 4 + R() * 26, v: 44 + R() * 26, t: 0 }); }
    for (const r of rockets) { r.y -= 150 * dt; r.x += (r.tx - r.x) * dt * 4; if (R() < .6) sparks.push({ x: r.x, y: r.y + 3, vx: (R() - .5) * 8, vy: 14, t: 0, d: .35, c: '#ffe27a' }); if (r.y <= r.ty) { r.gone = 1; r.tx = r.x; boom(r); } } rockets = rockets.filter(r => !r.gone);
    for (const s of sparks) { s.t += dt; s.vx *= 1 - dt * 1.5; s.vy = s.vy * (1 - dt * 1.5) + 26 * dt; s.x += s.vx * dt; s.y += s.vy * dt; } sparks = sparks.filter(s => s.t < s.d);
    for (const m of meteors) { m.t += dt; m.x -= m.v * dt; m.y += m.v * .42 * dt; } meteors = meteors.filter(m => !m.gone && m.x > -10 && m.y < V.floor - 20);
    if (G.room !== 'garden') { rockets = []; sparks = []; meteors = []; }
    const d = new Date(now()); if (d.getMonth() === 0 && d.getDate() === 1 && d.getHours() === 0 && d.getMinutes() < 3 && !bell) { bell = true; UI.toast('star', 'It is midnight! Make a wish.', 'Happy New Year!'); fx('win'); if (open()) for (let i = 0; i < 6; i++) setTimeout(() => open() && launch(14 + R() * (V.W - 28), V.top + 16 + R() * 60), i * 350); }
    if ((step.t = (step.t || 0) - dt) < 0) { step.t = 2; greet(); }
  }
  // One present per special day. Shown when nothing else is going on.
  function greet() {
    const S = G.S; if (!here() || G.sheet || G.sub || G.tool || G.bub || G.judge || D || A.busy || MOMENTS.busy() || S.tut < 2) return; if (UI.nudge()) return; if (!S.doorSeen && SIM.canHouse(S) && S.pet.bond >= 15) { S.doorSeen = 1; changed(); step.t = 60; return UI.door(); } const o = SIM.occasion(S, now()); if (o) { changed(); step.t = 60; return UI.occasion(o); } const q = SIM.turnPage(S, now()); if (q) { changed(); step.t = 60; return UI.page(q.i, true); }
    if (dark() && SIM.meteorNight(now()) && G.metSaid !== SIM.dayKey(now())) { G.metSaid = SIM.dayKey(now()); UI.toast('star', 'Shooting stars tonight. Go and look in the garden!', 'Meteor shower'); }
  }
  function tap(x, y) {
    if (!open() || y > V.floor - 24) return false; const m = meteors.find(m => Math.hypot(m.x - x, m.y - y) < 20);
    if (m) { m.gone = 1; fx('wish'); buzz(20); WORLD.puff('spark', m.x, m.y, 12, { w: 20, h: 20 }); const c = SIM.catchStar(G.S, now()); UI.toast('star', c ? `Caught one! +${c} coins` : 'Caught one! Make a wish.'); if (here() && !MOMENTS.busy()) onward(() => react('celebrate', { d: 1.2 })); changed(); return true; }
    if (fest()?.id === 'newyear') { if (G.t - lastTap < .12) return true; lastTap = G.t; launch(x, y); buzz(10); return true; } if (G.S.story.n && dark() && y < V.floor - 60 && stars().some((s, i) => i < G.S.story.n && Math.hypot(s[0] - x, s[1] - y) < 16)) { UI.starmap(); return true; } return false;
  }
  // The stars you have earned, joined up in the garden sky.
  const stars = () => { const x0 = V.W * .42, w = V.W * .52, y0 = V.top + 14, h = Math.min(74, V.floor - V.top - 76); return DATA.STORY.map(s => [x0 + s.p[0] * w | 0, y0 + s.p[1] * h | 0]); };
  function map() {
    const n = G.S.story.n, k = WORLD.skyAt(now()).dark; if (!n || k < .4) return; const P = stars(); cx.globalAlpha = .35; cx.fillStyle = '#ffe9a8'; for (let i = 1; i <= n; i++) { if (i === P.length ? false : i >= n) continue; const [a, b] = P[i - 1], [c, d] = P[i % P.length], m = Math.hypot(c - a, d - b); for (let q = 5; q < m - 4; q += 4) { cx.beginPath(); cx.arc(a + (c - a) * q / m, b + (d - b) * q / m, .6, 0, 7); cx.fill(); } }
    for (let i = 0; i < n; i++) { const [a, b] = P[i], s = Math.sin(G.t * 1.7 + i * 2) > 0; cx.globalAlpha = 1; cx.fillStyle = '#ffe9a8'; cx.fillRect(a - 1, b - 1, 3, 3); cx.globalAlpha = s ? .9 : .5; cx.fillRect(a - (s ? 4 : 3), b, s ? 9 : 7, 1); cx.fillRect(a, b - (s ? 4 : 3), 1, s ? 9 : 7); } cx.globalAlpha = 1;
  }
  function draw() {
    if (G.room === 'garden' && G.S?.story) map();
    if (G.room === 'garden') { for (const r of rockets) { cx.fillStyle = '#fff6c8'; cx.fillRect(r.x | 0, r.y | 0, 2, 4); } for (const s of sparks) { if (s.y > V.floor - 8 || (s.t > s.d * .7 && (s.t * 24 & 1))) continue; cx.fillStyle = s.t < .12 ? '#ffffff' : s.c; const q = s.t < s.d * .55 ? 2 : 1; cx.fillRect(s.x | 0, s.y | 0, q, q); } for (const m of meteors) for (let i = 0; i < 9; i++) { cx.globalAlpha = 1 - i / 9; cx.fillStyle = i ? '#cfe4ff' : '#ffffff'; cx.fillRect(m.x + i * 2 | 0, m.y - i * .84 | 0, i ? 2 : 3, i ? 1 : 3); } cx.globalAlpha = 1; }
    const f = G.room === 'living' && fest(); if (f) for (let i = 0; i < 12; i++) { const X = i * V.W / 11, y = V.top + 9 + Math.sin(i / 11 * Math.PI * 2) ** 2 * 6 | 0; cx.fillStyle = '#2a1a38'; cx.fillRect(X - 6, y, 13, 1); for (let j = 0; j < 9; j++) { cx.fillStyle = f.c[i % f.c.length]; cx.fillRect(X - 4 + j / 2 | 0, y + 1 + j, Math.max(1, 9 - j), 1); } }
  }
  globalThis.PARTY = { stars, step, tap, draw, launch, get n() { return { rockets: rockets.length, sparks: sparks.length, meteors }; } };
})();
