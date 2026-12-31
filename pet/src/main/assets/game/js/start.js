// The first five minutes: an egg that answers back, a hand that shows what to press, and what happens next.
(() => {
  const el = document.createElement('img'); el.id = 'finger'; el.alt = ''; el.hidden = true; let last = 0, since = 0, eggK = 0, knockAt = 0;
  const hand = () => WORLD.pb('finger', 22, 26, B => { const C = ART.C.white; B.l(9, 4, 9, 14, 2.6, C); B.e(11, 17, 7, 6.4, C); B.e(4, 15, 2.6, 3.6, C, { rot: -.5 }); B.box(12, 12, 1, 4, '#b9aac9'); B.box(15, 13, 1, 3, '#b9aac9'); }).toDataURL();
  addEventListener('pointerdown', () => { last = performance.now(); el.hidden = true; }, true);
  const EGG = [[0, 'Tap and rub the egg to warm it up.'], [18, 'It wobbled! Something in there likes you.'], [42, 'Tap tap. Did it just tap back?'], [70, 'It is cracking! Keep going!']];
  const eggLine = () => { const w = G.S?.egg?.warmth || 0; return `<div class="warm"><p>${EGG.filter(e => w >= e[0]).pop()[1]}</p><span class="bar"><i style="width:${w}%"></i></span></div>`; };
  // Leave the egg alone for a moment and whatever is inside knocks for you.
  function egg() { const w = G.S.egg.warmth, k = EGG.filter(e => w >= e[0]).length; if (k !== eggK) { if (eggK && k > 1) { fx(k > 3 ? 'crack' : 'wake'); G.eggT = 1; } eggK = k; } const i = document.querySelector('.warm i'); if (i) { i.style.width = w + '%'; const p = document.querySelector('.warm p'), t = EGG[k - 1][1]; if (p.textContent !== t) p.textContent = t; } if (w >= 18 && performance.now() - last > 1400 && G.t > knockAt) { knockAt = G.t + 2.6; for (const d of [0, 190]) setTimeout(() => { if (G.S?.egg && !G.cine) { fx('tap'); G.eggT = .16; buzz(12); } }, d); } }

  // ---- the first bath follows food and a game, then a card about what comes next ----
  const bath = () => { const S = G.S; return S.tut >= 3 && S.first && !S.first.bath; };
  function hint() { if (!bath()) return ''; const p = G.S.pet; return G.room !== 'bath' ? `Time for ${p.name}'s first bath` : p.suds < 40 ? 'Pick the sponge and rub until it is all bubbles' : 'Now rinse the bubbles off'; }
  function washed() { const S = G.S; if (S.first && !S.first.bath && S.tut >= 3) { S.first.bath = 1; setTimeout(() => { D = null; G.tool = null; changed(); UI.tray(); coach(); }, 0); } }
  const q = s => document.querySelector(s), nav = r => q(`#nav [data-room="${r}"]`), tool = t => G.tool === t ? 'pet' : q(`#tray [data-act="${t}"]`);
  function target() {
    const S = G.S; if (S.egg) return 'egg'; if (!here() || S.pet.stage !== 'baby' && !S.first) return null;
    if (S.tut === 0) return 'pet'; if (S.tut === 1) return G.room === 'kitchen' ? q('#tray [data-act="food"]') : nav('kitchen'); if (S.tut === 2) return G.room === 'living' ? q('#tray [data-act="games"]') : nav('living');
    if (bath()) return G.room !== 'bath' ? nav('bath') : tool(S.pet.suds < 40 ? 'sponge' : 'shower'); return null;
  }
  function step() {
    const S = G.S; if (!S) { el.hidden = true; return; } if (!el.isConnected) { q('#app').append(el); el.src = hand(); } if (S.egg && !G.cine) egg();
    const t = !G.sheet && !G.game && !G.cine && performance.now() - last > 2200 ? target() : null; if (!t) { el.hidden = true; } else {
      const a = q('#app').getBoundingClientRect(); let x, y, up = ''; if (t === 'egg' || t === 'pet') { x = (t === 'egg' ? V.W / 2 : A.x) * G.px + Math.sin(G.t * 4) * 30; y = (V.ground - (t === 'egg' ? 20 : 12)) * G.px; } else { const r = t.getBoundingClientRect(); x = r.left - a.left + r.width / 2; y = r.top - a.top - 44 - Math.abs(Math.sin(G.t * 4)) * 8; up = ' rotate(180deg)'; } el.style.transform = `translate(${x - 18 | 0}px, ${y | 0}px)${up}`; el.hidden = false;
    }
    // Wait for a quiet moment, but a chatty baby may only put it off for so long.
    if (S.first?.bath && !S.first.told) { since ||= G.t; if (here() && !G.sheet && !G.sub && !G.game && (G.t - since > 6 || !G.judge && !A.busy && !G.bub)) { S.first.told = 1; S.coins += 30; changed(); UI.next(); } }
  }
  globalThis.START = { step, hint, washed, eggLine };
})();
