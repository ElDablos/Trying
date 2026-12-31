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
let busy = false, say = '', log = [], screen = 'home', epoch = 0, sheetDone = null, fast = false;
const wait = ms => new Promise(r => setTimeout(r, fast ? 0 : ms));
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
function cardHTML(id, playable, i) {
  const c = E.CARDS[id], cls = `card ${playable ? '' : 'off'} ${sel === id ? 'sel' : ''}`;
  if (!E.isSpell(id)) {
    const k = E.ARCANA[c.arcana];
    return `<button class="${cls} arc" style="--g:${A.ARC_HUE[k.group]}" data-card="${id}" aria-label="${k.name}"><span class="hd">${k.kind === 'seal' ? 'Seal' : 'Rite'}</span>${A.arcIcon(c.arcana, '#fff')}<span class="ft">${k.name}</span></button>`;
  }
  const h = A.HUE[c.el];
  return `<button class="${cls}" data-card="${id}" aria-label="${cardName(id)}"><span class="hd" style="color:${h[c.el === 4 || c.el === 3 ? 3 : 0]}"><span class="num">${E.powerOf(v.players[me], c)}</span>${A.elemIcon(c.el)}</span>${A.cardArt(id)}<span class="ft">${E.FORMS[c.form].name}</span></button>`;
}
function omenHTML(p) {
  if (!p.omen) return '';
  return `<span class="omen ${p.omen.kind}" title="${p.omen.kind} ${E.ELEMENTS[p.omen.el].name}">${A.elemIcon(p.omen.el, p.omen.kind === 'warded' ? A.HUE[p.omen.el][0] : A.HUE[p.omen.el][2])}${p.omen.kind === 'warded' ? 'Warded' : 'Exposed'}</span>`;
}
function tagsHTML(p, i) {
  const t = [];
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
function hitHTML(sp, i) {
  if (!sp || !sp.targets.includes(i) || !v.players[i].alive) return '';
  let n = E.impact(v, sp, i);
  if (n > 0 && v.players[i].blight) n = 0;
  return `<span class="hit num ${n > 0 ? 'heal' : n ? '' : 'none'}">${n > 0 ? '+' + n : n || 'safe'}</span>`;
}

const canAct = () => s && !busy && s.phase !== 'over' && s.players[s.turn].human && s.turn === me && s.players[me].alive;
const needsTarget = id => E.isSpell(id) ? E.CARDS[id].form === E.BOLT : !!E.ARCANA[E.CARDS[id].arcana].target;
function usable(id) {
  if (!canAct()) return true;
  if (E.isSpell(id)) return E.matches(s, me, id);
  return E.legalActions(s).some(a => a.type === 'arcana' && E.CARDS[a.card].arcana === E.CARDS[id].arcana);
}
const act = (id, extra = {}) => ({ type: E.isSpell(id) ? 'cast' : 'arcana', card: id, ...extra });

const canSwap = () => sel !== null && E.isLegal(s, { type: 'pass', swap: sel });

function hint() {
  if (!v.spell) return `<div>${me === v.turn && canAct() ? '<b>You open the round.</b> Any spell will do.' : say}</div>`;
  const sp = v.spell, n = E.impact(v, sp, me);
  const on = `Match <b>${E.ELEMENTS[sp.el].name}</b> or <b>${E.FORMS[sp.form].name}</b> to rewrite it.`;
  if (!canAct()) return `<div>${say}</div>`;
  const left = E.RULES.strands - sp.strands;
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
  const rel = s.spell ? { fuel: 'Same element fuels it', quench: 'Opposite element quenches it', neutral: 'New element' }[E.relation(s.spell, c)] : 'Opens';
  let out = `${rel}: ${from === null ? '' : from + ' to '}<b>${sp.amt} ${sp.heal ? 'healing' : 'harm'}</b>`;
  if (!sp.amt) out += ', so it fizzles';
  else if (!needsTarget(sel) && c.form !== E.SHIFT) out += ` for ${who(sp.targets)}`;
  return `<div><b>${c.name}.</b> ${text}<br><span class="sub">${out}.${sp.strands === E.RULES.strands ? ' Final strand!' : ''}</span></div>`;
}
function actions() {
  if (v.phase === 'over') return '<button class="btn go" data-do="results">See the result</button>';
  if (humans().every(p => !p.alive)) return '<button class="btn" data-do="skip">Skip to the end</button>';
  if (!canAct()) return `<button class="btn" disabled>${v.players[v.turn].alive ? esc(v.players[v.turn].name) + ' is thinking' : '...'}</button>`;
  const out = [];
  if (sel !== null && usable(sel)) {
    if (needsTarget(sel)) out.push('<button class="btn" disabled>Tap a player</button>');
    else if (E.isSpell(sel) && E.CARDS[sel].form === E.SHIFT) for (const dir of [1, -1]) {
      const sp = E.weave(s, me, act(sel, { dir }));
      out.push(`<button class="btn go" data-do="dir" data-dir="${dir}">${dir === 1 ? '↻' : '↺'} ${esc(who(sp.targets))}</button>`);
    } else out.push(`<button class="btn go" data-do="play">${E.isSpell(sel) ? 'Cast' : E.ARCANA[E.CARDS[sel].arcana].kind === 'seal' ? 'Set face down' : 'Play'}</button>`);
  }
  if (s.phase === 'weave') {
    const swap = canSwap();
    out.push(`<button class="btn ${out.length ? '' : 'paper'}" data-do="pass">${swap ? `Pass, swap for ${E.RULES.swapCost} life` : 'Pass'}</button>`);
  } else if (!out.length) out.push('<button class="btn" disabled>Choose a card</button>');
  return out.join('');
}

// ---------- table
let lastKey = '';
function render() {
  if (screen !== 'table') return;
  const n = v.players.length, order = Array.from({ length: n - 1 }, (_, k) => (me + 1 + k) % n);
  const picking = canAct() && sel !== null && usable(sel) && needsTarget(sel), self = picking && E.isSpell(sel);
  const sp = v.spell, p = v.players[me], storm = E.stormBonus(v.round);
  const key = sp ? sp.strands + ':' + sp.amt + ':' + v.round : '';
  const hue = sp ? A.HUE[sp.el] : null;
  app.innerHTML = `<div class="table">
    <div class="top"><button data-do="menu">Menu</button><span>Round ${v.round}${storm ? `, storm +${storm}` : ''}</span><button data-do="log">Log</button></div>
    <div class="rivals">${order.map(i => { const q = v.players[i]; return `<button class="seat ${v.turn === i && v.phase !== 'over' ? 'turn' : ''} ${q.alive ? '' : 'dead'} ${picking && q.alive ? 'pick' : ''}" data-seat="${i}">${A.portrait(q.race)}<span class="nm">${esc(q.name)}</span><div class="num life">${q.life}</div>${omenHTML(q)}<div class="tags">${tagsHTML(q, i)}</div>${hitHTML(sp, i)}</button>`; }).join('')}</div>
    <div class="mid">${sp ? `<div class="hex ${key !== lastKey ? 'pop' : ''}">${A.scene(sp.el)}<svg class="rim" viewBox="0 0 100 100"><path d="M50 1L93.5 25.5V74.5L50 99L6.5 74.5V25.5Z" fill="none" stroke="${A.PAPER}" stroke-width="2"/></svg><div class="core ${sp.heal ? 'heal' : ''}" style="--k:${hue[3]}"><span class="num">${sp.amt}</span><span class="what">${sp.heal ? 'healing' : 'harm'}</span><span class="what" style="color:${hue[2]}">${A.elemIcon(sp.el)}${E.ELEMENTS[sp.el].name}</span><span class="what" style="color:${hue[2]}">${A.formIcon(sp.form)}${E.FORMS[sp.form].name}</span></div><div class="brands">${sp.brands.map(b => `<span>${E.BRANDS[b].name}</span>`).join('')}</div></div>`
      : `<div class="hex"><svg class="rim" viewBox="0 0 100 100"><path d="M50 1L93.5 25.5V74.5L50 99L6.5 74.5V25.5Z" fill="${'#0a2f35'}" stroke="#2f727b" stroke-width="1.5" stroke-dasharray="4 3"/></svg><div class="none" style="position:relative;color:var(--soft);max-width:60%">No hex yet.<br>${esc(Nm(v.leader))} ${verb(v.leader, 'opens', 'open')}.</div></div>`}</div>
    <div class="chain">${Array.from({ length: E.RULES.strands }, (_, k) => { const c = v.chain[k]; if (!c) return `<div>${k === 6 ? 'Final' : ''}</div>`; const d = E.CARDS[c.card]; return `<div class="on" style="background:${A.HUE[d.el][d.el === 3 || d.el === 4 ? 3 : 0]}" title="${esc(v.players[c.by].name)}">${A.elemIcon(d.el)}${A.formIcon(d.form)}</div>`; }).join('')}</div>
    <div class="say" aria-live="polite">${sel !== null && canAct() ? preview() : hint()}</div>
    <div><button class="mine ${v.turn === me && v.phase !== 'over' ? 'turn' : ''} ${self ? 'pick' : ''}" data-seat="${me}">${A.portrait(p.race)}<span class="num life">${p.life}</span><span class="r"><b>${esc(p.name)}</b>${omenHTML(p)}<span class="tags">${tagsHTML(p, me)}</span></span>${hitHTML(sp, me)}</button>
    <div class="hand">${p.hand.map(id => cardHTML(id, usable(id))).join('')}</div></div>
    <div class="acts">${actions()}</div><svg id="beams"></svg></div>`;
  lastKey = key;
  beams();
}
function beams() {
  const el = $('#beams'), sp = v?.spell, hx = $('.hex');
  if (!el || !sp || !hx) return;
  const o = el.getBoundingClientRect(), h = hx.getBoundingClientRect(), x = h.x + h.width / 2 - o.x, y = h.y + h.height / 2 - o.y;
  el.innerHTML = sp.targets.map(i => {
    const b = $(`[data-seat="${i}"]`)?.getBoundingClientRect(); if (!b) return '';
    const mine = i === me, tx = mine ? x : b.x + b.width / 2 - o.x, ty = mine ? b.y - o.y : b.bottom - o.y, w = 16;
    return `<path d="M${x - w} ${y}L${tx - 4} ${ty}H${tx + 4}L${x + w} ${y}Z" fill="${sp.heal ? '#5fd39a' : '#ff6a3d'}" opacity="${mine ? .4 : .85}"/>`;
  }).join('');
}
addEventListener('resize', beams);

// ---------- sheets
function openSheet(html, actions = [['Close', 'go']]) {
  sheet.innerHTML = `<div class="box" role="dialog">${html}${actions.map((a, i) => `<button class="btn ${a[1] || ''}" data-sheet="${i}">${a[0]}</button>`).join('')}</div>`;
  sheet.hidden = false;
  return new Promise(r => { sheetDone = i => { sheet.hidden = true; sheetDone = null; r(i); }; });
}
sheet.addEventListener('click', e => { const b = e.target.closest('[data-sheet]'); if (b) sheetDone?.(+b.dataset.sheet); });

function seatInfo(i) {
  const p = v.players[i], r = E.RACES[p.race], o = p.omen, notes = [];
  if (o) notes.push(o.kind === 'warded' ? `<b>Warded against ${E.ELEMENTS[o.el].name}:</b> a hex of that element does nothing to them, harm or healing.` : `<b>Exposed to ${E.ELEMENTS[o.el].name}:</b> a hex of that element does ${E.RULES.exposed} more, harm or healing.`);
  if (p.seal >= 0) notes.push(i === me ? `<b>Your seal, ${E.CARDS[p.seal].name}:</b> ${E.ARCANA[E.sealOf(p)].text}` : '<b>A face-down seal</b> waits for the hex to land.');
  if (p.bloom) notes.push(`<b>Slow Bloom:</b> heals ${E.RULES.bloom} at the start of the next ${p.bloom} rounds, until a hex harms them.`);
  if (p.blight) notes.push('<b>Blight:</b> cannot heal.');
  if (p.burn) notes.push(`<b>Burn:</b> loses ${p.burn} life when the next round starts.`);
  if (p.chill || p.chillNext) notes.push(`<b>Chill:</b> ${E.BRANDS[1].text}`);
  if (p.rooted || p.rootNext) notes.push(`<b>Root:</b> ${E.BRANDS[2].text}`);
  if (p.dazzled && i !== me) notes.push(`<b>Dazzled, hand face up:</b> ${p.hand.map(cardName).join(', ')}.`);
  openSheet(`<div class="who">${A.portrait(p.race)}<div><h2>${esc(p.name)}</h2>${r.name}, ${p.life} of ${p.max} life, ${p.hand.length} cards</div></div><p><b>Boon.</b> ${r.boon}</p><p><b>Flaw.</b> ${r.flaw}</p><ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>`);
}

function describe(e) {   // one line for each event, used by the log and the result sheet
  const P = () => esc(Nm(e.p));
  switch (e.t) {
    case 'cast': return `${P()} ${verb(e.p, 'casts', 'cast')} <b>${E.CARDS[e.card].name}</b> and ${change(e).replace(/^(\w+)s /, (m, w) => nm(e.p) === 'you' ? (w === 'quenche' ? 'quench' : w) + ' ' : m)}.`;
    case 'pass': return `${P()} ${verb(e.p, 'passes', 'pass')}${e.swap !== undefined ? `, ${verb(e.p, 'pays', 'pay')} ${E.RULES.swapCost} life and ${verb(e.p, 'throws', 'throw')} away ${cardName(e.swap)}` : ''}.`;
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
    case 'land': return e.hits.length ? 'The hex lands: ' + e.hits.map(h => `${esc(nm(h.p))} ${h.n > 0 ? '+' : ''}${h.n}`).join(', ') + '.' : 'The hex lands on nobody.';
    case 'round': return `Round ${e.n}. ${esc(Nm(e.leader))} ${verb(e.leader, 'opens', 'open')}.`;
  }
  return '';
}

// ---------- game loop
const clone = x => JSON.parse(JSON.stringify(x));
function save() { store.set('game', s && s.phase !== 'over' ? { s, me, log: log.slice(-80), level: setup.level } : null); }

async function perform(a) {
  const my = epoch, before = clone(s);
  busy = true; sel = null;
  const ev = E.apply(s, a);
  save();
  const settled = ev.find(e => e.t === 'land' || e.t === 'fizzle');
  // Until the result has been shown, keep showing the round that just ended.
  v = settled ? before : s;
  if (settled) {
    if (a.type === 'cast') {
      v.spell = settled.spell || { ...E.weave(before, before.turn, a) };
      v.chain.push({ card: a.card, by: before.turn });
      v.players[before.turn].hand = v.players[before.turn].hand.filter(c => c !== a.card);
    }
  }
  const recap = [];
  for (const e of ev) {
    const line = describe(e);
    if (line) log.push(line);
    if (['cast', 'pass', 'rooted', 'arcana', 'broken'].includes(e.t)) {
      say = line;
      if (e.t === 'cast') tone(300 + 60 * v.spell.strands, .18, 'triangle', 420 + 80 * v.spell.strands);
      if (e.t === 'arcana') tone(620, .35, 'sine', 930);
      render();
      if (!before.players[before.turn].human || settled || e.t === 'rooted') await wait(e.t === 'pass' ? 650 : 1250);
      if (my !== epoch) return;
    } else if (settled && e.t !== 'round') recap.push(e);
  }
  if (settled) {
    if (settled.t === 'land') { tone(settled.spell.heal ? 520 : 160, .6, settled.spell.heal ? 'sine' : 'sawtooth', settled.spell.heal ? 1040 : 45, .16); if (!settled.spell.heal && settled.hits.some(h => h.p === me && h.n < 0)) buzz([40, 40, 90]); }
    if (!fast) await resultSheet(settled, recap, before);
    if (my !== epoch) return;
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
  return openSheet(`<h2>${sp ? `${sp.amt} ${E.ELEMENTS[sp.el].name} ${sp.heal ? 'healing' : 'harm'} lands` : 'The hex fizzles out'}</h2>${sp ? `<p>Aimed at ${esc(who(sp.targets))}.</p>` : ''}<ul>${rows}</ul>${notes.length ? `<ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}`, [[over ? 'See who won' : 'Next round', 'go']]);
}

async function next() {
  const my = epoch;
  if (s.phase === 'over') { store.set('game', null); fast = false; render(); results(); return; }
  const p = s.players[s.turn];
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
    .then(i => i === 0 ? start() : i === 1 ? showSetup() : home());
}

function start() {
  epoch++; fast = false; log = []; say = ''; sel = null; busy = false; lastKey = '';
  s = E.newGame(setup.seats.map(x => ({ ...x, name: x.name.trim() || 'Mage' })), (Math.random() * 2 ** 31) | 0);
  me = Math.max(0, s.players.findIndex(p => p.human));
  v = s; screen = 'table'; save(); next();
}
function resume(g) {
  epoch++; fast = false; s = g.s; v = s; me = g.me; log = g.log; setup.level = g.level; say = ''; sel = null; busy = false; screen = 'table'; next();
}

// ---------- other screens
function home() {
  epoch++; screen = 'home'; s = null;
  const g = store.get('game', null), ok = g && g.s.v === 1;
  app.innerHTML = `<div class="page home">${A.logo()}<h1>Hexwake</h1><p>One spell on the table. Everyone rewrites it. Nobody wants to be under it.</p>
    ${ok ? '<button class="btn go" data-do="resume">Continue your game</button>' : ''}<button class="btn ${ok ? '' : 'go'}" data-do="setup">New game</button><button class="btn" data-do="rules">Rulebook</button></div>`;
}
function showSetup() {
  epoch++; screen = 'setup'; s = null;
  app.innerHTML = `<div class="page"><div class="bar"><h2>Who's playing?</h2><button class="btn" data-do="home">Back</button></div>
  ${setup.seats.map((x, i) => { const r = E.RACES[x.race]; return `<div class="seatrow">${A.portrait(x.race)}<div class="f"><input id="name-${i}" aria-label="Name" maxlength="12" value="${esc(x.name)}" data-name="${i}"><select id="race-${i}" aria-label="Race" data-race="${i}">${E.RACES.map((q, k) => `<option value="${k}" ${k === x.race ? 'selected' : ''}>${q.name}</option>`).join('')}</select><button class="kind" data-do="kind" data-i="${i}">${x.human ? 'Person' : 'Bot'} (tap to change)</button></div>
    ${setup.seats.length > 2 ? `<button class="x" data-do="drop" data-i="${i}" aria-label="Remove ${esc(x.name)}">×</button>` : '<span></span>'}<p><b>Boon.</b> ${r.boon} <b>Flaw.</b> ${r.flaw}</p></div>`; }).join('')}
  ${setup.seats.length < 5 ? '<button class="btn wide" data-do="add">Add a player</button>' : ''}
  <h3 style="font-size:26px;margin-top:22px">Bot skill</h3><div class="seg">${LEVELS.map((l, i) => `<button data-do="level" data-i="${i}" aria-pressed="${i === setup.level}"><b>${l.name}</b><small>${l.text}</small></button>`).join('')}</div>
  <p style="color:var(--soft)">Everyone starts with about ${E.RULES.life[setup.seats.length]} life at a table of ${setup.seats.length}.</p>
  <button class="btn go wide" data-do="start">Deal the cards</button></div>`;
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
  openSheet('<h2>Paused</h2>', [['Back to the game', 'go'], ['Rulebook'], [`Sound and vibration: ${setup.sound ? 'on' : 'off'}`], ['Save and leave']]).then(i => {
    if (i === 1) rules('resume'); if (i === 3) home();
    if (i === 2) { setup.sound = !setup.sound; store.set('setup', setup); menu(); }
  });
}

const DO = {
  home, setup: showSetup, start, menu, results, rules: () => rules('home'),
  resume() { const g = store.get('game', null); g ? resume(g) : home(); },
  ready() { me = s.turn; busy = false; screen = 'table'; render(); },
  log() { openSheet(`<h2>What happened</h2><ul class="notes">${log.slice(-40).reverse().map(x => `<li>${x}</li>`).join('')}</ul>`); },
  play() { perform(act(sel)); },
  dir(d) { perform(act(sel, { dir: +d.dir })); },
  pass() { perform(canSwap() ? { type: 'pass', swap: sel } : { type: 'pass' }); },
  skip() { fast = true; epoch++; while (s.phase !== 'over') for (const e of E.apply(s, LEVELS[1].move(s))) log.push(describe(e)); v = s; busy = false; next(); },
  kind(d) { const x = setup.seats[d.i]; x.human = !x.human; keep(); },
  drop(d) { setup.seats.splice(+d.i, 1); keep(); },
  add() { const used = setup.seats.map(x => x.race), names = setup.seats.map(x => x.name); setup.seats.push({ name: BOTS.find(b => !names.includes(b)) || 'Mage', race: [0, 1, 2, 3, 4, 5].find(r => !used.includes(r)) ?? 0, human: false }); keep(); },
  level(d) { setup.level = +d.i; keep(); },
};
function keep() { store.set('setup', setup); const y = $('.page')?.scrollTop; showSetup(); $('.page').scrollTop = y; }

app.addEventListener('click', e => {
  const t = e.target.closest('[data-do],[data-card],[data-seat]');
  if (!t || t.disabled) return;
  if (t.dataset.do) { DO[t.dataset.do](t.dataset); return; }
  if (t.dataset.card !== undefined) { const id = +t.dataset.card; sel = sel === id ? null : id; tone(240, .05); render(); return; }
  const i = +t.dataset.seat;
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
