// Things you do together. The pet starts small shared moments, learns which ones you answer, and those become your rituals.
// Also makes the furniture touchable, for you and for the pet.
(() => {
  const R = Math.random, W = () => V.W, P = () => G.S.pet, baby = () => P().stage === 'baby', kid = () => baby() || P().stage === 'child';
  const say = (b, k, o) => talk(VOICE.line(b, k, o));
  const cheer = (n = 5) => WORLD.puff('heart', A.x, V.ground - 50, n, { w: 34 });
  const M = { cur: null, wait: 22, last: '' };
  const LABEL = { hide: 'Hide and seek', five: 'High fives', hic: 'Curing hiccups', itch: 'Finding the itch', stare: 'Staring contests', gift: 'Little presents', bug: 'Butterfly watching', duet: 'Singing together', cook: 'Cooking together', shake: 'The secret handshake' };

  // ---- learning which moments you enjoy ----
  function record(k, ok) {
    const S = G.S, r = (P().brain.rit ||= {})[k] ||= [0, 0]; r[1] = SIM.clamp(r[1] + (ok ? .2 : -.25), -1.5, 1.5); if (!ok) return; r[0]++;
    if (r[0] === 6) { SIM.note(S, 'love', `${LABEL[k]}. That is our thing now.`); SIM.remember(S, 'rit' + k, 'love', `${LABEL[k].toLowerCase()} became our thing`); UI.toast('love', `${LABEL[k]}: ${P().name} calls it your thing now.`, 'A new ritual'); P().bond = SIM.clamp(P().bond + 2); }
  }
  function end(ok) { const c = M.cur; if (!c) return; M.cur = null; M.last = c.k; M.wait = 50 + R() * 50; record(c.k, ok); if (ok) SIM.play(G.S, 7, 'charm', .8); changed(); }
  // Something more important happened: stop without counting it against the moment.
  function cancel() { const c = M.cur; if (!c) return; M.cur = null; M.wait = 45; if (c.on) { A.x = W() / 2; A.z = 0; } ACTOR.setAct('idle'); }
  function begin(k) { if (!here() || M.cur) return false; hush(); noJudge(); M.cur = { k, t: 0, n: 0 }; MO[k].start(M.cur); return true; }
  function due() {
    const S = G.S, p = P(); if (M.cur || M.wait > 0 || G.judge || G.bub || G.sheet || G.tool || G.sub || G.guest || G.ball?.live || p.sick || p.brat || p.energy < 18 || p.food < 18 || p.bladder > 80 || S.tut < 2 || !S.light) return false;
    const B = p.brain.rit || {}, w = Object.keys(MO).filter(k => MO[k].w() > 0).map(k => [k, MO[k].w() * Math.exp(B[k]?.[1] || 0) * (k === M.last ? .1 : 1)]); let r = R() * w.reduce((a, b) => a + b[1], 0); for (const [k, v] of w) if ((r -= v) <= 0) return begin(k); return false;
  }

  // ---- hide and seek: two places in every room, and from the third round on it may run out to the village ----
  // One hint at a time: a new one takes the place of the last.
  const tip = (icon, text, title) => { for (const e of document.querySelectorAll('.toast.tip')) e.remove(); UI.toast(icon, text, title); document.querySelector('.toast:last-child')?.classList.add('tip'); };
  const HOMES = ['living', 'kitchen', 'bath', 'bedroom', 'garden'], NAME = { living: 'the living room', kitchen: 'the kitchen', bath: 'the bathroom', bedroom: 'the bedroom', garden: 'the garden' };
  const CLUE = { living: 'Something giggled near the sofa cushions.', kitchen: 'You can hear chewing somewhere.', bath: 'You hear a tiny splash.', bedroom: 'Something creaked, softly, like a bed.', garden: 'A bird is telling somebody off outside.' };
  const EMPTY = { living: [['One lonely sock.', 'A spider. It waves.'], ['Just packing paper.', 'A very old biscuit.']], kitchen: [['Only leftovers.', 'Brr. Just milk.'], ['Yesterday\'s soup.', 'A wooden spoon.']], bath: [['Only bubbles.', 'Just the duck.'], ['Towels. So many towels.', 'Three odd socks.']], bedroom: [['Three pillows in a row. Sneaky!'], ['A jack in the box!', 'Only teddy.']], garden: [['A very surprised sparrow.', 'Just leaves.'], ['Rain water. And a frog.', 'One wet apple.']] };
  const lvl = () => Math.min(3, (G.S.count.seek || 0) / 2 | 0), step5 = r => HOMES.indexOf(r);
  const shut = (c, i, r = G.room) => { const o = c.open[r + i]; return o === undefined ? 0 : Math.max(0, Math.min(1, (G.t - o) * 5, (2.2 - (G.t - o)) * 4)); };
  const warmth = c => { if (c.town) return 'Not a sound in the whole house.'; const d = Math.abs(step5(c.room) - step5(G.room)); return d === 0 ? 'Hot! Very, very close.' : d === 1 ? 'Warm. Next door, maybe?' : d === 2 ? 'Cool. Further along.' : 'Ice cold. The other end of the house.'; };
  const pick = (c, not) => { c.room = any(HOMES.filter(r => r !== not)); c.i = R() < .5 ? 1 : 0; };
  function seen(c, i) {   // you looked in place i of this room
    const k = G.room + i; if (shut(c, i) > .2) return; c.open[k] = G.t; c.tries++; const [x, y] = NOOK.at(G.room, i); fx(i ? 'rustle' : G.room === 'bath' ? 'water' : G.room === 'garden' || G.room === 'bedroom' ? 'rustle' : 'door'); buzz(12);
    if (c.town || c.room !== G.room || c.i !== i) { WORLD.puff(G.room === 'garden' ? 'crumb' : 'bub', x, y - 10, 5, { w: 20 }); return tip('games', `${any(EMPTY[G.room][i])} ${warmth(c)}`); }
    if (lvl() && !c.ran && R() < .25 + lvl() * .1) { c.ran = 1; delete c.open[k]; c.dash = { x, d: x > W() / 2 ? -1 : 1, t: 0 }; fx('wake'); SND.voice(P(), 'happy', 3); return tip('games', `Quick, press ${P().name}!`, 'Making a run for it'); }
    c.found = .01; delete c.open[k]; c.fx = x;
  }
  function gotcha(c) {
    const n = c.tries, town = c.dash; c.on = false; A.x = Math.max(30, Math.min(W() - 30, c.fx ?? c.dash.x)); end(true); found(n); react('celebrate'); cheer(7);
    say(['EEP!', 'Bubu!!'], ['You found me!', 'Again! Again!'], town ? ['Caught! My legs are too short for this.', 'So close! I nearly had you.'] : n < 2 ? ['First try?! Were you peeking?', 'How did you know?!'] : n > 5 ? ['I was in there for AGES.', 'I heard you looking everywhere. I had to bite my own foot.'] : ['How did you know?!', 'Fine. You are good at this.']);
  }
  function found(n, town) { const S = G.S; S.count.seek = (S.count.seek || 0) + 1; if (S.count.seek >= 10) SIM.award(S, 'seek'); if (town) SIM.award(S, 'streets'); fx('win'); buzz(40); tip('games', n < 2 ? 'Found on the very first look!' : `Found in ${n} looks.`, n < 4 ? 'Sharp eyes!' : 'Got you!'); }

  // Follow it out of the front door.
  function chase(c) { G.seek = { tries: c.tries, lvl: lvl() }; M.cur = null; M.wait = 60; A.x = W() / 2; A.z = 0; ACTOR.setAct('idle'); play('town'); G.seek = null; }

  // ---- the secret handshake: four touches you make up together, and it knows them from then on ----
  const SPOT = { h: ['Head', .3, 76], t: ['Tummy', .68, 72], f: ['Toes', .95, 67] }, zone = y => { const top = G.petTop || V.ground - 50, k = (y - top) / (V.ground - top); return k < .52 ? 'h' : k < .84 ? 't' : 'f'; }, words = q => [...q].map(k => SPOT[k][0].toLowerCase()).join(', ');
  const bop = k => { SND.note(SPOT[k][2], .3, { type: 'triangle', v: .4 }); buzz(12); const top = G.petTop || V.ground - 50; WORLD.puff('spark', A.x, top + (V.ground - top) * SPOT[k][1], 5, { w: 22 }); }, MOVE = { h: 'boop', t: 'giggle', f: 'feet' };
  function shaken() {
    const r = SIM.doShake(G.S); if (!r) return; fx(r.first ? 'win' : 'good'); buzz(40); react(r.first ? 'adore' : 'celebrate', { d: 1.6, then: () => react('five', { d: .8, then: () => WORLD.puff('spark', A.x, V.ground - 46, 10, { w: 24, vx: 60 }) }) }); cheer(r.first ? 9 : 4);
    say('Nyaa!', ['Our secret!', 'You did it! You did it!'], r.n % 10 === 0 ? [`That is ${r.n} times. Still nobody knows.`] : ['Nobody saw. Good.', 'Flawless. As agreed.', 'And that is how we do it.', 'Identity confirmed.', 'You may enter.']); changed();
  }
  let seq = [];
  // Every touch is listened to, so the handshake works at any time.
  function knock(x, y) { const k = P().shake; if (!k) return false; const t = performance.now(); seq = seq.filter(q => t - q[1] < 4500); seq.push([zone(y), t]); if (seq.slice(-4).map(q => q[0]).join('') !== k.q) return false; seq = []; bop(k.q[3]); if (A.held || A.z || ['eat', 'potty', 'bath'].includes(A.act)) { cheer(3); return true; } shaken(); return true; }

  const MO = {
    shake: {
      w: () => !SIM.canShake(G.S) ? 0 : P().shake ? .45 : 2.5,
      start(c) { c.q = ''; c.old = !c.fresh && P().shake?.q; A.x = Math.max(24, Math.min(W() - 24, A.x)); ACTOR.setAct('idle', { d: 99 }); if (c.old) say('Shake?', 'Secret handshake?', ['Halt. Secret handshake, please.', 'Who goes there? Prove it.', 'You know what to do.']); else { talk(kid() ? 'Secret handshake! You make it!' : 'We need a secret handshake. You start. Four moves.', 4); tip('love', `Press ${P().name}'s head, tummy or toes, four times, in any order you like.`, 'A secret handshake'); } },
      step(c, dt) { if (c.show !== undefined) { const i = Math.floor((c.show += dt) / .55); if (i !== c.i && i >= 0 && i < 4) { c.i = i; bop(c.q[i]); ACTOR.setAct(MOVE[c.q[i]], { d: 99 }); } if (i > 4) { const f = c.fresh; end(true); SIM.newShake(G.S, c.q); shaken(); tip('love', `${words(c.q).replace(/^./, q => q.toUpperCase())}. Do it whenever you like, it will always know.`, f ? 'The new handshake' : 'Your secret handshake'); } return; } if (A.act !== 'idle' && !A.busy) ACTOR.setAct('idle', { d: 99 }); if (c.t > (c.old ? 14 : 30)) { end(false); ACTOR.setAct('idle'); say('Buh.', 'Later, then.', ['Another time. It stays secret.', 'You forgot. I forgive you. Slowly.']); } },
      tap(c, x, y, on) {
        if (!on) return false; if (c.show !== undefined) return true; const k = zone(y); c.t = Math.min(c.t, 4);
        if (c.old && c.old[c.q.length] !== k) { c.q = ''; c.bad = (c.bad || 0) + 1; fx('nope'); react('tilt', { d: .8 }); if (c.bad > 1) tip('love', `It goes ${words(c.old)}.`, 'A little reminder'); else talk(kid() ? 'Nuh uh!' : 'That is what an impostor would do.'); return true; }
        c.q += k; bop(k); ACTOR.setAct(MOVE[k], { busy: true, d: .5 }); talk(SPOT[k][0] + '!', .8); if (c.q.length < 4) return true;
        if (c.old) { end(true); shaken(); return true; }
        if (new Set(c.q).size < 2) { c.q = c.q.slice(0, 3); talk(kid() ? 'Other place too!' : 'All the same? Anybody could guess that.', 2); return true; } c.show = -.6; c.i = -1; talk(kid() ? 'Now me!' : 'Got it. Watch.', 1.2); return true;
      },
      draw(c) { const n = c.show !== undefined ? Math.max(0, Math.min(4, c.i + 1)) : c.q.length, X = W() / 2 - 22, Y = V.ground + 12 | 0; for (let i = 0; i < 4; i++) { const on = i < n; cx.fillStyle = '#4a2f5e'; cx.fillRect(X + i * 12, Y, 9, 9); cx.fillStyle = on ? { h: '#ffd84a', t: '#ff9ec0', f: '#8fd3ff' }[c.q[i]] : '#fff6dc'; cx.fillRect(X + i * 12 + 1, Y + 1, 7, 7); } },
    },
    hide: {
      w: () => .9 + P().g.brave / 200,
      start(c) {
        say(['Hee!', 'Bip bip!'], ['Find me!', 'I hide! You look!'], ['Count to ten. No peeking.', 'You will never find me.']); fx('throw'); c.open = {}; c.tries = 0; ACTOR.go(R() < .5 ? 26 : W() - 26, 'idle', { run: true, busy: true, then: null });
        const n = G.S.count.seek || 0, out = !baby() && n > 1 && SIM.canStroll(G.S) && (!G.S.count.seekout || R() < .35);
        A.then = () => { c.on = true; c.t = 0; hush(); if (out) { c.town = 1; c.room = 'town'; G.S.count.seekout = (G.S.count.seekout || 0) + 1; fx('door'); tip('town', 'That was the front door! There is a note on the floor.', 'Hide and seek'); } else { pick(c, G.room); tip('games', `${P().name} is hiding in another room. Press anything big enough to hide in!`, 'Hide and seek'); } };
      },
      step(c, dt) {
        if (!c.on) return; c.tell = Math.max(0, (c.tell || 0) - dt); c.other = Math.max(0, (c.other || 0) - dt);
        if (c.found) { c.found += dt; if (c.found > .95) gotcha(c); return; }
        if (c.dash) { const d = c.dash; d.t += dt; if (d.t > .25) d.x += d.d * (118 + lvl() * 12) * dt; if (d.x < -26 || d.x > W() + 26) { c.dash = null; const was = G.room; pick(c, was); c.open = {}; tip('games', `Too quick for you! Now it is in another room. ${warmth(c)}`); } return; }
        if (c.town) { if (c.t > 150) { c.on = false; A.x = W() / 2; end(false); react('celebrate'); say('Hee!', 'I was OUTSIDE!', 'I was in the village the whole time. I had a bun.'); } return; }
        // It cannot help giggling. The better you get, the longer it holds it in.
        const at = G.room === c.room; if (at && (c.gig = (c.gig ?? 1.2) - dt) < 0) { c.gig = 3.6 + lvl() * 1.5 + R() * 2; c.tell = .9; c.look = R() < .6; SND.voice(P(), 'happy', 2); } if (lvl() > 1 && R() < dt / 9) c.other = .5;
        if (c.t > 14 && !c.clue) { c.clue = 1; tip('games', CLUE[c.room]); fx('crack'); } if (c.t > 45 && c.clue === 1) { c.clue = 2; tip('games', `A giggle, from ${NAME[c.room]}!`); SND.voice(P(), 'happy', 2); }
        if (c.t > 110) { c.on = false; A.x = W() / 2; end(false); react('celebrate'); say('Hee hee hee!', 'I win! I win!', 'I win. I have been in there for ages.'); }
      },
      tap(c, x, y) {
        if (!c.on || c.found) return !!c.found; if (c.dash) { if (Math.abs(x - c.dash.x) < 30 && y > V.ground - 74) gotcha(c); return true; } if (c.town && Math.abs(x - W() / 2) < 24 && Math.abs(y - V.ground) < 26) { fx('tap'); chase(c); return true; }
        for (const i of [1, 0]) { const [X, Y] = NOOK.at(G.room, i); if (Math.abs(x - X) < 28 && Math.abs(y - Y) < 30) { seen(c, i); return true; } } return false;
      },
      paint(c) {
        const here = G.room === c.room; for (const i of [0, 1]) { const me = here && c.i === i && !c.dash, tell = me && c.tell ? Math.sin(Math.PI * (1 - c.tell / .9)) : 0; NOOK.hide(G.room, i, me && c.found ? Math.min(1, c.found * 3) : me && c.look ? tell * [.5, .4, .3, .22][lvl()] : shut(c, i), me, me ? tell : c.other); }
        if (c.dash) { const d = c.dash; stamp(ART.pet(P().species, P().g, { stage: P().stage, hat: SIM.outfit(G.S), wag: G.t * 8, eye: d.t < .25 ? 'wide' : 'happy', mouth: 'open', arms: 'up', dir: d.d, walk: G.t * 3.4 % 1 }), d.x, V.ground - (d.t < .25 ? Math.sin(d.t * 12.6) * 12 : 0)); }
        if (c.town) { const X = W() / 2 | 0, Y = V.ground - 4, b = Math.sin(G.t * 3) > 0 ? 1 : 0; cx.fillStyle = 'rgba(42,26,56,.2)'; cx.fillRect(X - 17, Y + 11, 36, 4); cx.fillStyle = '#2a1a38'; cx.fillRect(X - 19, Y - 15 - b, 38, 26); cx.fillStyle = '#fff6dc'; cx.fillRect(X - 18, Y - 14 - b, 36, 24); cx.fillStyle = '#e8604c'; for (const [a, q, w, h] of [[-4, 0, 9, 6], [-8, -5, 4, 4], [-2, -8, 5, 5], [6, -5, 4, 4]]) cx.fillRect(X + a, Y + q - b, w, h); cx.fillStyle = '#b8a07a'; cx.fillRect(X - 14, Y + 7 - b, 28, 1); }
      },
    },
    five: {
      w: () => .9, start(c) { ACTOR.go(W() / 2, 'five', { d: 99 }); say(['Bip?', 'Bop!'], ['High five!', 'Up top!'], ['High five. On the ring.', 'Up top!']); },
      step(c, dt) { if (A.act !== 'five') { if (A.tx === null && c.t > .5 && !A.busy) ACTOR.setAct('five', { d: 99 }); return; } c.r = (c.r ?? 0) + dt / (1.5 - c.n * .22); if (c.r > 1.25) { c.r = 0; c.miss = (c.miss || 0) + 1; } if (c.miss > 5) { end(false); react('sad', { d: 1.2 }); say('Buh.', 'Oh.', 'Left hanging.'); } },
      tap(c, x, y, on) { if (A.act !== 'five' || !on) return false; const off = Math.abs(1 - c.r), best = off < .13; c.n++; c.good = (c.good || 0) + best; c.r = 0; fx('clap'); buzz(best ? 35 : 15); WORLD.puff(best ? 'spark' : 'bub', A.x, V.ground - 46, best ? 12 : 4, { w: 24, vx: 60 }); A.t = 0; if (c.n > 2) { const g = c.good; end(true); react(g === 3 ? 'adore' : 'celebrate'); cheer(g * 2 + 1); if (g === 3) { fx('good'); say('NYAA!', 'PERFECT!', 'Three perfect ones. We should go pro.'); } else say('Bip!', 'Good one!', 'Nice.'); } return true; },
      draw(c) { if (A.act !== 'five' || c.r === undefined) return; const r = 12 + Math.max(0, 1 - c.r) * 34, X = A.x, Y = V.ground - (baby() ? 11 : 24); ring(X, Y, 12, '#fff6dc'); ring(X, Y, r, Math.abs(1 - c.r) < .13 ? '#ffe27a' : '#ff6b5e'); },
    },
    hic: {
      w: () => .55, start(c) { c.next = .3; ACTOR.setAct('idle', { d: 99 }); },
      step(c, dt) { if ((c.next -= dt) < 0) { c.next = 1.9 + R() * .8; if (!A.held && !A.z) { ACTOR.setAct('hic', { d: 99 }); talk('Hic!', .7); fx('pop'); } if (++c.hics === 3 || (c.hics ||= 1) === 3) UI.toast('love', 'Rub its tummy, or tap fast to say BOO.', 'Hiccups!'); } if (c.t > 26) { end(false); ACTOR.setAct('idle'); } },
      cure(c, boo) { end(true); hush(); react(boo ? 'dizzy' : 'adore', { d: 1.4, then: () => { react('love'); say('Bip!', 'All gone!', ['They stopped! You are a doctor now.', 'Cured. Nobody mention soup.']); } }); if (boo) { fx('hit'); buzz(50); } else fx('good'); cheer(5); },
      rub(c) { if (++c.n > 11) this.cure(c); }, tap(c, x, y, on) { if (!on) return false; c.boo = G.t - (c.bt || -9) < .6 ? (c.boo || 0) + 1 : 1; c.bt = G.t; fx('tap'); if (c.boo >= 4) { this.cure(c, true); return true; } return false; },
    },
    itch: {
      w: () => .8 + (100 - P().clean) / 90, start(c) { this.spot(c); ACTOR.setAct('itch', { d: 99 }); say('Buh! Buh!', 'Itchy! Get it!', ['I have an itch. Follow the sparkle.', 'Scratch me? Not there. There.']); }, spot(c) { const s = baby() ? .7 : 1; c.o = [(R() - .5) * 26 * s, -(8 + R() * 24) * s]; c.n = 0; },
      step(c) { if (A.act !== 'itch' && !A.held && A.tx === null && !A.z && A.act !== 'love') ACTOR.setAct('itch', { d: 99 }); if (c.t > 32) { end(false); ACTOR.setAct('scratch'); } },
      rub(c, x, y) { if (Math.hypot(x - A.x - c.o[0], y - V.ground - c.o[1]) > 10) return; WORLD.puff('spark', x, y, 1); if (++c.n < 5) return; c.done = (c.done || 0) + 1; fx('good'); buzz(20); if (c.done < 3) { this.spot(c); say('Nyaa...', 'Now there!', ['Down a bit. Yes. Now there.', 'It moved!']); } else { end(true); react('adore'); cheer(8); say('Prrrrr.', 'Ahhhh!', ['Ohhh. That is the one.', 'You have magic fingers.']); } },
      draw(c) { const X = Math.round(A.x + c.o[0]), Y = Math.round(V.ground + c.o[1]), s = 3 + (G.t * 5 | 0) % 3; cx.fillStyle = '#2a1a38'; cx.fillRect(X - s - 1, Y - 1, s * 2 + 3, 3); cx.fillRect(X - 1, Y - s - 1, 3, s * 2 + 3); cx.fillStyle = '#ffe27a'; cx.fillRect(X - s, Y, s * 2 + 1, 1); cx.fillRect(X, Y - s, 1, s * 2 + 1); },
    },
    stare: {
      w: () => baby() ? .3 : .7, start(c) { c.win = 7 + R() * 6; ACTOR.go(W() / 2, 'stare', { d: 99 }); talk(baby() ? 'Buuuh...' : 'Staring contest! Hands off the screen. Go!', 2.4); c.t = -2.4; },
      step(c) { if (A.act !== 'stare' && A.tx === null) ACTOR.setAct('stare', { d: 99 }); if (c.t > c.win) { end(true); react('giggle', { d: 1.6 }); fx('win'); cheer(4); say('Bip!', 'I blinked!', ['I blinked. Best of three?', 'Dust. There was dust.']); } },
      tap(c) { if (c.t < .3) return true; end(true); react('celebrate'); fx('bounce'); say('Hee!', 'You moved! I win!', ['You moved. I win. Obviously.', 'Victory! You touched the glass.']); return true; },
      draw(c) { if (c.t < 0) return; const n = Math.min(12, c.t | 0); for (let i = 0; i < n; i++) { cx.fillStyle = '#2a1a38'; cx.fillRect(W() / 2 - n * 3 + i * 6 - 1 | 0, V.ground - 74, 5, 5); cx.fillStyle = '#ffe27a'; cx.fillRect(W() / 2 - n * 3 + i * 6 | 0, V.ground - 73, 3, 3); } },
    },
    gift: {
      w: () => gifts() < 2 ? .6 + P().bond / 90 : 0, start(c) { A.x = R() < .5 ? 26 : W() - 26; ACTOR.go(W() / 2, 'gift', { d: 99 }); A.act = 'carry'; say('Bip! Bip!', ['For you!', 'I found!'], ['I got you something.', 'Close your eyes. Open them. Tap it.']); },
      step(c) { if (A.act !== 'gift' && A.tx === null) ACTOR.setAct('gift', { d: 99 }); if (c.t > 30) { end(false); react('sad', { d: 1.4 }); } },
      tap(c, x, y) { if (Math.abs(x - A.x) > 26 || y < V.ground - 70) return false; end(true); treasure(); return true; },
      draw() { const b = Math.sin(G.t * 6) > 0 ? 1 : 0; cx.drawImage(ART.icon('gift'), Math.round(A.x) - 9, V.ground - 20 - b); },
    },
    bug: {
      w: () => G.room === 'garden' ? 1.6 : .5, start(c) { c.x = -8; c.y = V.floor - 30; c.col = any(['#ffc145', '#8fd3ff', '#ff9ec0', '#b487f0']); ACTOR.setAct('look', { d: 99 }); },
      step(c, dt) {
        const tx = c.go ? W() + 20 : G.petX ?? A.x, ty = c.go ? V.top + 20 : (G.petTop || V.ground - 40) - 2; const d = Math.hypot(tx - c.x, ty - c.y); if (d > 2) { c.x += (tx - c.x) / d * 34 * dt; c.y += (ty - c.y) / d * 34 * dt + Math.sin(G.t * 9) * .5; } else c.land = (c.land || 0) + dt;
        if (c.land && !c.go && A.act !== 'cross2') ACTOR.setAct('cross2', { d: 99 }); if (c.go && c.x > W() + 8) return end(true); if (c.land > 11) { c.go = 1; c.land = 0; SIM.note(G.S, 'happy', 'A butterfly sat on my head. It chose me.'); say('Ooo...', 'It LIKED me!', ['It chose me. I am basically a flower.']); react('adore'); }
      },
      tap(c, x, y) { if (c.go || Math.hypot(x - c.x, y - c.y) > 15) return false; c.go = 1; c.land = 0; fx('throw'); say('Buh!', 'Come back!', ['Wait! We were bonding!']); ACTOR.go(W() - 26, 'jump', { run: true, d: 1.4 }); return true; },
      draw(c) { fly(c.x, c.y, c.col, c.land && !c.go ? 3 : 14); },
    },
  };
  // Chop, stir, take it off the heat: stop the marker in the green three times.
  MO.cook = {
    w: () => 0, start(c) { c.q = 0; c.z = .5; c.sp = .62; c.pos = 0; c.got = []; ACTOR.go(64, 'taste', { run: true, d: 99 }); },
    step(c, dt) { if (A.act !== 'taste' && A.tx === null) ACTOR.setAct('taste', { d: 99 }); c.w = (c.w || 0) + dt * c.sp; const q = c.w % 2; c.pos = q < 1 ? q : 2 - q; if (R() < .1) WORLD.puff('bub', 72, V.floor - 54, 1, { w: 16, vy: -24 }); if (c.t > 40) cancel(); },
    tap(c) { if (c.t < .5) return true; const ok = Math.abs(c.pos - c.z) < this.half(c); c.got.push(ok); c.q += ok; fx(ok ? ['chop', 'water', 'sizzle'][c.n] : 'nope'); buzz(ok ? 22 : 8); if (ok) WORLD.puff('spark', 72, V.floor - 50, 7, { w: 26 }); if (++c.n === 3) { const q = c.q, [a, b] = G.recipe; end(true); const r = SIM.cook(G.S, a, b, q); changed(); UI.tray(); fx(r?.first ? 'win' : 'good'); react(r?.id === 'mush' ? 'yuck' : 'celebrate'); if (r) UI.dish(r); return true; } c.z = .2 + R() * .6; c.sp += .2; return true; },
    half: c => .15 - c.n * .02,
    draw(c) { const w = 100, X = W() / 2 - 50 | 0, Y = V.floor - 84, h = this.half(c); cx.fillStyle = '#2a1a38'; cx.fillRect(X - 3, Y - 14, w + 6, 27); cx.fillStyle = '#fff3dc'; cx.fillRect(X, Y, w, 9); cx.fillStyle = '#77c46a'; cx.fillRect(X + (c.z - h) * w | 0, Y, h * 2 * w | 0, 9); cx.fillStyle = '#ff5f4e'; cx.fillRect(X + c.pos * (w - 3) | 0, Y - 2, 3, 13); { const m = ART.word(['Chop!', 'Stir!', 'Off the heat!'][c.n], '#fff3dc', 11, 999, 1); cx.drawImage(m, X, Y - 3 - m.base); } for (let i = 0; i < 3; i++) { cx.fillStyle = c.got[i] === undefined ? '#6d5a80' : c.got[i] ? '#77c46a' : '#ff5f4e'; cx.fillRect(X + w - 24 + i * 8, Y - 10, 5, 5); } },
  };
  function ring(X, Y, r, col) { for (const [q, k] of [[r + 1, '#2a1a38'], [r, col]]) { cx.fillStyle = k; const n = Math.ceil(q * 5); for (let i = 0; i < n; i++) { cx.beginPath(); cx.arc(X + Math.cos(i / n * 6.283) * q + 1, Y + Math.sin(i / n * 6.283) * q + 1, 1, 0, 7); cx.fill(); } } }
  function fly(x, y, col, sp) { x = Math.round(x); y = Math.round(y); const o = Math.sin(G.t * sp) > 0 ? 4 : 2; cx.fillStyle = '#2a1a38'; cx.fillRect(x - o - 1, y - 5, o * 2 + 3, 7); cx.fillStyle = col; cx.fillRect(x - o, y - 4, o, 3); cx.fillRect(x + 1, y - 4, o, 3); cx.fillRect(x - o + 1, y - 1, o - 1, 2); cx.fillRect(x + 1, y - 1, o - 1, 2); cx.fillStyle = '#2a1a38'; cx.fillRect(x, y - 5, 1, 7); }

  // ---- keepsakes: at most two a day, so the shelf fills over weeks ----
  const gifts = () => { const S = G.S, d = SIM.dayKey(S.last); if (!S.found || S.found.d !== d) S.found = { d, n: 0 }; return S.found.n; };
  function treasure() {
    const S = G.S, K = Object.keys(DATA.KEEPSAKES).filter(k => !DATA.KEEPSAKES[k][2]), have = S.keep ||= {}, left = K.filter(k => !have[k]); gifts(); S.found.n++; const id = left.length && R() < .75 ? any(left) : any(K), fresh = !have[id]; have[id] = (have[id] || 0) + 1; if (!fresh) S.coins += 5;
    const [n, d] = DATA.KEEPSAKES[id]; fx('win'); buzz(30); WORLD.puff('spark', A.x, V.ground - 30, 14, { w: 34 }); react('celebrate'); cheer(3); UI.toast('k-' + id, fresh ? d : 'Another one! Swapped for 5 coins.', n); if (fresh) SIM.remember(S, 'keep' + id, 'k-' + id, `I found you ${/^(the|an?) /i.test(n) ? n.toLowerCase() : 'the ' + n.toLowerCase()}`); if (fresh) SIM.note(S, 'happy', `Found a treasure: ${n.toLowerCase()}. I gave it to my human.`); if (Object.keys(have).length >= 12) SIM.award(S, 'keep'); changed();
  }

  const all = () => { const k = G.room === 'living' ? G.S.use.corner : G.room === 'garden' ? G.S.use.yard : null, r = WORLD.spot.piece; return k && r && PIECES[k] ? [{ id: k, r, x: G.room === 'living' ? 66 : W() - 66, ...PIECES[k] }, ...things(), ...TOUCH.things()] : [...things(), ...TOUCH.things()]; };

  // ---- furniture. r: where to tap, x: where the pet stands, fx: what the object does, run: what the pet does ----
  const TALES = ['Once there was a snail who won a race. It was a very small race.', 'The moon dropped a sock. That is why it is cold.', 'A bear learned to knit. Now all the trees have scarves.', 'The brave little spoon stirred the whole sea.', 'A cloud came down to ask for directions. It was going to Tuesday.', 'The fox and the hen agreed to disagree. The end.', 'A tiny ghost was scared of people, until it met a kind one.', 'The robot planted a light bulb, and a lamp post grew.'];
  function things() {
    const f = V.floor, w = W(), sx = w - 62, sp = WORLD.spot;
    return ({
      living: [
        { id: 'plant', r: [sx + 26, f - 78, 28, 32], x: sx + 34, fx() { fx('rustle'); WORLD.puff('crumb', sx + 39, f - 66, 6, { c: '#6fae62', w: 20, g: 60, vy: -14 }); }, run() { react('sneeze', { then: () => say('Pfft!', 'ACHOO!', ['Excuse me. Pollen.', 'That plant has it in for me.']) }); } },
        { id: 'books', r: [sx, f - 68, 25, 24], x: sx + 6, fx() { fx('tap'); }, run() { react('read', { then: () => { P().smart += .4; if (baby()) talk('Bubu bip!'); else talk(any(TALES), 5); } }); } },
        { id: 'photo', r: [sx + 10, f - 106, 32, 28], x: sx + 10, fx() { fx('tap'); }, run() { react('window', { d: 2.5, then: () => { const a = G.S.album[0]; a ? say('Bubu?', `${a.name}!`, `${a.name} looks kind. I hope I am a bit like that.`) : say('Bip?', 'Who that?', 'One day my picture will hang there.'); } }); } },
        { id: 'cabinet', r: [sx, f - 24, 50, 30], x: sx + 4, seek: 1, fx() { fx('door'); }, run() { begin('hide'); } },
      ],
      kitchen: [
        { id: 'pot', r: [56, f - 58, 34, 28], x: 72, fx() { fx('water'); for (let i = 0; i < 3; i++) WORLD.puff('bub', 72, f - 54, 2, { w: 16, vy: -26 }); }, run(auto) { if (!auto) return UI.cook(); react('taste', { then: () => say(['Nyam?', 'Pbbt!'], ['Hot hot hot!', 'Soup!'], ['Needs salt.', 'It is soup. I hoped it was soup.', 'Chef, I have notes.']) }); } },
        { id: 'fruit', r: [12, f - 56, 34, 24], x: 40, fx() { fx('bounce'); }, run() { react('juggle', { then: () => { if (R() < .35) { react('flop', { d: 1.4 }); say('Wuh!', 'Oops!', 'Gravity again.'); } else { react('celebrate', { d: 1 }); say('Bip!', 'Ta-daa!', 'Thank you, thank you. No autographs.'); } } }); } },
      ],
      bath: [
        { id: 'duck', r: [14, f - 58, 50, 20], x: 46, fx() { fx('squeak'); WORLD.puff('bub', 38, f - 46, 3); }, run() { const ty = WORLD.D('tubtoy', G.S); react('giggle', { d: 1.6 }); if (ty[2]) say('Bubu!', `My ${ty[0].toLowerCase()}!`, ty[2]); else if (R() < .5) say('Kwa!', 'Quack!', ['That duck knows things.', 'Quack. I am fluent.']); } },
        { id: 'mirror', r: [14, f - 100, 40, 42], x: 36, fx() { fx('tap'); }, run() { react('faces', { then: () => say('Bip!', 'That me!', ['Still got it.', 'Who is that? Very good looking.']) }); } },
        { id: 'tub', r: [0, f - 38, 94, 42], x: 50, fx() { fx('water'); WORLD.puff('drop', 44, f - 38, 9, { w: 50, vy: -60, g: 160 }); }, run() { react('jump', { d: 1.2 }); say('Bubu!', 'Splash!', ['My bath, my rules.', 'Splash zone.']); } },
      ],
      bedroom: [
        { id: 'poster', r: [12, f - 90, 32, 38], x: 32, fx() { fx('tap'); WORLD.puff('spark', 28, f - 70, 5, { w: 24, h: 24 }); }, run() { const po = WORLD.D('poster', G.S); react('window', { d: 2.6, then: () => po[4] ? say('Ooo.', 'Pretty picture!', po[4]) : say('Ooo.', 'Stars!', ['The third one along is mine.', 'I would go. If there were snacks.']) }); } },
        { id: 'box', r: [w - 40, f - 26, 34, 32], x: w - 46, fx() { SND.box(); WORLD.puff('note', w - 24, f - 34, 4, { w: 20 }); }, run() { react('sway'); } },
        ...(sp.window ? [{ id: 'sky', r: sp.window, x: w - 44, fx() { fx('tap'); if (WORLD.skyAt(now()).dark > .5) { G.star = 0; fx('wish'); } }, run() { react('window', { d: 2.4, then: () => WORLD.skyAt(now()).dark > .5 ? (cheer(2), say('Ooooo!', 'Wish! I wish cake!', ['I made a wish. Not telling. It was soup.', 'Make a wish. I already did.'])) : say('Bip.', 'Outside!', 'Busy out there today.') }); } }] : []),
      ],
      garden: [
        { id: 'tree', r: [0, f - 80, 58, 84], x: 34, fx() { fx('rustle'); WORLD.puff('crumb', 26, f - 50, 12, { c: { winter: '#ffffff', autumn: '#e88a3c', spring: '#ffc0d6' }[SIM.weather(now()).season] || '#77b574', w: 46, h: 20, g: 50, vy: 6, d: 1.8 }); }, run() { const S = G.S, d = SIM.dayKey(S.last); if (S.tree !== d) { S.tree = d; S.inv.apple = (S.inv.apple || 0) + 1; react('catchUp', { d: .9, then: () => { react('celebrate'); UI.toast('apple', 'An apple fell out. It is in the kitchen.'); fx('good'); } }); changed(); } else { react('look', { d: 2 }); say('Buh?', 'More apple?', 'One apple a day. Tree rules.'); } } },
        { id: 'fence', r: [58, f - 22, w - 58, 22], x: w * .72, fx() { fx('tap'); }, run() { react('window', { d: 2.4, then: () => say('Bip bip!', 'Hello bird!', ['The neighbours are at it again.', 'I saw a snail. We nodded.']) }); } },
      ],
    })[G.room] || [];
  }
  function use(t, auto) { const at = G.room, go = () => { if (M.cur || at !== G.room) return; if (auto) { t.fx(); WORLD.jog(t.id); } TOUCH.run(t, auto); }; hush(); ACTOR.go(t.x, 'idle', { run: !auto, busy: true, d: .05, then: go }); }
  // Bought furniture: r comes from wherever it was drawn.
  const PIECES = {
    tank: { fx() { fx('water'); WORLD.puff('bub', 30, V.floor - 22, 4, { w: 24, vy: -14 }); }, run() { react('window', { d: 3, then: () => say('Bubu fsh!', ['Hello fish!', 'Fish went glub!'], ['They have a whole society in there.', 'The orange one is in charge.', 'I told them about you.']) }); } },
    record: { fx() { fx('tap'); WORLD.puff('note', 42, V.floor - 36, 3); SND.box?.(P()); }, run() { react('dance', { then: () => say('Nyaa nyaa!', 'Again! Again!', ['A classic.', 'They do not make them like this any more.', 'I have the moves.']) }); } },
    scope: { fx() { fx('squeak'); }, run() { react('window', { d: 3.4, then: () => { P().smart += .4; say('Ooo!', ['I see the moon!', 'So many dots!'], ['The light from that one left before I was an egg.', 'One of them just blinked at me.', 'Saturn is showing off again.', 'I can see next door. They have a dog.']); } }); } },
    tent: { fx() { fx('rustle'); }, run() { react('flop', { d: 2.6, then: () => { react('giggle'); say('Bup! Bup!', ['Secret base!', 'What is the password?'], ['Members only. You are a member.', 'Everything is better in a fort.', 'The password is soup.']); } }); } },
    birds: { fx() { fx('squeak'); WORLD.puff('note', V.W - 32, V.floor - 30, 2); }, run() { react('look', { d: 2.4, then: () => say('Pip pip!', ['Hi birds!', 'A bird looked at me!'], ['They gossip about the snail.', 'I left them my crusts.', 'That one is called Kevin.']) }); } },
    pond: { fx() { fx('water'); WORLD.puff('drop', V.W - 32, V.floor + 2, 8, { w: 26, g: 90, vy: -40 }); }, run() { react('feet', { then: () => say('Splish!', ['Cold toes!', 'A frog!'], ['The frog and I have an understanding.', 'Very good for the feet.', 'I made a wish. It was about lunch.']) }); } },
    gnome: { fx() { fx('tap'); }, run() { react('cross2', { d: 2, then: () => say('Buh?', ['He blinked!', 'He was over there before!'], ['He moved. I know he moved.', 'We have a staring contest going. Day nine.', 'He knows what he did.']) }); } },
    piano: { fx(x = 8 + R() * 44) { const i = Math.max(0, Math.min(7, (x - 8) / 5.75 | 0)); SND.note([60, 62, 64, 65, 67, 69, 71, 72][i], .45, { type: 'triangle', v: .35 }); WORLD.puff('note', 8 + i * 6, V.floor - 24, 1); }, run() { react(any(['dance', 'sway', 'nod']), { d: 2.4, then: () => R() < .5 && say('Nyaa!', ['You play! I dance!', 'Plink plonk!'], ['Play the one that goes up.', 'I will sing the hard bit.', 'You have the touch. The left touch.', 'That was either jazz or a mistake.']) }); } },
    arcade: { fx() { fx('tap'); setTimeout(() => fx('rocket'), 160); setTimeout(() => fx('pop'), 520); }, run() { const won = R() < .4; react('stare', { d: 3.2, then: () => { fx(won ? 'win' : 'nope'); react(won ? 'celebrate' : 'flop', { d: 1.8 }); if (won) P().fun = SIM.clamp(P().fun + 4); say('Pew!', won ? 'I winned!' : 'Again! Again!', won ? ['New high score. Frame it.', 'Top of the table: me. And also me.'] : ['The machine cheats.', 'One more go. It is always one more go.', 'The sun was in my eyes. The indoor sun.']); } }); } },
    clock: { fx() { const o = { type: 'triangle', v: .35 }; SND.note(48, .6, o); setTimeout(() => SND.note(48, .6, o), 700); }, run() { const d = new Date(G.S.last), h = d.getHours(), m = d.getMinutes(), t = m < 8 ? `${h % 12 || 12} o'clock` : m < 23 ? `quarter past ${h % 12 || 12}` : m < 38 ? `half past ${h % 12 || 12}` : m < 53 ? `quarter to ${(h + 1) % 12 || 12}` : `nearly ${(h + 1) % 12 || 12}`; react('look', { d: 2, then: () => { react('nod', { d: 1.4 }); say('Tick!', ['Tick tock!', 'Big hand says hello!'], [`It is ${t}. Roughly snack time.`, `It says ${t}. I say it is early.`, `${t[0].toUpperCase() + t.slice(1)}. Where does it all go?`]); } }); } },
    gum: { fx() { fx('coin'); setTimeout(() => { fx('bounce'); WORLD.puff('crumb', 32, V.floor - 6, 2, { c: any(['#ff6b5e', '#ffd05a', '#5ac8bd', '#ff9ec0']), vx: 60, vy: -40, g: 160 }); }, 260); }, run() { react('taste', { d: 1.8, then: () => { fx('pop'); react('rasp', { d: 1.8 }); let c = any(['#ff9ec0', '#8fd3ff', '#b6e487']); TOUCH.over(1.8, k => { const r = Math.sin(Math.min(1, k * 1.15) * Math.PI * .5) * 11, top = G.petTop || V.ground - 40, y = top + (V.ground - top) * .5 | 0; if (k > .87) { if (c) { c = null; fx('pop'); WORLD.puff('spark', A.x, y, 8); } return; } cx.fillStyle = '#2a1a38'; cx.beginPath(); cx.arc(A.x, y, r + 1, 0, 7); cx.fill(); cx.fillStyle = c; cx.beginPath(); cx.arc(A.x, y, r, 0, 7); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(A.x - r / 2 | 0, y - r / 2 | 0, 3, 2); }, true); setTimeout(() => say('Bap!', ['Big bubble!', 'It popped!'], ['It got my nose.', 'Personal best. Nobody saw. You saw?', 'Same flavour as always: pink.']), 1900); } }); } },
    bouncer: { get x() { return W() - 34; }, fx() { fx('bounce'); }, run() { if (G.room !== 'garden') return; react('tramp', { d: 5.18, then: () => { fx('rocket'); react('spin', { d: 1 }); P().fun = SIM.clamp(P().fun + 3); say('Boing!', ['I FLY!', 'Boing boing!'], ['I saw the neighbours. They saw me.', 'At the top, nothing weighs anything.', 'I left my stomach up there.']); } }); } },
    fire: { fx() { fx('sizzle'); WORLD.puff('spark', V.W - 31, V.floor - 8, 8, { w: 12, vy: -50 }); }, run() { react('sway', { d: 2.8, then: () => { react('taste', { d: 1.4 }); say('Waaarm!', ['Toasty toes!', 'Marshmallow!'], ['Burnt on the outside, raw in the middle. Perfect.', 'Want to hear a scary story? Once there was no snack. The end.', 'It crackles because it is telling jokes.']); } }); } },
    crow: { fx() { fx('rustle'); WORLD.puff('crumb', V.W - 31, V.floor - 20, 6, { c: '#ffe27a', vx: 40, vy: -20, g: 90 }); }, run() { react('wave', { d: 1.6, then: () => { react('look', { d: 1.4 }); say('Hai!', ['He is shy!', 'Straw man!'], ['Outstanding in his field.', 'He never blinks first.', 'The crows come to ask him the time.', 'I lent him that hat.']); } }); } },
    lantern: { fx() { fx('wish'); WORLD.puff('spark', V.W - 41, V.floor - 10, 8, { w: 24 }); UI.motif(); }, run() { react('sway', { d: 3, then: () => say('Mmm mm.', 'They know we are here.', ['They wave, you know. You have to look sideways.', 'It is warm. Put your hand on it.', 'Still home.']) }); } },
  };
  function thing(x, y) {
    const t = all().find(t => x > t.r[0] && x < t.r[0] + t.r[2] && y > t.r[1] && y < t.r[1] + t.r[3]); if (!t) return false; t.fx(x, y); WORLD.jog(t.id); buzz(8); if (!here() || M.cur || A.held || ['eat', 'potty'].includes(A.act)) return true; const f = P().energy < 8 ? () => react('yawn') : !t.seek && t.id !== 'pot' && t.id !== 'piano' && TOUCH.fedUp(t.id) ? TOUCH.enough : () => use(t); if (t.id === 'pot') { UI.cook(); return true; } TOUCH.ask(f); return true;
  }
  function explore() { const l = all().filter(t => !t.seek && t.id !== M.used); if (!l.length) return false; const t = any(l); M.used = t.id; use(t, true); return true; }
  // Digging up the lawn. It turns something up now and then, never more than the daily limit.
  function dig() { ACTOR.go(40 + R() * (W() - 80), 'dig', { busy: true, then: () => { if (gifts() < 2 && R() < .3) treasure(); else { react('look', { d: 1.4 }); say('Buh.', 'Just a worm!', ['Mud. Excellent mud.', 'A worm. We agreed to forget this happened.']); } } }); }

  // ---- singing is a duet if you join in: tap along and every tap adds a harmony note ----
  function duet(x, y) { if (A.act !== 'sing' || !G.song) return false; G.song.n++; SND.harmony(P(), G.song.n); WORLD.puff('note', x, y - 8, 2); buzz(8); A.d = Math.min(9, Math.max(A.d, A.t + 1.6)); if (G.song.n === 6) { record('duet', true); SIM.play(G.S, 6, 'charm', .8); cheer(6); A.then = () => { react('adore'); say('Nyaa!', 'We sing good!', ['We should start a band.', 'Same time tomorrow?']); }; changed(); } return true; }

  globalThis.MOMENTS = {
    knock, words, reshake() { if (!begin('shake')) return; const c = M.cur; c.fresh = 1; c.old = ''; MO.shake.start(c); }, LABEL, begin, cancel, due, thing, things: all, explore, dig, treasure, get cur() { return M.cur; }, hidden: () => !!(M.cur && M.cur.on), busy: () => !!M.cur, hold: s => { M.wait = Math.max(M.wait, s); }, soon: () => { M.wait = 0; },
    step(dt) { const c = M.cur; if (!c) { if (here() && !G.sheet) M.wait -= dt; return; } if (!here() || (G.sheet && !c.on)) return cancel(); if (G.sheet) return; c.t += dt; MO[c.k].step?.(c, dt); },
    tap(x, y, on) { if (duet(x, y) && on) return true; const c = M.cur; return !!(c && MO[c.k].tap?.(c, x, y, on)); },
    rub(x, y) { const c = M.cur; if (c) MO[c.k].rub?.(c, x, y); },
    draw() { const c = M.cur; if (c && !A.held) MO[c.k].draw?.(c); else if (!c && A.act === 'run' && G.fly) fly(A.x + A.dir * 20, V.ground - 44 + Math.sin(G.t * 7) * 5, '#ffc145', 14); },
    found, tip, peek() { return M.cur?.on ? M.cur : null; }, paint() { MO.hide.paint(M.cur); },
    favourites: S => Object.entries(S.pet.brain.rit || {}).filter(r => r[1][0] >= 6).map(r => LABEL[r[0]].toLowerCase()),
  };
})();
