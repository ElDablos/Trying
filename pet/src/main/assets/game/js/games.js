// Minigames. Each factory gets an api { x: context, V, S, pet(pose, x, y), end(score), fx } and returns
// { update(dt), draw(t), down, move, up, score }. The player's own pet is always the star.
(() => {
  const { V, puff } = WORLD, R = Math.random, say = (x, s, X, Y, c = '#fff', z = 12) => { x.font = `600 ${z}px GamePixel, monospace`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = '#2a1a38'; x.strokeText(s, X, Y); x.fillStyle = c; x.fillText(s, X, Y); };
  const hearts = (x, n) => { for (let i = 0; i < n; i++) x.drawImage(ART.icon('love'), 6 + i * 15, V.top - 8); };
  const GAMES = {};

  GAMES.catch = a => {
    const g = { score: 0 }; let px = V.W / 2, tx = px, lives = 3, items = [], spawn = .5, time = 0, combo = 0, hurt = 0, happy = 0, dir = 0; const F = ['apple', 'berry', 'carrot', 'corn', 'pumpkin'], y0 = V.bottom - 10;
    g.move = g.down = (x) => { tx = Math.max(16, Math.min(V.W - 16, x)); };
    g.update = dt => {
      time += dt; const d = tx - px; px += Math.sign(d) * Math.min(Math.abs(d), 260 * dt); dir = Math.abs(d) > 2 ? Math.sign(d) : 0; hurt -= dt; happy -= dt;
      if ((spawn -= dt) < 0) { spawn = Math.max(.32, .95 - time * .011) * (.7 + R() * .6); const bad = R() < Math.min(.34, .12 + time * .003), star = !bad && R() < .06; items.push({ x: 14 + R() * (V.W - 28), y: V.top - 10, v: 60 + time * 1.3 + R() * 25, k: bad ? 'thorn' : star ? 'star' : F[R() * F.length | 0], bad }); }
      for (const o of items) { o.y += o.v * dt; const hit = Math.abs(o.x - px) < 20 && o.y > y0 - 46 && o.y < y0 - 8; if (hit) { o.gone = 1; if (o.bad) { if (hurt <= 0) { lives--; hurt = 1; combo = 0; a.fx('hit'); a.buzz(60); } } else { combo++; happy = .35; g.score += o.k === 'star' ? 5 : 1 + Math.min(3, combo / 8 | 0); a.fx(o.k === 'star' ? 'coin' : 'pop'); puff('spark', o.x, o.y, 5, { d: .5 }); } } else if (o.y > V.bottom + 8) { o.gone = 1; if (!o.bad) combo = 0; } }
      items = items.filter(o => !o.gone); if (lives <= 0) a.end(g.score);
    };
    g.draw = (x, t) => { a.back('garden', t); for (const o of items) { if (o.bad) x.drawImage(WORLD.pb('thorn', 18, 18, B => { for (let i = 0; i < 8; i++) B.l(9, 9, 9 + Math.cos(i * .785) * 7, 9 + Math.sin(i * .785) * 7, 1.6, ART.C.purple, .5); B.e(9, 9, 4.6, 4.6, ART.C.purple); }), o.x - 9 | 0, o.y - 9 | 0); else x.drawImage(ART.icon(o.k), o.x - 9 | 0, o.y - 9 | 0); } if (hurt <= 0 || (t * 14 & 1)) a.pet({ dir, walk: dir ? t * 2.6 % 1 : null, arms: 'up', eye: hurt > 0 ? 'dizzy' : happy > 0 ? 'happy' : 'open', mouth: hurt > 0 ? 'cry' : 'open', ly: -1 }, px, y0); hearts(x, lives); if (combo >= 8) say(x, `x${1 + Math.min(3, combo / 8 | 0)}`, px, y0 - 74, '#ffe27a'); };
    return g;
  };

  GAMES.hop = a => {
    const g = { score: 0 }; let px = V.W / 2, py = 0, vy = 210, cam = 0, tx = px, face = 0, best = 0, sq = 0; const base = V.bottom - 12; let plats = [{ x: V.W / 2, y: 0, w: 70, k: 'ground' }], topY = 0;
    const grow = () => { while (topY < cam + (V.bottom - V.top) + 60) { const lv = Math.min(1, topY / 3500); topY += 34 + R() * 20 + lv * 16; const r = R(); plats.push({ x: 20 + R() * (V.W - 40), y: topY, w: 36 - lv * 10, k: r < .08 ? 'spring' : r < .1 + lv * .25 ? 'move' : r < .16 + lv * .38 ? 'puff' : 'cloud', s: R() * 6, star: R() < .16 }); } }; grow();
    g.move = g.down = x => { tx = x; };
    g.update = dt => {
      const d = tx - px; px += Math.max(-190, Math.min(190, d * 9)) * dt; face = Math.abs(d) > 5 ? Math.sign(d) : 0; const oy = py; vy -= 430 * dt; py += vy * dt; sq *= .85;
      for (const p of plats) { if (p.k === 'move') p.x += Math.sin(performance.now() / 700 + p.s) * 34 * dt; if (p.gone) continue; if (p.star && Math.abs(p.x - px) < 18 && py < p.y + 26 && py + 40 > p.y) { p.star = 0; g.bonus = (g.bonus || 0) + 3; a.fx('coin'); puff('spark', p.x, base - (p.y + 14 - cam), 6, { d: .5 }); } if (vy < 0 && oy >= p.y && py <= p.y && Math.abs(p.x - px) < p.w / 2 + 9) { py = p.y; vy = p.k === 'spring' ? 390 : 232; sq = .22; a.fx(p.k === 'spring' ? 'throw' : 'bounce'); if (p.k === 'puff') p.gone = 1; puff('spark', px, base - (py - cam), 3, { d: .4, vy: 10 }); } }
      cam = Math.max(cam, py - (V.bottom - V.top) * .42); best = Math.max(best, py); g.score = Math.round(best / 20) + (g.bonus || 0); plats = plats.filter(p => p.y > cam - 30); grow(); if (py < cam - 40) { a.fx('hit'); a.end(g.score); }
    };
    g.draw = (x, t) => { const k = Math.min(1, cam / 4200); a.sky(k, t, cam); for (const p of plats) { if (p.gone) continue; const Y = base - (p.y - cam) | 0; if (p.k === 'ground') { x.fillStyle = '#86c85c'; x.fillRect(0, Y, V.W, V.H - Y); x.fillStyle = '#b6e487'; x.fillRect(0, Y, V.W, 2); continue; } const w = Math.round(p.w), c = p.k === 'move' ? 'blue' : p.k === 'puff' ? 'pink' : 'white'; x.drawImage(WORLD.pb('pl' + c + w, 50, 18, B => { const m = 25; B.e(m, 9, w / 2, 5, ART.C[c], { n: 3 }); B.e(m - w * .25, 6, 6, 4.4, ART.C[c], { sep: false }); B.e(m + w * .2, 5.6, 7, 4.8, ART.C[c], { sep: false }); }), p.x - 25 | 0, Y - 4); if (p.k === 'spring') x.drawImage(WORLD.pb('spr', 16, 14, B => { B.e(7.5, 4, 6, 2.4, ART.C.red); B.box(3, 7, 9, 1, ART.C.grey[3]); B.box(4, 9, 7, 1, ART.C.grey[3]); B.box(3, 11, 9, 1, ART.C.grey[3]); }), p.x - 8 | 0, Y - 12); if (p.star) x.drawImage(ART.icon('star'), p.x - 9 | 0, Y - 26 + Math.round(Math.sin(t * 4) * 2)); } a.pet({ dir: face, arms: vy > 0 ? 'up' : 'out', eye: vy > 0 ? 'happy' : 'wide', mouth: vy > 0 ? 'open' : 'o', sq: sq - (vy > 120 ? .06 : 0), flap: t * 14 }, px, base - (py - cam), true); if (cam < 40) say(x, 'Slide to steer', V.W / 2, V.top + 60); };
    return g;
  };

  GAMES.echo = a => {
    const g = { score: 0 }; let seq = [], i = 0, phase = 'wait', T = .8, lit = -1, litT = 0, mood = 'open'; const col = [['#ff6b5e', '#ffb0a0'], ['#ffc145', '#ffe9a0'], ['#2bb3a3', '#9cf0e0'], ['#6f8df0', '#c0d0ff']], s = Math.min(54, (V.W - 22) / 2), gx = V.W / 2 - s - 3, h2 = Math.min(38, (V.bottom - V.top) * .19), gy = V.bottom - h2 * 2 - 10;
    const rect = k => [gx + (k & 1) * (s + 6), gy + (k >> 1) * (h2 + 6), s, h2], flash = k => { lit = k; litT = .28; a.fx('pad', k); };
    g.down = (x, y) => { if (phase !== 'you') return; for (let k = 0; k < 4; k++) { const [X, Y, w, h] = rect(k); if (x > X && x < X + w && y > Y && y < Y + h) { flash(k); if (seq[i] === k) { if (++i === seq.length) { g.score = seq.length; phase = 'wait'; T = 1; mood = 'happy'; a.puffs('note'); } } else { mood = 'dizzy'; a.fx('bad'); a.buzz(80); phase = 'over'; T = 1.1; } } } };
    g.update = dt => { litT -= dt; if (litT < 0) lit = -1; T -= dt; if (T > 0) return; if (phase === 'wait') { seq.push(R() * 4 | 0); i = 0; phase = 'show'; mood = 'open'; T = .3; } else if (phase === 'show') { if (i < seq.length) { flash(seq[i++]); T = Math.max(.24, .52 - seq.length * .018); } else { phase = 'you'; i = 0; } } else if (phase === 'over') a.end(g.score); };
    g.draw = (x, t) => { a.back('living', t); a.pet({ eye: mood === 'open' && lit >= 0 ? 'wide' : mood, mouth: lit >= 0 ? 'sing' : mood === 'dizzy' ? 'cry' : 'smile', arms: lit >= 0 ? (lit & 1 ? 'wave' : 'up') : 'down', dir: lit < 0 ? 0 : lit & 1 ? 1 : -1, bob: lit >= 0 ? 1 : 0 }, V.W / 2, gy - 12); for (let k = 0; k < 4; k++) { const [X, Y, w, h] = rect(k), on = lit === k; x.fillStyle = '#2a1a38'; x.fillRect(X - 1, Y - 2, w + 2, h + 4); x.fillRect(X - 2, Y - 1, w + 4, h + 2); x.fillStyle = col[k][on ? 1 : 0]; x.fillRect(X, Y, w, h); x.fillStyle = on ? '#fff' : col[k][1]; x.fillRect(X + 2, Y + 2, w - 4, 2); x.fillStyle = 'rgba(42,26,56,.25)'; x.fillRect(X, Y + h - 4, w, 4); } say(x, phase === 'you' ? 'Your turn' : phase === 'show' ? 'Listen' : phase === 'over' ? 'Oh no!' : seq.length ? 'Yes!' : 'Ready?', V.W / 2, V.top + 20, '#ffe27a', 14); };
    return g;
  };

  GAMES.mind = a => {
    const g = { score: 0 }; let round = 0, you = -1, it = -1, T = 0, phase = 'pick', plan = BRAIN.rpsGuess(a.S), res = 0, wins = 0, loss = 0; const names = ['Rock', 'Paper', 'Scissors'], s = Math.min(42, (V.W - 24) / 3), Y0 = V.bottom - s - 14, TOT = 9;
    const hand = k => WORLD.pb('rps' + k, 30, 30, B => { const Q = ART.C.tan; if (k === 0) { B.e(14, 16, 9, 8, ART.C.grey); B.e(10, 11, 3, 2, ART.C.grey, { tone: 5, sep: false }); } if (k === 1) { B.e(14, 15, 9, 11, ART.C.cream, { n: 7 }); for (const y of [9, 13, 17, 21]) B.box(8, y, 12, 1, ART.C.blue[4]); } if (k === 2) { B.l(9, 5, 19, 20, 1.6, ART.C.grey); B.l(19, 5, 9, 20, 1.6, ART.C.grey); B.e(8, 22, 4, 4, ART.C.red); B.e(20, 22, 4, 4, ART.C.red); B.e(8, 22, 1.6, 1.6, Q, { sep: false }); B.e(20, 22, 1.6, 1.6, Q, { sep: false }); } });
    g.down = (x, y) => { if (phase !== 'pick' || y < Y0 - 4) return; const k = Math.floor((x - (V.W / 2 - s * 1.5 - 6)) / (s + 6)); if (k < 0 || k > 2) return; you = k; it = plan; phase = 'count'; T = .9; a.fx('tap'); };
    g.update = dt => { if (phase === 'pick') return; T -= dt; if (T > 0) return; if (phase === 'count') { res = (you - it + 3) % 3; phase = 'show'; T = 1.3; if (res === 1) { wins++; g.score = wins; a.fx('good'); } else if (res === 2) { loss++; a.fx('bad'); } else a.fx('tap'); const F = a.S.foe; F[res === 1 ? 'l' : res === 2 ? 'w' : 'd']++; BRAIN.rpsLearn(a.S, you); } else { if (++round >= TOT) return a.end(wins); plan = BRAIN.rpsGuess(a.S); phase = 'pick'; } };
    g.draw = (x, t) => { a.back('living', t); const sh = phase === 'show'; a.pet({ eye: sh ? (res === 2 ? 'happy' : res === 1 ? 'sad' : 'wide') : phase === 'count' ? 'closed' : 'open', mouth: sh ? (res === 2 ? 'open' : res === 1 ? 'frown' : 'o') : 'smile', arms: phase === 'count' ? (t * 8 & 1 ? 'up' : 'out') : sh && res === 2 ? 'up' : 'mouth', lx: phase === 'pick' ? Math.sin(t * 2) : 0 }, V.W / 2, Y0 - 14); if (sh) { x.drawImage(hand(you), V.W / 2 - 66, Y0 - 62); x.drawImage(hand(it), V.W / 2 + 38, Y0 - 62); say(x, 'You', V.W / 2 - 52, Y0 - 66, '#fff', 10); say(x, a.S.pet.name.slice(0, 8), V.W / 2 + 52, Y0 - 66, '#fff', 10); }
      for (let k = 0; k < 3; k++) { const X = V.W / 2 - s * 1.5 - 6 + k * (s + 6); x.fillStyle = '#2a1a38'; x.fillRect(X - 1, Y0 - 2, s + 2, s + 4); x.fillRect(X - 2, Y0 - 1, s + 4, s + 2); x.fillStyle = you === k && phase !== 'pick' ? '#ffc145' : '#fff3dc'; x.fillRect(X, Y0, s, s); x.drawImage(hand(k), X + s / 2 - 14 | 0, Y0 + s / 2 - 15 | 0); }
      say(x, sh ? ['Draw', 'You win!', 'Predicted!'][res] : phase === 'count' ? 'Hmm...' : 'Pick one', V.W / 2, V.top + 20, '#ffe27a', 14); say(x, `You ${wins}  :  ${loss} ${a.S.pet.name.slice(0, 8)}   (${Math.min(round + 1, TOT)}/${TOT})`, V.W / 2, V.top + 34, '#fff', 9); };
    return g;
  };
  // Coins earned for a score.
  const pay = { catch: s => Math.min(45, Math.round(s * .55)), hop: s => Math.min(45, Math.round(s * .28)), echo: s => Math.min(45, s * 4), mind: s => s * 5 };
  globalThis.GAMES = { make: GAMES, pay };
})();
