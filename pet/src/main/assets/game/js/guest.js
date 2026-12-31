// Playdates. A visiting friend follows you around the house, and there are games for the three of you.
(() => {
  const R = Math.random, W = () => V.W, HOLD = { d: 99, busy: true }, MOVES = ['spin', 'jump', 'dance', 'wave'];
  const name = () => G.guest.f.name, kid = () => G.S.pet.stage === 'child', act = (a, d = 2.6, then = null) => Object.assign(G.guest, { act: a, t: 0, d, then, tx: null }), walk = (x, run, then) => Object.assign(G.guest, { tx: Math.max(24, Math.min(W() - 24, x)), act: run ? 'run' : 'walk', run, t: 0, then: then || null });
  const voice = (m, n = 2) => SND.voice({ stage: G.guest.f.stage || DATA.SPECIES[G.guest.f.species]?.stage || 'child', g: G.guest.f.g }, m, n), emo = (icon, s = 2.4) => { G.guest.emo = { icon, t: G.t, s }; };
  const hearts = (n = 5) => WORLD.puff('heart', (A.x + G.guest.x) / 2, V.ground - 48, n, { w: 60 }), tell = (s, y = V.floor - 66) => WALK.text(cx, s, V.W / 2, y, '#ffe27a', 13);

  // Neighbours from the village have opinions, and your house gives them plenty to look at.
  function remark() {
    const f = G.guest.f, S = G.S, n = DATA.TOWN[f.town], set = DATA.ROOMSET[G.room] || [], k = any(set.filter(k => !/^(wall|floor|rug|corner|curtain|yard|fence)/.test(k) && DATA.DECOR[k]?.[S.use[k]])), it = k && DATA.DECOR[k][S.use[k]][0].toLowerCase(), look = it ? { crumb: [`I have always admired your ${it}. Since just now.`, `Everything is so tidy. Even your ${it}.`], stitch: [`Your ${it}. Bold. I am nearly speechless.`, `Who chose your ${it}? They have an eye.`], fern: [`Can I climb on your ${it}? Too late. I thought about it already.`, `I like your ${it} SO much. Does it have a name?`], bruno: [`Your ${it}. Quiet. Does its job. Good.`], tock: [`I had something just like your ${it}. Or it had me.`], posy: [`I carried something like your ${it} up a hill once. Awful hill.`], luna: [`The moon would like your ${it}.`] }[f.town] : [], art = G.room === 'kitchen' && S.art?.length ? [`Did ${S.pet.name} draw that? I would put it in a museum.`] : [], rm = { living: ['What a cosy room. I may never leave. I will, but I may not.'], kitchen: ['Something smells good. Is it me?'], bath: ['I was not going to say anything, but: lovely tiles.'], bedroom: ['I could fall asleep standing up in here.'], garden: [S.garden.some(b => b) ? 'Look at those vegetables! Prize winners.' : 'Good soil, this. Put something in it.'] }[G.room];
    chat(any([...(look || []), ...(look || []), ...art, ...rm, ...(R() < .4 ? n.lines.filter(l => !/^(Smell that|Sit\.|Shh)/.test(l)) : [])]));
  }
  // Its own speech bubble, the same size and shape as your pet's. If both talk, the guest's sits higher.
  let said = '';
  function bub() {
    const b = $('#gbubble'), g = G.guest, on = g && g.sayT > 0 && !g.play && !G.sheet; if (!on) { if (!b.hidden) b.hidden = true; said = ''; return; }
    if (said !== g.say) { said = g.say; b.innerHTML = '<div></div>'; b.firstChild.textContent = said; b.hidden = false; g.emo = null; } const w = b.offsetWidth / 2 + 6, W = V.W * G.px, mine = $('#bubble'); b.style.left = Math.max(w, Math.min(W - w, g.x * G.px)) + 'px';
    let y = (V.ground - (g.f.stage === 'child' ? 60 : 72)) * G.px; if (!mine.hidden) y = Math.min(y, mine.offsetTop - mine.offsetHeight - 6); b.style.top = Math.max((V.top + 2) * G.px + b.offsetHeight, y) + 'px';
  }
  const chat = (s, d = 3.6) => { G.guest.say = s; G.guest.sayT = d; voice('talk', 3); };
  function visit(f) {
    const S = G.S; if (G.guest || !here() || MOMENTS.busy()) return false; G.guest = { f, room: G.room, x: V.W + 24, tx: V.W * .72, act: 'walk', t: 0, d: 9, left: 150, dir: -1, then: () => act('wave', 1.6), got: 0 };
    fx('wake'); UI.toast('love', `Tap ${f.name} below for things to do together.`, f.town ? `${f.name} dropped by!` : `${f.name} came to play!`); if (f.town) setTimeout(() => G.guest?.f === f && chat({ crumb: 'Only me, dear! I was passing. With flour.', stitch: 'I was in the area. I live in the area.', fern: 'I am HERE! Where are the toys?', bruno: 'Shut the cafe for an hour. Put a sign up.', tock: 'Am I early? Or very late?', posy: 'No post today. Just me!', luna: 'Good evening. I followed a star here.' }[f.town] || 'Hello!'), 1500); ACTOR.go(V.W * .34, 'wave', { run: true }); S.pet.fun = SIM.clamp(S.pet.fun + 8); changed(); UI.tray(); return true;
  }
  const kept = r => r.keep && setTimeout(() => { fx('win'); UI.toast('k-' + r.keep, DATA.KEEPSAKES[r.keep][1], `A present: ${DATA.KEEPSAKES[r.keep][0].replace(/^(The|An?) /, w => w.toLowerCase())}`); }, 900);
  function gone() { G.guest = null; bub(); if (G.sub === 'guest') UI.sub(null); else UI.tray(); }
  function bye() {
    const g = G.guest, S = G.S; if (!g || g.bye) return; if (g.play) finish(0, true); g.bye = 1; const gift = SIM.guestGift(S, g.f, g.got); walk(W() + 26, false, gone); g.tx = W() + 26; if (g.f.town) chat(any(['Lovely to see you. My turn next time.', 'Thank you for having me.', 'I will see myself out. I know where the door is now.']), 3); if (!A.busy) react('wave'); talk(kid() ? 'Bye bye!' : `See you, ${g.f.name}!`);
    if (gift) setTimeout(() => UI.toast(gift.icon, `${g.f.name} left you ${gift.text}.`, 'A little thank you'), 1400); SIM.play(S, 14, 'charm', 1.5); S.pet.love = SIM.clamp(S.pet.love + 6); changed(); if (G.sub === 'guest') UI.sub(null); else UI.tray();
  }

  // ---- games for three: your pet, its friend and your thumb ----
  function finish(q, quiet) {
    const g = G.guest, k = g.play?.id; g.play = null; A.force = false; g.left = Math.max(g.left, 45); g.wait = 4; if (quiet) { ACTOR.setAct('idle'); act('idle', 2); return; }
    const r = SIM.playdate(G.S, g.f, q); kept(r); g.got += r.up; hearts(3 + q * 5); fx(q > .6 ? 'win' : 'good'); if (r.level) UI.toast('love', `${G.S.pet.name} and ${name()}: ${r.level}.`, 'Closer friends'); changed(); UI.tray(); return k;
  }
  const PLAY = {
    // Keep the ball in the air. Tap as it reaches whoever is catching.
    ball: {
      start(c) { ACTOR.go(W() * .24, 'idle', HOLD); walk(W() * .76, true, () => act('idle', 99)); c.w = 1.4; c.n = 0; c.to = 0; c.k = 0; c.dur = 1.8; }, at: c => c.to ? G.guest.x : A.x,
      step(c, dt) { if ((c.w -= dt) > 0) return; if (c.drop) { if ((c.drop += dt) > 1.1) { const f = G.guest.f, best = f.rally || 0; f.rally = Math.max(best, c.n); finish(Math.min(1, c.n / 12)); UI.toast('ball', c.n > best && best ? `${c.n} in a row. A new record!` : `${c.n} in a row.`, 'Keepy-uppy'); react(c.n > 4 ? 'celebrate' : 'giggle'); act(c.n > 4 ? 'celebrate' : 'giggle', 2); } return; } c.k += dt / c.dur; if (c.k > 1.2) this.miss(c); },
      miss(c) { c.drop = .01; fx('nope'); ACTOR.setAct('topple', HOLD); act('giggle', 99); },
      tap(c) { if (c.w > 0 || c.drop || c.k < .3) return; if (c.k < .8) return this.miss(c); c.n++; fx('bounce'); buzz(15); WORLD.puff('spark', this.at(c), V.ground - 44, 4); if (c.to) act('jump', 99); else ACTOR.setAct('jump', HOLD); c.last = c.to; c.to ^= 1; c.k = 0; c.dur = Math.max(.8, 1.7 - c.n * .055); setTimeout(() => { if (G.guest?.play !== c || c.drop) return; if (c.last) act('idle', 99); else ACTOR.setAct('idle', HOLD); }, 420); },
      draw(c) { const a = c.to ? A.x : G.guest.x, b = this.at(c), k = c.drop ? 1 : Math.min(1.1, Math.max(0, c.k)), x = a + (b - a) * k, y = c.drop ? V.ground - 8 - Math.abs(Math.cos(c.drop * 6)) * 14 * (1.1 - c.drop) : V.ground - 44 - Math.sin(Math.min(1, k) * Math.PI) * 52; cx.drawImage(ART.icon('ball'), x - 9 | 0, y - 9 | 0); if (c.w <= 0 && !c.drop) { const ok = c.k >= .8; cx.lineWidth = 2; for (const [r, col] of [[13, '#fff3dc'], [13 + Math.max(0, 1 - c.k) * 34, ok ? '#77e08a' : '#ffc145']]) { cx.strokeStyle = col; cx.beginPath(); cx.arc(b, V.ground - 44, r, 0, 7); cx.stroke(); } } tell(c.n > 2 ? '' + c.n : 'Tap when the ring closes'); },
    },
    // Two dancers, two different moves. Tap either one to change its step until they match.
    dance: {
      start(c) { ACTOR.go(W() * .28, 'dance', HOLD); walk(W() * .72, true, () => { }); c.w = 1.2; c.left = 24; c.n = 0; c.song = 0; this.mix(c); }, mix(c) { c.a = R() * 4 | 0; c.b = (c.a + 1 + (R() * 3 | 0)) % 4; c.shift = 3.6; c.hit = 0; }, show(c) { ACTOR.setAct(MOVES[c.a], HOLD); act(MOVES[c.b], 99); },
      step(c, dt) { if (c.w > 0) { if ((c.w -= dt) <= 0) { ACTOR.setAct('idle'); this.show(c); } return; } if ((c.song -= dt) < 0) { c.song = 4; SND.sing(G.S.pet); G.song = null; } c.left -= dt; if (c.hit) { if ((c.hit -= dt) <= 0) { this.mix(c); this.show(c); } } else if ((c.shift -= dt) < 0) { c.shift = 3.6; c.b = (c.b + 1) % 4; if (c.a === c.b) c.b = (c.b + 1) % 4; this.show(c); } if (c.left <= 0 && !c.hit) { SND.stopSong(); const n = c.n; finish(Math.min(1, n / 6)); UI.toast('music', n ? `${n} moves in perfect step.` : 'Two dancers, two completely different songs.', 'Dance party'); react(n > 2 ? 'adore' : 'giggle'); act('celebrate', 2); } },
      tap(c, x) { if (c.w > 0 || c.hit) return; if (Math.abs(x - A.x) < Math.abs(x - G.guest.x)) c.a = (c.a + 1) % 4; else c.b = (c.b + 1) % 4; fx('tap'); c.shift = 3.6; this.show(c); if (c.a === c.b) { c.n++; c.hit = 1.3; fx('good'); buzz(25); hearts(6); } },
      draw(c) { tell(c.w > 0 ? 'Dance party!' : c.hit ? 'In step!' : c.n ? `${Math.ceil(c.left)}` : 'Tap a dancer to change its step. Make them match'); },
    },
    // There and back twice. Tapping cheers your pet on.
    race: {
      start(c) { ACTOR.go(28, 'idle', HOLD); walk(28, true, () => { G.guest.dir = 1; act('idle', 99); }); c.w = 3; c.p = c.g = c.up = 0; c.v = 38 + G.guest.f.g.energy * .12 + R() * 8; },
      step(c, dt) {
        const g = G.guest, L = W() - 56, D = L * 4; if (c.w > 0) { const q = Math.ceil(c.w); c.w -= dt; if (g.tx !== null || A.tx !== null) c.w = Math.max(c.w, .8); if (Math.ceil(c.w) !== q) fx('tap'); if (c.w <= 0) { fx('wake'); ACTOR.setAct('run', HOLD); A.force = true; act('run', 99); } return; }
        if (c.end) { if ((c.end -= dt) <= 0) { const w = c.won; finish(w ? 1 : .6); UI.toast(w ? 'star' : 'good', w ? `${G.S.pet.name} wins by a whisker!` : `${name()} wins this time.`, 'The big race'); } return; }
        c.up = Math.max(0, c.up - dt * 1.7); c.p += (30 + G.S.pet.g.energy * .1 + Math.min(4, c.up) * 11) * dt; c.g += (c.v + Math.sin(G.t * 1.3) * 9) * dt; const put = q => { const n = q / L | 0, r = q % L; return n % 2 ? [W() - 28 - r, -1] : [28 + r, 1]; }; [A.x, A.dir] = put(Math.min(D - .1, c.p)); [g.x, g.dir] = put(Math.min(D - .1, c.g));
        if (c.p >= D || c.g >= D) { c.won = c.p >= c.g; c.end = 1.6; A.force = false; ACTOR.setAct(c.won ? 'celebrate' : 'flop', HOLD); act(c.won ? 'flop' : 'celebrate', 99); g.x = Math.min(W() - 28, g.x + (Math.abs(g.x - A.x) < 26 ? 34 : 0)); }
      },
      tap(c) { if (c.w > 0 || c.end) return; c.up += .55; fx('tap'); WORLD.puff('note', A.x, V.ground - 54, 1); },
      draw(c) { const L = (W() - 56) * 4; tell(c.w > 0 ? `${Math.ceil(c.w)}` : c.end ? (c.won ? 'We won!' : `${name()} wins!`) : 'Tap fast to cheer!'); if (c.w <= 0) [[c.p, '#ff6b5e'], [c.g, '#8fd3ff']].forEach(([q, col], i) => { cx.fillStyle = '#2a1a38'; cx.fillRect(10, V.top + 20 + i * 8, W() - 20, 6); cx.fillStyle = col; cx.fillRect(11, V.top + 21 + i * 8, (W() - 22) * Math.min(1, q / L) | 0, 4); }); },
    },
  };
  function begin(k) { const g = G.guest; if (!g || g.bye || g.play) return; if (!here() || G.S.pet.energy < 8) return talk(BRAIN.say(G.S.pet, 'sleep')); MOMENTS.cancel(); hush(); noJudge(); G.tool = null; G.ball = null; G.proud = null; ACTOR.setAct('idle'); g.play = { id: k }; g.emo = null; PLAY[k].start(g.play); }
  function snack(k) {
    const g = G.guest, r = SIM.guestSnack(G.S, g.f, k); if (!r) return; kept(r); g.got += r.up; g.fed = 1; g.eat = k; fx('eat'); act('eat', 1.7, () => { g.eat = null; if (r.fav) { act('adore', 2.4); hearts(7); fx('good'); emo('love'); UI.toast(k, `${name()}'s favourite is ${DATA.FOODS[k].name.toLowerCase()}. Worth remembering.`); } else { act('love', 1.6); voice('happy', 3); } });
    if (here() && !A.busy) { if (G.S.pet.g.greedy > 60 && R() < .5) { react('beg', { d: 2.6 }); talk(kid() ? 'Me too?' : 'And for me? I live here.'); } else react('near', { d: 2 }); } changed(); UI.tray();
  }

  // ---- what they do when left to it, by room ----
  const IDEAS = { living: ['dance', 'copy', 'giggle', 'sing', 'chase'], kitchen: ['beg', 'copy', 'giggle', 'sit'], bath: ['splash', 'copy', 'giggle'], bedroom: ['bounce', 'giggle', 'read', 'sit'], garden: ['chase', 'chase', 'copy', 'roll', 'jump'] };
  function idle() {
    const g = G.guest; if (g.f.town && !g.sayT && R() < .6 && !G.sheet && !G.bub) { g.wait = 6 + R() * 5; act('look', 3.4); return remark(); }
    const S = G.S, free = !A.busy && !G.sheet && !G.sub && !G.judge && !G.tool && A.act !== 'carry' && !G.ball?.carry && !A.held && !D; let k = any(IDEAS[G.room]); if (k === g.lastK) k = any(IDEAS[G.room]); g.lastK = k; g.wait = 5 + R() * 5;
    if (k === 'beg') { if (!g.fed) emo('cookie', 3); return act(g.fed ? 'sit' : 'beg', 3); } if (!free) return act(any(['look', 'sit', 'wave']), 3); S.pet.fun = SIM.clamp(S.pet.fun + 2);
    if (k === 'chase') { const l = A.x < W() / 2; ACTOR.go(l ? W() - 30 : 30, 'giggle', { run: true, d: 1.6 }); return walk(l ? W() - 58 : 58, true, () => act('jump', 1.4)); }
    if (k === 'copy') { const a = any(['spin', 'stretch', 'tail', 'wave', 'roll']); act(a, 2); return setTimeout(() => G.guest === g && !g.play && here() && !A.busy && ACTOR.setAct(a), 900); }
    act(k, 3.2); if (Math.abs(A.x - g.x) < 30) ACTOR.go(g.x > W() / 2 ? g.x - 44 : g.x + 44, k, { d: 3 }); else ACTOR.setAct(k, { d: 3 }); if ((g.f.rel || 0) > 40 && R() < .5) hearts(3);
  }
  function step(dt) {
    const g = G.guest, S = G.S; if (!g) return; if (G.game || G.cine) return; if (!here()) return gone();
    if (g.room !== G.room) { if (g.bye) return gone(); if (g.play) finish(0, true); g.room = G.room; const l = A.x < W() / 2; g.x = l ? -16 : W() + 16; g.eat = null; walk(l ? W() * .3 : W() * .7, true, () => act('look', 1.6)); if (l) ACTOR.go(W() * .68, 'look'); else ACTOR.go(W() * .32, 'look'); UI.tray(); }
    if (g.sayT > 0 && (g.sayT -= dt) <= 0) g.sayT = 0; g.t += dt; if (g.tx !== null) { const d = g.tx - g.x, v = (g.run ? 74 : 40) * dt; g.dir = Math.sign(d) || g.dir; if (Math.abs(d) <= v) { g.x = g.tx; g.tx = null; const f = g.then; g.then = null; if (f) f(); else act('idle', 2); } else g.x += Math.sign(d) * v; if (G.guest !== g) return; }
    if (g.play) { if (!G.sheet) PLAY[g.play.id].step(g.play, dt); return; } if (g.bye || g.tx !== null) return; if (!G.sheet) g.left -= dt; g.wait = (g.wait ?? 3) - dt;
    if (g.left < 0) return bye(); if (g.t > g.d) { const f = g.then; g.then = null; if (f) f(); else if (g.wait < 0) idle(); else act('idle', 1.5); }
  }
  function tap(x, y) {
    const g = G.guest; if (!g || g.bye || !here()) return false; if (g.play) { PLAY[g.play.id].tap(g.play, x, y); return true; } if (G.tool || Math.abs(x - g.x) > 20 || Math.abs(x - A.x) < Math.abs(x - g.x) || y < V.ground - 64 || y > V.ground + 4) return false;
    buzz(10); fx('purr'); act(any(['adore', 'giggle', 'love']), 1.6); voice('happy', 3); WORLD.puff('heart', g.x, V.ground - 46, 3); if (G.sub !== 'guest' && !G.sub) UI.sub('guest'); return true;
  }
  function draw() {
    const g = G.guest; if (!g) return; const run = g.tx !== null || g.act === 'run', o = { dir: g.dir * .5, ...ACTOR.ACT[g.act](g.t), wag: G.t * 5 }; if (run) o.dir = g.dir; const y = V.ground - 5 - (o.z || 0); shadow(g.x, V.ground - 4, 15); stamp(ART.pet(g.f.species, g.f.g, ACTOR.flow(g.body ||= {}, { ...(g.f.town ? { stage: g.f.stage, hat: g.f.wear, ...(g.sayT > 0 ? { mouth: Math.sin(G.t * 14) > 0 ? 'open' : 'smile' } : {}) } : {}), ...o }, g.x, o.z || 0, g.act)), g.x + (o.ox || 0), y, o.rot);
    if (g.act === 'eat' && g.eat) { const h = 18 - Math.min(3, g.t * 2 | 0) * 5; cx.drawImage(ART.icon(g.eat), 0, 18 - h, 18, h, g.x - 9 | 0, y - 26 + 18 - h | 0, 18, h); }
    if (g.emo) { if (G.t - g.emo.t > g.emo.s) g.emo = null; else { const X = Math.max(3, Math.min(V.W - 25, g.x - 11)) | 0, Y = V.ground - 82; cx.fillStyle = '#2a1a38'; cx.fillRect(X, Y, 22, 22); cx.fillStyle = '#fff'; cx.fillRect(X + 2, Y + 2, 18, 18); cx.drawImage(ART.icon(g.emo.icon), X + 3, Y + 3, 16, 16); } }
  }
  const over = () => { const g = G.guest, c = g?.play; bub(); if (c && !G.sheet) PLAY[c.id].draw(c); };
  globalThis.visit = visit; globalThis.GUEST = { step, tap, draw, over, begin, snack, bye };
})();
