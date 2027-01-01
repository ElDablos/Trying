import * as E from './engine.js';
import { LEVELS } from './ai.js';
import * as A from './art.js';

const $ = q => document.querySelector(q), app = $('#app'), sheet = $('#sheet');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('hexwake.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v === null ? localStorage.removeItem('hexwake.' + k) : localStorage.setItem('hexwake.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } },
};
const BOTS = ['Vesna', 'Moss', 'Kael', 'Wren', 'Orrin'];
let setup = store.get('setup', null) || { level: 1, sound: true, seats: [
  { name: 'You', race: 0, human: true }, { name: 'Vesna', race: 5 }, { name: 'Moss', race: 2 }, { name: 'Kael', race: 3 }] };

let s = null;        // the real game state
let v = null;        // what is on screen (lags behind s while things animate)
let me = 0;          // whose hand is at the bottom
let sel = null;      // selected card id
let aiming = false;  // choosing a target for a race power
let lesson = -1;     // which lesson is on the table, or -1
let busy = false, say = '', log = [], screen = 'home', epoch = 0, sheetDone = null, fast = false;
const wait = ms => new Promise(r => setTimeout(r, fast ? 0 : setup.quick ? ms * .45 : ms));
const humans = () => s.players.filter(p => p.human);

// ---------- sound: tiny synth, no audio files
let ac;
function tone(f, d = .15, type = 'triangle', to = f, vol = .12) {
  if (!setup.sound || fast) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
    o.connect(g).connect(ac.destination); o.start(); o.stop(t + d);
  } catch { /* silent is fine */ }
}
const buzz = n => { if (setup.sound && !fast) try { navigator.vibrate?.(n); } catch { /* no motor */ } };

// ---------- words
const nm = i => v.players.filter(p => p.human).length === 1 && i === me ? 'you' : v.players[i].name;
const Nm = i => { const n = nm(i); return n === 'you' ? 'You' : n; };
const verb = (i, one, many) => nm(i) === 'you' ? many : one;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
function who(targets) {
  const all = E.living(v);
  if (targets.length === all.length) return 'everyone';
  if (targets.length === all.length - 1 && all.length > 2) return 'everyone but ' + nm(all.find(i => !targets.includes(i)));
  return list(targets.map(nm));
}
const cardName = id => { const c = E.CARDS[id]; return E.isSpell(id) ? `${E.ELEMENTS[c.el].name} ${E.FORMS[c.form].name} ${c.power}` : c.name; };
function change(e) {
  if (e.rel === 'open') return `opens at ${e.to}`;
  const w = { fuel: 'fuels', quench: 'quenches', neutral: 'turns' }[e.rel];
  return `${w} it, ${e.from} to ${e.to}`;
}

// ---------- pieces
const GEM = ['#e8431a', '#2f8fe6', '#7f9a2c', '#4fb7b4', '#e0a020', '#8d46c8'];
function cardHTML(id, playable) {   // the small card in your hand
  const c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana], gem = spell ? GEM[c.el] : A.ARC_HUE[k.group];
  return `<button class="card ${playable ? '' : 'off'} ${sel === id ? 'sel' : ''}" data-card="${id}" style="--g:${gem};background-image:url(art/frame-s${spell ? '' : '-arc'}.webp),url(${A.cardImage(id)})" aria-label="${spell ? cardName(id) : k.name}">${spell
    ? `<span class="gem num">${E.powerOf(v.players[me], c)}</span><span class="gem el">${A.elemIcon(c.el, '#fff')}</span><span class="ft">${E.FORMS[c.form].name}</span>`
    : `<span class="gem el">${A.arcIcon(c.arcana, '#fff')}</span><span class="ft two">${k.name}</span>`}</button>`;
}
function bigCard(id, power) {        // the full card with its rules
  const c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana], f = spell && E.FORMS[c.form];
  const text = spell ? (c.form === E.BRAND ? `<b>${E.BRANDS[c.el].name}.</b> ${E.BRANDS[c.el].text}` : f.text) : k.text;
  return `<div class="big ${spell ? '' : 'arcana'}" style="--g:${spell ? GEM[c.el] : A.ARC_HUE[k.group]}"><img src="${A.cardImage(id)}" alt="" loading="lazy" draggable="false"><img src="art/frame${spell ? '' : '-arc'}.webp" alt="" draggable="false">
    <span class="gem num">${spell ? power ?? c.power : A.arcIcon(c.arcana, '#fff')}</span><span class="gem el">${spell ? A.elemIcon(c.el, '#fff') : A.arcIcon(c.arcana, '#fff')}</span>
    <div class="tx"><b class="ty">${spell ? `${E.ELEMENTS[c.el].name} ${f.name}` : k.kind === 'seal' ? 'Seal, set face down' : 'Rite, works at once'}</b>${text}</div><span class="pl">${c.name}</span></div>`;
}
function omenHTML(p) {
  if (!p.omen) return '';
  return `<span class="omen ${p.omen.kind}" title="${p.omen.kind} ${E.ELEMENTS[p.omen.el].name}">${A.elemIcon(p.omen.el, A.HUE[p.omen.el][2])}${p.omen.kind === 'warded' ? 'Warded' : 'Exposed'}</span>`;
}
function tagsHTML(p, i) {
  const t = [];
  if (!p.alive) t.push('Ghost');
  if (E.awake(p) && i !== me) t.push('<span class="wake">Awake</span>');
  if (p.guard) t.push(`Guard ${p.guard}`);
  if (p.seal >= 0) t.push(`<span class="seal">${i === me ? E.CARDS[p.seal].name : 'Seal'}</span>`);
  if (p.bloom) t.push(`Bloom ${p.bloom}`);
  if (p.blight) t.push('Blight');
  if (p.bond >= 0) t.push(`Bond: ${esc(nm(p.bond))}`);
  if (p.burn) t.push(`Burn ${p.burn}`);
  if (p.chill || p.chillNext) t.push('Chill');
  if (p.rooted || p.rootNext) t.push('Root');
  if (p.dazzled || p.dazzleNext) t.push('Dazzle');
  return t.map(x => x.startsWith('<') ? x : `<span>${x}</span>`).join('');
}
function hitHTML(sp, i, maybe) {
  if (!sp || !sp.targets.includes(i) || !v.players[i].alive) return '';
  let n = E.impact(v, sp, i);
  if (n > 0 && v.players[i].blight) n = 0;
  return `<span class="hit num ${maybe ? 'maybe' : ''} ${n > 0 ? 'heal' : n ? '' : 'none'}">${n > 0 ? '+' + n : n || 'safe'}</span>`;
}

const canAct = () => s && !busy && s.phase !== 'over' && s.players[s.turn].human && s.turn === me && s.players[me].alive;
const haunting = () => s && !busy && s.phase === 'haunt' && s.turn === me && s.players[me].human;
const needsTarget = id => E.isSpell(id) ? E.CARDS[id].form === E.BOLT : !!E.ARCANA[E.CARDS[id].arcana].target;
function usable(id) {
  if (!canAct()) return true;
  if (E.isSpell(id)) return E.matches(s, me, id);
  return E.legalActions(s).some(a => a.type === 'arcana' && E.CARDS[a.card].arcana === E.CARDS[id].arcana);
}
// The hex as it would be if you confirmed what is selected now. Seats and the hex show it live.
function foresee() {
  if (sel === null || !canAct() || !usable(sel)) return null;
  const c = E.CARDS[sel];
  if (E.isSpell(sel)) return c.form === E.BOLT || c.form === E.SHIFT ? null : E.weave(s, me, act(sel));
  return c.arcana === E.PRICE ? { ...s.spell, amt: s.spell.amt + E.RULES.priceGrow } : null;
}
const act = (id, extra = {}) => ({ type: E.isSpell(id) ? 'cast' : 'arcana', card: id, ...extra });

const canSwap = () => sel !== null && E.isLegal(s, { type: 'pass', swap: sel });

function hint() {
  if (haunting()) return '<div><b>You are a ghost.</b> Tap a player to flip their omen, from warded to exposed or back.</div>';
  if (v.phase === 'haunt') return `<div>${say || 'The ghosts are stirring.'}</div>`;
  if (!v.spell) return `<div>${me === v.turn && canAct() ? '<b>You open the round.</b> Any spell will do.' : say}</div>`;
  const sp = v.spell, n = E.impact(v, sp, me);
  const on = `Match <b>${E.ELEMENTS[sp.el].name}</b> or <b>${E.FORMS[sp.form].name}</b> to rewrite it.`;
  if (!canAct()) return `<div>${say}</div>`;
  const left = E.RULES.strands - sp.strands;
  if (s.players[me].nightfall) return '<div><b>Nightfall.</b> Your next spell is final.</div>';
  if (aiming) return '<div><b>Slipstream.</b> Tap the rival who takes your place.</div>';
  return `<div>${say ? say + '<br>' : ''}<span class="sub">${n < 0 ? `This costs you ${-n} life. ` : n > 0 ? `This heals you ${n}. ` : ''}${on}${left === 1 ? ' The next strand is final.' : ''}</span></div>`;
}
function preview() {
  const c = E.CARDS[sel];
  if (!E.isSpell(sel)) {
    const k = E.ARCANA[c.arcana];
    return `<div><b>${k.name}.</b> ${k.text}${usable(sel) ? '' : `<br><span class="sub">${s.players[me].used ? 'You can play one arcana a round.' : k.kind === 'seal' && s.players[me].seal >= 0 ? 'You already have a seal in place.' : "It can't be used right now."}</span>`}</div>`;
  }
  const f = E.FORMS[c.form], text = c.form === E.BRAND ? `${E.BRANDS[c.el].name}: ${E.BRANDS[c.el].text}` : f.text;
  if (!usable(sel)) return `<div><b>${c.name}.</b> ${text}<br><span class="sub">It doesn't match ${E.ELEMENTS[s.spell.el].name} or ${E.FORMS[s.spell.form].name}.</span></div>`;
  const sp = E.weave(s, me, act(sel, { target: me, dir: 1 })), from = s.spell ? s.spell.amt : null;
  const rel = s.spell ? { fuel: 'Same element', quench: 'Opposite element', neutral: 'New element' }[E.relation(s.spell, c)] : 'Opens';
  let out = `${rel}: ${from === null ? '' : from + ' to '}<b>${sp.amt} ${sp.heal ? 'healing' : 'harm'}</b>`;
  if (!sp.amt) out += ', so it fizzles';
  else if (!needsTarget(sel) && c.form !== E.SHIFT) out += ` for ${who(sp.targets)}`;
  return `<div><b>${c.name}.</b> ${text}<br><span class="sub">${out}.${s.spell && E.relation(s.spell, c) === 'fuel' ? ` <b>${E.SPARKS[c.el].name}:</b> ${E.SPARKS[c.el].text}` : ''}${sp.strands === E.RULES.strands ? ' Final strand!' : ''}</span></div>`;
}
function actions() {
  if (v.phase === 'over') return '<button class="btn go" data-do="results">See the result</button>';
  if (haunting()) return `<button class="btn paper" data-do="rest">Rest this round</button>${humans().every(p => !p.alive) ? '<button class="btn" data-do="skip">Skip to the end</button>' : ''}`;
  if (humans().every(p => !p.alive)) return '<button class="btn" data-do="skip">Skip to the end</button>';
  if (!canAct()) return `<button class="btn" disabled>${v.players[v.turn].alive ? esc(v.players[v.turn].name) + ' is thinking' : '...'}</button>`;
  if (aiming) return '<button class="btn" data-do="unaim">Never mind</button>';
  const out = [], short = ts => ts.length === 1 ? nm(ts[0]) : E.living(v).length - ts.length === 1 ? 'spare ' + nm(E.living(v).find(i => !ts.includes(i))) : 'all';
  if (sel !== null && usable(sel)) {
    if (needsTarget(sel)) out.push('<button class="btn" disabled>Tap a player</button>');
    else if (E.isSpell(sel) && E.CARDS[sel].form === E.SHIFT) for (const dir of [1, -1]) {
      out.push(`<button class="btn go" data-do="dir" data-dir="${dir}">${dir === 1 ? '↻' : '↺'} ${esc(short(E.weave(s, me, act(sel, { dir })).targets))}</button>`);
    } else out.push(`<button class="btn go" data-do="play">${E.isSpell(sel) ? 'Cast' : E.ARCANA[E.CARDS[sel].arcana].kind === 'seal' ? 'Set' : 'Play'}</button>`);
  }
  if (s.phase === 'weave') {
    if (sel !== null && !s.players[me].guarded) out.push(`<button class="btn" data-do="guard">Guard ${E.guardValue(s.players[me], sel)}</button>`);
    if (canSwap()) out.push(`<button class="btn" data-do="pass">Swap, ${E.RULES.swapCost} life</button>`);
    else if (sel === null || !usable(sel)) out.push('<button class="btn paper" data-do="pass">Pass</button>');
  } else if (!out.length) out.push('<button class="btn" disabled>Choose a card</button>');
  return out.join('');
}

// ---------- table
let lastKey = '';
const embers = `<div class="embers">${Array.from({ length: 12 }, (_, i) => `<i style="left:${(i * 37 + 9) % 97}%;animation-duration:${9 + i * 5 % 8}s;animation-delay:-${i * 2.3}s"></i>`).join('')}</div>`;
// Who plays when, starting from whoever is playing now. Rooted players lose their turn, so they have no place in it.
function queue() {
  const n = v.players.length, from = v.phase === 'haunt' ? v.leader : v.turn;
  return Array.from({ length: n }, (_, k) => (from + k) % n).filter(i => v.players[i].alive && (i === from || !v.players[i].rooted));
}
function placeHTML(line, i) {
  const k = line.indexOf(i);
  if (k < 0 || v.phase === 'over') return '';
  return `<span class="place ${k ? '' : 'now'}">${v.phase === 'haunt' ? k + 1 : k === 0 ? 'Now' : k === 1 ? 'Next' : k + 1}</span>`;
}
// A portrait with a band: who wove last, and who has passed. A faded pass came before the last change, so it no longer counts.
function faceHTML(p, i) {
  const last = v.spell && v.spell.last === i, k = !p.alive || !v.spell ? '' : last ? 'cast' : p.passed === 1 ? 'out' : p.passed === 2 ? 'was' : '';
  return `<span class="pw ${k}">${A.portrait(p.race)}${k ? `<span class="band">${last ? 'Cast' : 'Passed'}</span>` : ''}</span>`;
}
// After a redraw, let every seat glide from where it was to where it is now.
function glide(was) {
  if (!was.size || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const el of document.querySelectorAll('.rivals .seat')) {
    const dx = (was.get(el.dataset.seat) ?? 0) - el.getBoundingClientRect().x;
    if (!was.has(el.dataset.seat) || Math.abs(dx) < 2) continue;
    el.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: fast ? 0 : setup.quick ? 260 : 420, easing: 'cubic-bezier(.3,.7,.3,1)' });
  }
}

function render() {
  if (screen !== 'table') return;
  if (sel !== null && !s.players[me].hand.includes(sel)) sel = null;   // it has been played or lost
  // Rivals stand in playing order, whoever is next to act on the left. The fallen go last.
  const n = v.players.length, from = v.phase === 'haunt' ? v.leader : v.turn, line = queue();
  const order = Array.from({ length: n }, (_, k) => (from + k) % n).filter(i => i !== me).sort((a, b) => v.players[b].alive - v.players[a].alive);
  const was = new Map([...document.querySelectorAll('.rivals .seat')].map(el => [el.dataset.seat, el.getBoundingClientRect().x]));
  if (!canAct()) aiming = false;
  const next = foresee(), picking = aiming || canAct() && sel !== null && usable(sel) && needsTarget(sel), haunt = haunting(), self = picking && !aiming && E.isSpell(sel);
  const sp = v.spell, shown = next || sp, p = v.players[me], storm = E.stormBonus(v.round);
  const key = sp ? sp.strands + ':' + sp.amt + ':' + v.round : '';
  const hue = sp ? A.HUE[sp.el] : null;
  app.innerHTML = `<div class="table">${embers}
    <div class="top"><button data-do="menu">Menu</button><span>Round ${v.round}${storm ? `, storm +${storm}` : ''}${v.landing ? ', lands now' : sp && v.phase === 'weave' ? `, lands in ${Math.max(1, E.living(v).length - 1 - v.passes)} ${E.living(v).length - 1 - v.passes > 1 ? 'passes' : 'pass'}` : ''}</span><button data-do="log">Log</button></div>
    <div class="rivals">${order.map(i => { const q = v.players[i]; return `<button class="seat ${v.turn === i && v.phase !== 'over' ? 'turn' : ''} ${q.alive ? '' : 'dead'} ${(picking || (haunt && !q.haunted)) && q.alive ? 'pick' : ''}" data-seat="${i}">${placeHTML(line, i)}${faceHTML(q, i)}<span class="nm">${esc(q.name)}</span><div class="num life">${q.life}</div>${omenHTML(q)}<div class="tags">${tagsHTML(q, i)}</div>${hitHTML(shown, i, next)}</button>`; }).join('')}</div>
    <div class="mid">${sp ? `<div class="hex ${key !== lastKey ? 'pop' : ''}" style="--g:${GEM[sp.el]}"><div class="pic" style="background-image:url(${A.cardImage(v.chain.findLast(c => !c.bell).card)})"></div><img class="rim" src="art/hex.webp" alt=""><div class="core ${shown.heal ? 'heal' : ''} ${next ? 'maybe' : ''}"><span class="num">${shown.amt}</span><span class="what">${shown.heal ? 'healing' : 'harm'}${next ? `, was ${sp.amt}` : ''}</span><span class="what" style="color:${hue[2]}">${A.elemIcon(sp.el)}${E.ELEMENTS[sp.el].name}</span><span class="what" style="color:${hue[2]}">${A.formIcon(sp.form)}${E.FORMS[sp.form].name}</span></div><div class="brands">${sp.brands.map(b => `<span>${E.BRANDS[b].name}</span>`).join('')}</div></div>`
      : `<div class="hex idle"><img class="rim" src="art/hex.webp" alt=""><div class="none" style="position:relative;color:var(--soft);max-width:60%">No hex yet.<br>${esc(Nm(v.leader))} ${verb(v.leader, 'opens', 'open')}.</div></div>`}</div>
    <div class="chain">${Array.from({ length: E.RULES.strands }, (_, k) => { const c = v.chain[k]; if (!c) return `<div>${k === 6 ? 'Final' : ''}</div>`; if (c.bell) return `<div class="on" style="--g:#7d3fd0;background:#2b1747">${A.arcIcon(E.BELL, '#fff')}</div>`; const d = E.CARDS[c.card]; return `<div class="on" style="--g:${GEM[d.el]};background-image:linear-gradient(#0006,#0009),url(${A.cardImage(c.card)})" title="${esc(v.players[c.by].name)}">${A.elemIcon(d.el, '#fff')}${A.formIcon(d.form, '#fff')}</div>`; }).join('')}</div>
    <div class="say" aria-live="polite">${sel !== null && canAct() ? preview() : hint()}</div>
    <div><button class="mine ${v.turn === me && v.phase !== 'over' ? 'turn' : ''} ${self ? 'pick' : ''}" data-seat="${me}">${placeHTML(line, me)}${faceHTML(p, me)}<span class="num life">${p.life}</span><span class="r"><b>${esc(p.name)}</b>${omenHTML(p)}<span class="tags">${tagsHTML(p, me)}</span></span>${hitHTML(shown, me, next)}</button>${canAct() && E.legalActions(s).some(a => a.type === 'power') ? `<button class="power" data-do="power">${E.POWERS[p.race].name}</button>` : ''}
    <div class="hand">${p.hand.map(id => cardHTML(id, usable(id))).join('')}</div></div>
    <div class="acts">${actions()}</div><svg id="beams"></svg></div>`;
  lastKey = key;
  beams();   // drawn to where the seats will end up
  glide(was);
}
function beams() {
  const el = $('#beams'), sp = v && (foresee() || v.spell), hx = $('.hex');
  if (!el || !sp || !hx) return;
  const o = el.getBoundingClientRect(), h = hx.getBoundingClientRect(), x = h.x + h.width / 2 - o.x, y = h.y + h.height / 2 - o.y;
  const hue = sp.heal ? '#46d68f' : '#ff3a22';
  el.innerHTML = `<defs><linearGradient id="bm" gradientUnits="userSpaceOnUse" x1="0" y1="${y}" x2="0" y2="0"><stop offset="0" stop-color="${hue}"/><stop offset="1" stop-color="${hue}" stop-opacity=".35"/></linearGradient></defs>` + sp.targets.map(i => {
    const b = $(`[data-seat="${i}"]`)?.getBoundingClientRect(); if (!b) return '';
    const mine = i === me, tx = mine ? x : b.x + b.width / 2 - o.x, ty = mine ? b.y - o.y : b.bottom - o.y, w = 16;
    return `<path d="M${x - w} ${y}L${tx - 4} ${ty}H${tx + 4}L${x + w} ${y}Z" fill="url(#bm)" opacity="${mine ? .3 : .9}"/>`;
  }).join('');
}
addEventListener('resize', beams);

// ---------- sheets
let sheetQueue = Promise.resolve();
function openSheet(html, actions = [['Close', 'go']]) {
  // One sheet at a time: a second one waits its turn, so no answer is ever lost.
  const born = epoch, shown = sheetQueue.then(() => born !== epoch ? -1 : showSheet(html, actions));
  sheetQueue = shown;
  return shown;
}
function showSheet(html, actions) {
  sheet.innerHTML = `<div class="box" role="dialog">${html}${actions.map((a, i) => `<button class="btn ${a[1] || ''}" data-sheet="${i}">${a[0]}</button>`).join('')}</div>`;
  sheet.hidden = false;
  return new Promise(r => { sheetDone = i => { sheet.hidden = true; sheetDone = null; r(i); }; });
}
sheet.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) sheetDone?.(+b.dataset.sheet); });

function seatInfo(i) {
  const p = v.players[i], r = E.RACES[p.race], o = p.omen, notes = [];
  if (o) notes.push(o.kind === 'warded' ? `<b>Warded against ${E.ELEMENTS[o.el].name}:</b> a hex of that element does nothing to them, harm or healing.` : `<b>Exposed to ${E.ELEMENTS[o.el].name}:</b> a hex of that element does ${E.RULES.exposed} more, harm or healing.`);
  if (p.seal >= 0) notes.push(i === me ? `<b>Your seal, ${E.CARDS[p.seal].name}:</b> ${E.ARCANA[E.sealOf(p)].text}` : '<b>A face-down seal</b> waits for the hex to land.');
  if (p.alive && v.spell) {
    if (v.spell.last === i) notes.push('<b>Cast:</b> made the last change to the hex. It lands when everyone else passes.');
    else if (p.passed) notes.push(p.passed === 1 ? '<b>Passed</b> on the hex as it is now.' : '<b>Passed earlier this round,</b> before the hex changed. That pass no longer counts, so the hex cannot land until they act again.');
  }
  if (p.guard) notes.push(`<b>Guard ${p.guard}:</b> takes that much off any harm this round.`);
  if (p.bloom) notes.push(`<b>Slow Bloom:</b> heals ${E.RULES.bloom} at the start of the next ${p.bloom} rounds, until a hex harms them.`);
  if (p.blight) notes.push('<b>Blight:</b> cannot heal.');
  if (p.burn) notes.push(`<b>Burn:</b> loses ${p.burn} life when the next round starts.`);
  if (p.chill || p.chillNext) notes.push(`<b>Chill:</b> ${E.BRANDS[1].text}`);
  if (p.rooted || p.rootNext) notes.push(`<b>Root:</b> ${E.BRANDS[2].text}`);
  if (p.dazzled && i !== me) notes.push(`<b>Dazzled, hand face up:</b> ${p.hand.map(cardName).join(', ')}.`);
  openSheet(`<div class="who">${A.portrait(p.race)}<div><h2>${esc(p.name)}</h2>${r.name}, ${p.life} of ${p.max} life, ${p.hand.length} cards</div></div><p><b>Boon.</b> ${r.boon}</p><p><b>Flaw.</b> ${r.flaw}</p><p><b>Power, ${E.POWERS[p.race].name}.</b> ${E.POWERS[p.race].text} ${p.spent ? 'Already used.' : E.awake(p) ? 'Awake now.' : `Wakes at ${Math.floor(p.max / 2)} life.`}</p><ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>`);
}

function describe(e) {   // one line for each event, used by the log and the result sheet
  const P = () => esc(Nm(e.p));
  switch (e.t) {
    case 'cast': return `${P()} ${verb(e.p, 'casts', 'cast')} <b>${E.CARDS[e.card].name}</b> and ${change(e).replace(/^(\w+)s /, (m, w) => nm(e.p) === 'you' ? (w === 'quenche' ? 'quench' : w) + ' ' : m)}.`;
    case 'spark': { const k = E.SPARKS[e.el], V = esc(nm(e.victim));
      return `<b>${k.name}:</b> ${[`the hex flares ${E.RULES.flare} higher`, `${nm(e.p)} ${verb(e.p, 'heals', 'heal')} ${e.n}`, `${nm(e.p)} ${verb(e.p, 'gains', 'gain')} ${E.RULES.bulwark} guard`, `${V} ${verb(e.victim, 'loses', 'lose')} a card`, 'older brands are gone', `${e.n} life taken from ${V}`][e.el]}.`; }
    case 'power': return `<b>${P()} ${verb(e.p, 'awakens', 'awaken')}: ${E.POWERS[e.race].name}!</b> ${E.POWERS[e.race].text}${e.n ? ` ${P()} ${verb(e.p, 'heals', 'heal')} ${e.n}.` : ''}`;
    case 'pass': if (e.guard !== undefined) return `${P()} ${verb(e.p, 'guards', 'guard')} with ${cardName(e.guard)}.`;
      return `${P()} ${verb(e.p, 'passes', 'pass')}${e.swap !== undefined ? `, ${verb(e.p, 'pays', 'pay')} ${E.RULES.swapCost} life and ${verb(e.p, 'throws', 'throw')} away ${cardName(e.swap)}` : ''}.`;
    case 'rooted': return `${P()} ${verb(e.p, 'is', 'are')} rooted and can't reply.`;
    case 'arcana': { const k = E.ARCANA[e.id];
      if (k.kind === 'seal') return `${P()} ${verb(e.p, 'sets', 'set')} a seal face down.`;
      return `${P()} ${verb(e.p, 'plays', 'play')} <b>${k.name}</b>${e.target !== undefined ? ' on ' + esc(nm(e.target)) : ''}${e.n ? ` and ${verb(e.p, 'heals', 'heal')} ${e.n}` : ''}.`; }
    case 'broken': return `The seal of ${esc(nm(e.p))} breaks. It was ${E.ARCANA[e.id].name}.`;
    case 'seal': return `<b>${E.ARCANA[e.id].name}</b> (${esc(nm(e.p))}): ${{ [E.PHOENIX]: `back up with ${E.RULES.phoenix} life`, [E.MIRROR]: e.victim === e.p ? 'half the harm is shrugged off' : `half the harm strikes ${esc(nm(e.victim))}`, [E.THIEF]: `steals the healing meant for ${esc(nm(e.victim))}`, [E.CUP]: `the healing for ${esc(nm(e.victim))} turns to poison` }[e.id]}.`;
    case 'fizzle': return `The hex fizzles out. ${P()} ${verb(e.p, 'heals', 'heal')} ${e.n}.`;
    case 'brand': return `${P()}: ${E.BRANDS[e.el].name}.`;
    case 'gain': return `${P()} ${verb(e.p, 'drains', 'drain')} ${e.n} life back.`;
    case 'burn': return `${P()} ${verb(e.p, 'burns', 'burn')} for ${e.n}.`;
    case 'bloom': return `${P()} ${verb(e.p, 'blooms', 'bloom')} for ${e.n}.`;
    case 'cling': return `Nobody would be left standing, so ${esc(nm(e.p))} ${verb(e.p, 'clings', 'cling')} on with 1 life.`;
    case 'fall': return `<b>${P()} ${verb(e.p, 'falls', 'fall')}.</b>`;
    case 'win': return `<b>${P()} ${verb(e.p, 'wins', 'win')} the game.</b>`;
    case 'haunt': return `${P()} ${verb(e.p, 'haunts', 'haunt')} ${esc(nm(e.target))}: now ${e.kind} ${e.kind === 'warded' ? 'against' : 'to'} ${E.ELEMENTS[e.el].name}.`;
    case 'land': return e.hits.length ? 'The hex lands: ' + e.hits.map(h => `${esc(nm(h.p))} ${h.n > 0 ? '+' : ''}${h.n}`).join(', ') + '.' : 'The hex lands on nobody.';
    case 'round': return `Round ${e.n}. ${esc(Nm(e.leader))} ${verb(e.leader, 'opens', 'open')}.`;
  }
  return '';
}

// ---------- game loop
const clone = x => JSON.parse(JSON.stringify(x));
function save() { if (lesson < 0) store.set('game', s && s.phase !== 'over' ? { s, me, log: log.slice(-80), level: setup.level } : null); }

// The played card travels from its owner's seat to the hex.
async function fly(from, id) {
  const a = $(`[data-seat="${from}"]`)?.getBoundingClientRect(), b = $('.hex')?.getBoundingClientRect();
  if (fast || !a || !b || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const box = document.createElement('div');
  box.className = 'fly'; box.innerHTML = bigCard(id, E.isSpell(id) ? E.powerOf(s.players[from], E.CARDS[id]) : 0);
  document.body.append(box);
  const at = (q, k, o) => ({ transform: `translate(${q.x + q.width / 2 - 85}px,${q.y + q.height / 2 - 118}px) scale(${k})`, opacity: o });
  try { await box.animate([at(a, .3, .3), { ...at(b, 1.12, 1), offset: .35 }, { ...at(b, 1.16, 1), offset: .82 }, at(b, .8, 0)], { duration: setup.quick ? 420 : 950, easing: 'ease-out' }).finished; } catch { /* skipped */ }
  box.remove();
}

// A race power: the awakened face fills the table for a moment.
function wakeUp(e) {
  const tb = $('.table'); if (!tb || fast) return;
  const d = document.createElement('div'); d.className = 'wakeup'; d.style.setProperty('--g', GEM[E.RACES[e.race].el]);
  d.innerHTML = `<img src="art/race-${e.race}.webp" alt=""><b class="num">${E.POWERS[e.race].name}</b>`;
  app.append(d); setTimeout(() => d.remove(), setup.quick ? 900 : 1700);
}

// The hex goes off: flash in its element's colour, and a shake if it hurts.
async function strike(sp) {
  const tb = $('.table'); if (!tb) return;
  const f = document.createElement('div'); f.className = 'flash'; f.style.setProperty('--g', sp.heal ? '#46d68f' : GEM[sp.el]); tb.append(f);
  if (!sp.heal) tb.classList.add('shake');
  await wait(650);
}

async function perform(a) {
  if (!E.isLegal(s, a)) return;
  const my = epoch, before = clone(s);
  busy = true; sel = null; aiming = false;
  const ev = E.apply(s, a);
  save();
  const settled = ev.find(e => e.t === 'land' || e.t === 'fizzle');
  // Until the result has been shown, keep showing the round that just ended.
  v = settled ? before : s;
  if (settled) {
    v.landing = true;
    if (a.type === 'pass') v.players[before.turn].passed = 1;
    if (a.type === 'cast') {
      for (const q of v.players) if (q.passed) q.passed = 2;
      v.spell = settled.spell || { ...E.weave(before, before.turn, a) };
      v.chain.push({ card: a.card, by: before.turn });
      v.players[before.turn].hand = v.players[before.turn].hand.filter(c => c !== a.card);
    }
  }
  const recap = [];
  for (const e of ev) {
    const line = describe(e);
    if (line) log.push(line);
    if (e.t === 'spark') continue;   // told together with its spell
    if (['cast', 'pass', 'rooted', 'arcana', 'broken', 'haunt', 'power'].includes(e.t)) {
      say = line;
      const sp = e.t === 'cast' && ev.find(x => x.t === 'spark');
      if (sp) say += ' ' + describe(sp);
      if (e.t === 'power') { tone(220, .9, 'sawtooth', 880, .1); buzz(120); wakeUp(e); }
      if (e.t === 'cast') await fly(before.turn, e.card);
      if (my !== epoch) return;
      if (e.t === 'cast') tone(300 + 60 * v.spell.strands, .18, 'triangle', 420 + 80 * v.spell.strands);
      if (e.t === 'arcana') tone(620, .35, 'sine', 930);
      render();
      if (!before.players[before.turn].human || settled || e.t === 'rooted') await wait(e.t === 'pass' ? 420 : e.t === 'power' ? 1900 : sp ? 1600 : 1250);
      if (my !== epoch) return;
    } else if (settled && e.t !== 'round') recap.push(e);
  }
  if (settled) {
    if (settled.t === 'land') { tone(settled.spell.heal ? 520 : 160, .6, settled.spell.heal ? 'sine' : 'sawtooth', settled.spell.heal ? 1040 : 45, .16); if (!settled.spell.heal && settled.hits.some(h => h.p === me && h.n < 0)) buzz([40, 40, 90]); }
    if (!fast && settled.t === 'land') await strike(settled.spell);
    if (my !== epoch) return;
    if (!fast) await resultSheet(settled, recap, before);
    if (my !== epoch) return;
    if (lesson >= 0) { busy = false; judge(settled, recap); return; }
    say = ''; v = s;
  }
  busy = false;
  render();
  next();
}

function resultSheet(land, recap, before) {
  const notes = recap.filter(e => !['land', 'win', 'brand'].includes(e.t)).map(describe);
  const sp = land.spell;
  const marks = i => [...new Set(recap.filter(e => e.t === 'brand' && e.p === i && e.el !== E.SHADOW).map(e => E.BRANDS[e.el].name))].join(', ');
  const rows = before.players.map((p, i) => ({ i, p, was: p.life, now: s.players[i].life })).filter(x => x.p.alive)
    .map(x => `<li>${A.portrait(x.p.race)}<span>${esc(Nm(x.i))}<br><small>${x.was} to ${x.now} life${marks(x.i) ? '. ' + marks(x.i) : ''}</small></span><span class="num ${x.now < x.was ? 'bad' : x.now > x.was ? 'good' : ''}">${x.now > x.was ? '+' : ''}${x.now - x.was || '0'}</span></li>`).join('');
  const over = s.phase === 'over';
  return openSheet(`<h2>${sp ? `${sp.amt} ${E.ELEMENTS[sp.el].name} ${sp.heal ? 'healing' : 'harm'} lands` : 'The hex fizzles out'}</h2>${sp ? `<p>Aimed at ${esc(who(sp.targets))}.</p>` : ''}<ul>${rows}</ul>${notes.length ? `<ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`, [[lesson >= 0 ? 'Continue' : over ? 'See who won' : 'Next round', 'go']]);
}

async function next() {
  const my = epoch;
  if (s.phase === 'over') { store.set('game', null); fast = false; render(); results(); return; }
  const p = s.players[s.turn];
  if (lesson >= 0 && !p.human) { busy = true; render(); await wait(500); if (my === epoch) perform({ type: 'pass' }); return; }
  if (p.human) {
    if (s.turn !== me) {
      busy = true; screen = 'cover';
      app.innerHTML = `<div class="cover">${A.portrait(p.race)}<h2>Pass the phone to ${esc(p.name)}</h2><p>Your hand is hidden until you tap.</p><button class="btn go" data-do="ready">I'm ${esc(p.name)}</button></div>`;
      return;
    }
    render(); return;
  }
  busy = true; render();
  await wait(700);
  if (my !== epoch) return;
  perform(LEVELS[setup.level].move(s));
}

function results() {
  const w = s.winner, r = E.RACES[s.players[w].race];
  openSheet(`<div class="who">${A.portrait(s.players[w].race)}<div><h2>${esc(Nm(w))} ${verb(w, 'wins', 'win')}</h2>${r.name}, ${s.players[w].life} life left after ${s.round} rounds</div></div>`, [['Play again', 'go'], ['Change players'], ['Home']])
    .then(i => i < 0 ? null : i === 0 ? start() : i === 1 ? showSetup() : home());
}

function start() {
  epoch++; lesson = -1; fast = false; log = []; say = ''; sel = null; busy = false; lastKey = '';
  // Random seats draw from the races nobody picked, while there are any left.
  const left = E.shuffle({ rng: (Math.random() * 2 ** 31) | 0 }, E.RACES.map((_, k) => k).filter(k => !setup.seats.some(x => x.race === k)));
  const drawn = setup.seats.map(x => x.race < 0 ? left.pop() : x.race);
  s = E.newGame(setup.seats.map((x, i) => ({ ...x, race: drawn[i], name: x.name.trim() || 'Mage' })), (Math.random() * 2 ** 31) | 0, { ghosts: setup.ghosts !== false });
  me = Math.max(0, s.players.findIndex(p => p.human));
  v = s; screen = 'table'; save();
  const fate = setup.seats.flatMap((x, i) => x.race < 0 ? [i] : []);
  if (!fate.length) { next(); return; }
  // Show what the draw gave before anyone has to act.
  busy = true; render();
  openSheet(`<h2>Fate has chosen</h2>${fate.map(i => { const p = s.players[i], r = E.RACES[p.race]; return `<div class="who">${A.portrait(p.race)}<div><b>${esc(Nm(i))}</b><br>${r.name}</div></div>${p.human ? `<p><b>Boon.</b> ${r.boon} <b>Flaw.</b> ${r.flaw} <b>Power.</b> ${E.POWERS[p.race].text}</p>` : ''}`; }).join('')}`, [['Begin', 'go']])
    .then(i => { if (i < 0) return; busy = false; next(); });
}
function resume(g) {
  epoch++; lesson = -1; fast = false; s = g.s; v = s; me = g.me; log = g.log; setup.level = g.level; say = ''; sel = null; busy = false; screen = 'table'; next();
}

// ---------- lessons: one small puzzle each, played on the real table
const cid = (el, form, high) => (el * 6 + form) * 2 + (high ? 1 : 0), aid = k => 72 + k * 2;
const LESSONS = [
  { name: 'Not me', text: 'A Fire hex is aimed at you. Match its element or its type to rewrite it. Send it at someone else with your Bolt.',
    hex: { el: 0, form: E.SWELL, amt: 7, targets: [0] }, hand: [cid(0, E.BOLT, 1), cid(1, E.NOVA), cid(2, E.BRAND)],
    ok: l => l.spell && !l.spell.targets.includes(0), tip: 'Tap the Fire Bolt, then tap a rival.' },
  { name: 'Put it out', text: 'Fire and Water are opposites. An opposite card subtracts its number, and a hex at 0 fizzles. You can only change element by matching the type.',
    hex: { el: 0, form: E.NOVA, amt: 5, targets: [0, 1] }, hand: [cid(0, E.NOVA, 1), cid(1, E.NOVA, 1), cid(3, E.SWELL)],
    ok: l => l.t === 'fizzle', tip: 'Water Nova is worth 5. That is exactly enough.' },
  { name: 'Thank you', text: '14 harm is coming at you, and you are hurt. Invert keeps the number but turns harm into healing.', life: 12,
    hex: { el: 4, form: E.BOLT, amt: 14, targets: [0] }, hand: [cid(4, E.INVERT), cid(4, E.SHIFT), cid(5, E.BRAND)],
    ok: l => l.spell?.heal && l.hits.some(h => h.p === 0 && h.n > 0), tip: 'Cast the Light Invert.' },
  { name: 'The weak spot', text: 'Moss has 9 life and is exposed to Water, so a Water hex does 4 more to them. This is the 7th strand: nobody can answer you. Finish Moss.', rival: 9, strands: 6,
    hex: { el: 2, form: E.BOLT, amt: 4, targets: [0] }, hand: [cid(1, E.BOLT), cid(0, E.BOLT), cid(2, E.BOLT)],
    ok: (l, r) => r.some(e => e.t === 'fall' && e.p === 1), tip: 'Water Bolt turns it to 5, plus 4 for the exposure.' },
  { name: 'Not so fast', text: 'Moss is about to heal 10 and you cannot match the hex. Play the skill card Stolen Grace: it waits face down and takes a healing meant for a rival. Then pass.', life: 14, rival: 12,
    hex: { el: 5, form: E.INVERT, amt: 10, heal: true, targets: [1] }, hand: [aid(E.THIEF), cid(2, E.BRAND), cid(3, E.BOLT)],
    ok: (l, r) => r.some(e => e.t === 'seal' && e.id === E.THIEF), tip: 'Tap Stolen Grace, set it face down, then pass.' },
  { name: 'Brace yourself', text: 'You have 6 life and nothing that matches. Any card can still save you: set one aside as a guard, and half its number comes off the harm. Choose the strongest.', life: 6,
    hex: { el: 4, form: E.NOVA, amt: 8, targets: [0, 1] }, hand: [cid(1, E.SWELL), cid(2, E.BOLT, 1), cid(3, E.SHIFT)],
    ok: (l, r) => !r.some(e => e.t === 'fall' && e.p === 0), tip: 'Earth Bolt 5 guards for 3. Select it, then tap Guard 3.' },
  { name: 'Awaken', text: 'At half life or less your race power wakes. You are Emberkin: Immolate turns the hex to Fire and adds 5. Moss is warded against Earth, so this hex does nothing. Change that.', life: 12, rival: 10, wake: true, omen: { kind: 'warded', el: 2 },
    hex: { el: 2, form: E.BOLT, amt: 5, targets: [1] }, hand: [cid(1, E.NOVA), cid(3, E.SWELL), cid(5, E.BRAND)],
    ok: (l, r) => r.some(e => e.t === 'fall' && e.p === 1), tip: 'Tap Immolate beside your life, use it, then pass.' },
];
function teach(n) {
  const L = LESSONS[n];
  epoch++; lesson = n; fast = false; log = []; say = ''; sel = null; busy = false; lastKey = ''; me = 0;
  s = E.newGame([{ name: 'You', race: 0, human: true }, { name: 'Moss', race: 1 }, { name: 'Kael', race: 3 }], 7 + n);
  s.players.forEach((p, i) => { p.omen = { kind: i === 1 ? 'exposed' : 'warded', el: [5, 1, 3][i] }; p.max = 34; p.life = 26; });
  if (L.life) s.players[0].life = L.life;
  if (L.rival) s.players[1].life = L.rival;
  if (L.omen) s.players[1].omen = L.omen;
  s.players.forEach((p, i) => { p.spent = !(L.wake && i === 0); });
  // Swap the lesson hand in from wherever those cards were dealt.
  const all = [...s.deck, ...s.players.flatMap(p => p.hand)].filter(c => !L.hand.includes(c));
  s.players.forEach((p, i) => { p.hand = i ? all.splice(0, 5) : [...L.hand]; });
  s.deck = all; s.leader = 2; s.turn = 0; s.phase = 'weave';
  s.spell = { heal: false, brands: [], last: 2, strands: L.strands || 1, ...L.hex };
  s.chain = Array.from({ length: s.spell.strands }, () => ({ card: cid(L.hex.el, L.hex.form), by: 2 }));
  v = s; screen = 'table'; render();
  openSheet(`<h2>${L.name}</h2><p>${L.text}</p>`, [['Try it', 'go'], ['Leave the lessons']]).then(i => { if (i === 1) home(); });
}
function judge(land, recap) {
  const L = LESSONS[lesson], good = L.ok(land, recap), last = lesson === LESSONS.length - 1, n = lesson;
  if (good && last) store.set('taught', true);
  openSheet(`<h2>${good ? last ? "You're ready" : 'Well played' : 'Not quite'}</h2><p>${good ? last ? 'Each round also gives everyone a new ward or weak spot, so read the table before you cast. The rulebook has the rest.' : `Lesson ${n + 1} of ${LESSONS.length} done.` : L.tip}</p>`,
    good ? last ? [['Play a real game', 'go'], ['Home']] : [['Next lesson', 'go'], ['Leave the lessons']] : [['Try again', 'go'], ['Leave the lessons']])
    .then(i => i < 0 ? null : i ? home() : good ? last ? showSetup() : teach(n + 1) : teach(n));
}

// ---------- other screens
function home() {
  epoch++; lesson = -1; screen = 'home'; s = null;
  const g = store.get('game', null), ok = g && g.s.v === 2, taught = store.get('taught', false);
  app.innerHTML = `<div class="page home">${A.logo()}<h1>Hexwake</h1><p>One spell on the table. Everyone rewrites it. Nobody wants to be under it.</p>
    ${ok ? '<button class="btn go" data-do="resume">Continue your game</button>' : ''}${taught || ok ? '' : '<button class="btn go" data-do="teach">Learn in ${LESSONS.length} quick puzzles</button>'}<button class="btn ${ok || !taught ? '' : 'go'}" data-do="setup">New game</button>${taught || ok ? '<button class="btn" data-do="teach">Lessons</button>' : ''}<button class="btn" data-do="cards">See every card</button><button class="btn" data-do="rules">Rulebook</button></div>`;
}
function showSetup() {
  epoch++; screen = 'setup'; s = null;
  app.innerHTML = `<div class="page"><div class="bar"><h2>Who's playing?</h2><button class="btn" data-do="home">Back</button></div>
  ${setup.seats.map((x, i) => { const r = E.RACES[x.race], rnd = x.race < 0; return `<div class="seatrow">${A.portrait(x.race)}<div class="f"><input id="name-${i}" aria-label="Name" maxlength="12" value="${esc(x.name)}" data-name="${i}"><select id="race-${i}" aria-label="Race" data-race="${i}"><option value="-1" ${rnd ? 'selected' : ''}>Random</option>${E.RACES.map((q, k) => `<option value="${k}" ${k === x.race ? 'selected' : ''}>${q.name}</option>`).join('')}</select><button class="kind" data-do="kind" data-i="${i}">${x.human ? 'Person' : 'Bot'} (tap to change)</button></div>
    ${setup.seats.length > 2 ? `<button class="x" data-do="drop" data-i="${i}" aria-label="Remove ${esc(x.name)}">×</button>` : '<span></span>'}<p>${rnd ? 'A surprise. You find out when the cards are dealt, and nobody gets a race someone else picked.' : `<b>Boon.</b> ${r.boon} <b>Flaw.</b> ${r.flaw} <b>Power.</b> ${E.POWERS[x.race].text}`}</p></div>`; }).join('')}
  ${setup.seats.length < 5 ? '<button class="btn wide" data-do="add">Add a player</button>' : ''}
  <h3 style="font-size:26px;margin-top:22px">Bot skill</h3><div class="seg">${LEVELS.map((l, i) => `<button data-do="level" data-i="${i}" aria-pressed="${i === setup.level}"><b>${l.name}</b><small>${l.text}</small></button>`).join('')}</div>
  <button class="btn wide" data-do="ghosts" aria-pressed="${setup.ghosts !== false}">Ghosts: ${setup.ghosts !== false ? 'on. Fallen players keep haunting' : 'off'}</button>
  <p style="color:var(--soft)">Everyone starts with about ${E.RULES.life[setup.seats.length]} life at a table of ${setup.seats.length}.</p>
  <button class="btn go wide" data-do="start">Deal the cards</button></div>`;
}
function cards() {
  screen = 'cards'; epoch++;
  const all = E.CARDS.filter((c, i) => i % 2 === 0);   // one of each pair
  const group = (h, a) => `<h2>${h}</h2><div class="shelf">${a.map(c => bigCard(c.id, `${c.power}/${c.power + 2}`)).join('')}</div>`;
  app.innerHTML = `<div class="page grim"><div class="bar"><h2>Every card</h2><button class="btn" data-do="home">Back</button></div><p>There are two copies of each. Spells come in a weaker and a stronger copy, shown here as two numbers.</p>
    ${E.ELEMENTS.map((e, i) => group(e.name, all.filter(c => c.el === i))).join('')}${group('Arcana', all.filter(c => c.arcana !== undefined))}</div>`;
}
async function rules(back) {
  screen = 'rules'; epoch++;
  let md;
  try { md = await (await fetch('rules.md')).text(); } catch { md = '# Rulebook\n\nThe rulebook could not be loaded.'; }
  app.innerHTML = `<div class="page md"><div class="bar"><span style="flex:1"></span><button class="btn" data-do="${back}">Back</button></div>${markdown(md)}</div>`;
}
function markdown(t) {   // just enough for rules.md
  const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/&#42;&#42;(.+?)&#42;&#42;/g, '<strong>$1</strong>');
  return t.trim().split(/\n\s*\n/).map(b => {
    const L = b.split('\n');
    if (/^#+ /.test(b)) { const n = b.match(/^#+/)[0].length; return `<h${n}>${inl(b.slice(n + 1))}</h${n}>`; }
    if (b[0] === '|') { const R = L.filter(l => !/^\|[\s:|-]+$/.test(l)).map(l => l.split('|').slice(1, -1).map(c => inl(c.trim())));
      return `<div class="scroll"><table><tr>${R[0].map(c => `<th>${c}</th>`).join('')}</tr>${R.slice(1).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`; }
    if (/^- /.test(b)) return `<ul>${L.map(l => `<li>${inl(l.slice(2))}</li>`).join('')}</ul>`;
    if (/^\d+\. /.test(b)) return `<ol>${L.map(l => `<li>${inl(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    return `<p>${inl(L.join(' '))}</p>`;
  }).join('');
}

function menu() {
  if (lesson >= 0) { openSheet('<h2>Paused</h2>', [['Back to the lesson', 'go'], ['Leave the lessons']]).then(i => { if (i === 1) home(); }); return; }
  openSheet('<h2>Paused</h2>', [['Back to the game', 'go'], ['Rulebook'], [`Sound and vibration: ${setup.sound ? 'on' : 'off'}`], [`Bot speed: ${setup.quick ? 'fast' : 'relaxed'}`], ['Save and leave']]).then(i => {
    if (i === 1) rules('resume'); if (i === 4) home();
    if (i === 3) { setup.quick = !setup.quick; store.set('setup', setup); menu(); }
    if (i === 2) { setup.sound = !setup.sound; store.set('setup', setup); menu(); }
  });
}

const DO = {
  home, setup: showSetup, start, menu, results, rules: () => rules('home'),
  resume() { const g = store.get('game', null); g ? resume(g) : home(); },
  ready() { me = s.turn; busy = false; screen = 'table'; render(); },
  log() { openSheet(`<h2>What happened</h2><ul class="notes">${log.slice(-40).reverse().map(x => `<li>${x}</li>`).join('')}</ul>`); },
  play() { if (sel !== null) perform(act(sel)); },
  dir(d) { if (sel !== null) perform(act(sel, { dir: +d.dir })); },
  pass() { perform(canSwap() ? { type: 'pass', swap: sel } : { type: 'pass' }); },
  guard() { if (sel !== null) perform({ type: 'pass', guard: sel }); },
  unaim() { aiming = false; render(); },
  power() {
    const w = E.POWERS[s.players[me].race];
    openSheet(`<div class="who">${A.portrait(s.players[me].race)}<div><h2>${w.name}</h2>Once a game</div></div><p>${w.text}</p><p>You also heal ${E.RULES.awakenHeal}. Your turn continues afterwards.</p>`, [['Use it now', 'go'], ['Save it']]).then(i => {
      if (i !== 0 || !canAct()) return;
      if (w.target) { aiming = true; sel = null; render(); } else perform({ type: 'power' });
    });
  },
  skip() { fast = true; epoch++; while (s.phase !== 'over') for (const e of E.apply(s, LEVELS[1].move(s))) log.push(describe(e)); v = s; busy = false; next(); },
  kind(d) { const x = setup.seats[d.i]; x.human = !x.human; keep(); },
  drop(d) { setup.seats.splice(+d.i, 1); keep(); },
  add() { const used = setup.seats.map(x => x.race), names = setup.seats.map(x => x.name); setup.seats.push({ name: BOTS.find(b => !names.includes(b)) || 'Mage', race: [0, 1, 2, 3, 4, 5].find(r => !used.includes(r)) ?? 0, human: false }); keep(); },
  cards,
  teach: () => teach(0),
  rest() { perform({ type: 'rest' }); },
  ghosts() { setup.ghosts = setup.ghosts === false; keep(); },
  level(d) { setup.level = +d.i; keep(); },
};
function keep() { store.set('setup', setup); const y = $('.page')?.scrollTop; showSetup(); $('.page').scrollTop = y; }

app.addEventListener('click', e => {
  const t = e.target.closest('[data-do],[data-card],[data-seat]');
  if (!t || t.disabled || !sheet.hidden) return;
  // A second tap can reach a button that is about to disappear.
  if (['play', 'dir', 'pass', 'rest', 'guard', 'power', 'unaim'].includes(t.dataset.do) && !canAct() && !haunting()) return;
  if (t.dataset.do) { DO[t.dataset.do](t.dataset); return; }
  if (t.dataset.card !== undefined) { const id = +t.dataset.card; tone(240, .05);
    if (sel === id) { openSheet(bigCard(id, E.isSpell(id) ? E.powerOf(v.players[me], E.CARDS[id]) : 0), [['Back', 'go'], ['Put it back']]).then(i => { if (i === 1) { sel = null; render(); } }); return; }
    sel = id; aiming = false; render(); return; }
  const i = +t.dataset.seat;
  if (aiming) { if (E.isLegal(s, { type: 'power', target: i })) perform({ type: 'power', target: i }); return; }
  if (haunting() && E.isLegal(s, { type: 'haunt', target: i })) { perform({ type: 'haunt', target: i }); return; }
  if (canAct() && sel !== null && usable(sel) && needsTarget(sel) && E.isLegal(s, act(sel, { target: i }))) perform(act(sel, { target: i }));
  else seatInfo(i);
});
app.addEventListener('change', e => {
  const d = e.target.dataset;
  if (d.name !== undefined) { setup.seats[d.name].name = e.target.value; store.set('setup', setup); }
  if (d.race !== undefined) { setup.seats[d.race].race = +e.target.value; keep(); }
});
// Android back button. Returns true when the game handled it.
window.hexwakeBack = () => {
  if (!sheet.hidden) { const b = sheet.querySelectorAll('[data-sheet]'); if (b.length && s?.phase !== 'over') sheetDone?.(0); return true; }
  if (screen === 'home') return false;
  if (screen === 'table') { menu(); return true; }
  const back = app.querySelector('[data-do="home"],[data-do="resume"]');
  back ? back.click() : home();
  return true;
};
home();
A.preload();
