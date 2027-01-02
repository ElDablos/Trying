import * as E from './engine.js';
import { LEVELS } from './ai.js';
import * as A from './art.js';
import * as Sound from './audio.js';
import * as F from './feats.js';
import * as FX from './fx.js';
import { create, tidyCode, CODE, SEATS, RELAYS } from './net.js';
import { T, lang, setLang, spellName, describeLT } from './lang.js';

const $ = q => document.querySelector(q), app = $('#app'), sheet = $('#sheet');
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('hexwake.' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { v === null ? localStorage.removeItem('hexwake.' + k) : localStorage.setItem('hexwake.' + k, JSON.stringify(v)); } catch { /* storage is optional */ } },
};
const BOTS = ['Vesna', 'Moss', 'Kael', 'Wren', 'Orrin'];
let setup = store.get('setup', null) || { level: 1, sound: true, seats: [
  { name: 'You', race: 0, human: true }, { name: 'Vesna', race: 5 }, { name: 'Moss', race: 2 }, { name: 'Kael', race: 3 }] };

// Follow the phone's language until someone picks one.
setLang(setup.lang ?? (navigator.language?.startsWith('lt') ? 'lt' : 'en'));
const VERSION = new URLSearchParams(location.search).get('v');   // set by the Android app
const LATEST = 'https://github.com/ElDablos/Trying/releases/tag/hexwake-latest';

let s = null;        // the real game state
let v = null;        // what is on screen (lags behind s while things animate)
let me = 0;          // whose hand is at the bottom
let sel = null;      // selected card id
let aiming = false;  // choosing a target for a race power
let lesson = -1;     // which lesson is on the table, or -1
let trace = [];       // every move of this game, for the history
let busy = false, say = '', log = [], screen = 'home', epoch = 0, sheetDone = null, fast = false;
// 0 quick, 1 relaxed, 2 every move waits for a tap
const pace = () => { const k = setup.pace ?? (setup.quick ? 0 : 1); return lesson >= 0 ? Math.min(k, 1) : k; };
const pause1 = ms => new Promise(r => setTimeout(r, fast ? 0 : (pace() ? ms : ms * .45) * (net && Net.count - at > 4 ? .3 : 1)));
// While somebody reads the log or a card the bots wait. Online nobody can be held up, so there the game goes on unseen.
const reading = () => !sheet.hidden && sheet.dataset.out && screen === 'table';
const wait = async ms => { await pause1(ms); while (!net && !fast && reading()) await new Promise(r => closed.push(r)); };
let closed = [];
const still = () => document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion:reduce)').matches;   // hurry when the others are well ahead
let net = false, at = 0;   // playing with friends, and how many moves of that game have been shown here
let born = [];   // cards that have just come into your hand
let stepping = null;   // set while a move waits for the player's tap
const face = p => A.portrait(p.art || p.race);
const level = () => s.boss ? E.foe(s.boss.k, s.boss.night).level : setup.level;
const humans = () => s.players.filter(p => p.human);

// ---------- sound
const sfx = (name, o) => { if (!fast) Sound.play(name, o); };
const musicLevel = () => setup.music ?? (setup.sound ? 2 : 0);
const buzz = n => { if (setup.sound && !fast) try { navigator.vibrate?.(n); } catch { /* no motor */ } };

// ---------- words
const isYou = i => i === me && v.players.filter(p => p.human).length === 1;
// The default name is a word, so it follows the language. Anything else is left as typed.
const named = n => n === 'You' || n === 'Tu' ? T('You') : n;
const nm = i => isYou(i) ? T('you') : named(v.players[i].name);
const Nm = i => isYou(i) ? T('You') : named(v.players[i].name);
const verb = (i, one, many) => isYou(i) ? many : one;
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + T(' and ') + a.at(-1);
function who(targets) {
  const all = E.living(v);
  if (targets.length === all.length) return T('everyone');
  if (targets.length === all.length - 1 && all.length > 2) return T('everyone but {0}', nm(all.find(i => !targets.includes(i))));
  return list(targets.map(nm));
}
const cardName = id => { const c = E.CARDS[id]; return E.isSpell(id) ? `${spellName(c)} ${c.power}` : c.name; };
function change(e) {
  if (e.rel === 'open') return `opens at ${e.to}`;
  const w = { fuel: 'fuels', quench: 'quenches', neutral: 'turns' }[e.rel];
  return `${w} it, ${e.from} to ${e.to}`;
}

// ---------- pieces
const GEM = ['#e8431a', '#2f8fe6', '#7f9a2c', '#4fb7b4', '#e0a020', '#8d46c8'];
const second = c => c.el2 === undefined ? '' : `<span class="gem el two" style="--g:${GEM[c.el2]}">${A.elemIcon(c.el2, '#fff')}</span>`;   // a twin's other element
const brandsOf = c => [c.el, c.el2].filter(b => b !== undefined).map(b => `<b>${E.BRANDS[b].name}.</b> ${E.BRANDS[b].text}`).join(' ');
const typeOf = k => k.relic ? k.kind === 'seal' ? T('Relic seal, set face down') : T('Relic, works at once') : k.kind === 'seal' ? T('Seal, set face down') : T('Rite, works at once');
// Four kinds of cards, each with a frame, a name plate and a mark of its own: spells in iron with a number, twins in two colours,
// arcana in silver and ivory under a star, relics in gold under a crown.
const kindOf = c => c.arcana === undefined ? c.el2 === undefined ? 'spell' : 'twin' : E.ARCANA[c.arcana].relic ? 'relic' : 'arcana';
const FRAME = { spell: '', twin: '', arcana: '-arc', relic: '-relic' }, twinHue = c => c.el2 === undefined ? '' : `;--g2:${GEM[c.el2]}`;
function cardHTML(id, playable) {   // the small card in your hand
  const c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana], gem = spell ? GEM[c.el] : A.ARC_HUE[k.group];
  return `<button class="card t-${kindOf(c)} ${playable ? '' : 'off'} ${sel === id ? 'sel' : ''} ${born.includes(id) ? 'born' : ''}" data-card="${id}" style="--g:${gem}${twinHue(c)};background-image:url(art/frame-s${FRAME[kindOf(c)]}.webp),url(${A.cardImage(id, true)})" aria-label="${spell ? cardName(id) : k.name}">${spell
    ? `<span class="gem num">${E.powerOf(v.players[me], c)}</span><span class="gem el">${A.elemIcon(c.el, '#fff')}</span>${second(c)}<span class="ft">${E.FORMS[c.form].name}</span>`
    : `<span class="gem mark">${A.sign(kindOf(c))}</span><span class="gem el">${A.arcIcon(c.arcana, '#fff')}</span><span class="ft two">${k.name}</span>`}</button>`;
}
function bigCard(id, power) {        // the full card with its rules
  const c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana], f = spell && E.FORMS[c.form];
  const text = spell ? c.form === E.BRAND ? brandsOf(c) : f.text : k.text;
  return `<div class="big t-${kindOf(c)} ${spell ? c.el2 !== undefined && c.form === E.BRAND ? 'wordy' : '' : 'arcana'}" style="--g:${spell ? GEM[c.el] : A.ARC_HUE[k.group]}${twinHue(c)}"><img src="${A.cardImage(id)}" alt="" loading="lazy" draggable="false"><img src="art/frame${FRAME[kindOf(c)]}.webp" alt="" draggable="false">
    <span class="gem num">${spell ? power ?? c.power : A.sign(kindOf(c))}</span><span class="gem el">${spell ? A.elemIcon(c.el, '#fff') : A.arcIcon(c.arcana, '#fff')}</span>${spell ? second(c) : ''}
    <div class="tx"><b class="ty">${spell ? spellName(c) : typeOf(k)}</b>${text}</div><span class="pl">${c.name}</span></div>`;
}
function omenHTML(p) {
  if (!p.omen) return '';
  return `<span class="omen ${p.omen.kind}" title="${E.ELEMENTS[p.omen.el].name}">${A.elemIcon(p.omen.el, A.HUE[p.omen.el][2])}${p.omen.kind === 'warded' ? T('Warded') : T('Exposed')}</span>`;
}
function tagsHTML(p, i) {
  const t = [];
  if (!p.alive) t.push(v.ghosts ? T('Ghost') : T('Fallen'));
  if (E.awake(p) && i !== me) t.push(`<span class="wake">${T('Awake')}</span>`);
  if (i === me && p.guard) t.push(p.guarded && (p.shield ?? -1) >= 0 ? `<span class="shielded"><img src="${A.cardImage(p.shield, true)}" alt="">${T('Guard {0}', p.guard)}</span>` : T('Guard {0}', p.guard));
  if (i === me && p.seal >= 0) t.push(`<span class="seal">${E.CARDS[p.seal].name}</span>`);
  if (v.silence === i) t.push(E.ARCANA[E.SILENCE].name);
  if (v.toll === i) t.push(E.ARCANA[E.TOLL].name);
  if (p.haste) t.push(E.ARCANA[E.QUICK].name);
  if (v.crown === i) t.push(E.ARCANA[E.CROWN].name);
  if (p.bloom) t.push(T('Bloom {0}', p.bloom));
  if (p.blight) t.push(T('Blight'));
  if (p.bond >= 0) t.push(T('Bond: {0}', esc(nm(p.bond))));
  if (p.burn) t.push(T('Burn {0}', p.burn));
  if (p.chill || p.chillNext) t.push(T('Chill'));
  if (p.rooted || p.rootNext) t.push(T('Root'));
  if (p.dazzleNext) t.push(T('Dazzle'));
  if (E.faceUp(v, i)) t.push(i === me ? T('Your hand is open') : `<span class="peek" aria-label="${T('Hand face up')}">${p.hand.map(id => E.isSpell(id) ? A.elemIcon(E.CARDS[id].el) : A.arcIcon(E.CARDS[id].arcana)).join('')}</span>`);
  return t.map(x => x.startsWith('<') ? x : `<span>${x}</span>`).join('');
}
function hitHTML(sp, i, maybe) {
  if (!sp || !sp.targets.includes(i) || !v.players[i].alive) return '';
  let n = E.impact(v, sp, i);
  if (n > 0 && v.players[i].blight) n = 0;
  return `<span class="hit num ${maybe ? 'maybe' : ''} ${n > 0 ? 'heal' : n ? '' : 'none'}">${n > 0 ? '+' + n : n || T('safe')}</span>`;
}

const canAct = () => s && !busy && s.phase !== 'over' && s.players[s.turn].human && s.turn === me && s.players[me].alive;
const haunting = () => s && !busy && s.phase === 'haunt' && s.turn === me && s.players[me].human;
const needsTarget = id => E.isSpell(id) ? [E.BOLT, E.TRADE].includes(E.CARDS[id].form) : !!E.ARCANA[E.CARDS[id].arcana].target;
function usable(id) {
  if (!canAct()) return true;
  if (E.isSpell(id)) return E.matches(s, me, id);
  return E.legalActions(s).some(a => a.type === 'arcana' && E.CARDS[a.card].arcana === E.CARDS[id].arcana);
}
// The hex as it would be if you confirmed what is selected now. Seats and the hex show it live.
function foresee() {
  if (sel === null || !canAct() || !usable(sel)) return null;
  const c = E.CARDS[sel];
  if (E.isSpell(sel)) return needsTarget(sel) || c.form === E.SHIFT ? null : E.weave(s, me, act(sel));
  if (c.arcana === E.VEIL) return E.unveil(s, me);
  return c.arcana === E.PRICE ? { ...s.spell, amt: s.spell.amt + E.RULES.priceGrow } : null;
}
// Somebody else is playing: your hand sinks into the table until it is your turn again.
const resting = () => screen === 'table' && v.phase !== 'over' && !canAct() && !haunting();
const act = (id, extra = {}) => ({ type: E.isSpell(id) ? 'cast' : 'arcana', card: id, ...extra });

const canSwap = () => sel !== null && E.isLegal(s, { type: 'swap', card: sel });

// While hands lie open: how to see them.
const openHands = () => canAct() && v.players.some((p, i) => i !== me && E.faceUp(v, i));
// The text over the buttons tells what just happened. What to do is told only in the first few games.
const learning = () => lesson >= 0 || record().games < 5;
function hint() {
  if (haunting()) return `<div>${T('<b>You are a ghost.</b> Tap a player to flip their omen, from warded to exposed or back.')}</div>`;
  if (v.phase === 'haunt') return `<div>${say || T('The ghosts are stirring.')}</div>`;
  if (!v.spell) return `<div>${me === v.turn && canAct() ? T('<b>You open the round.</b> Any spell will do.') + (openHands() && learning() ? `<br><span class="sub">${T('Tap a rival to see their open hand.')}</span>` : '') : say}</div>`;
  const sp = v.spell, n = E.impact(v, sp, me);
  const on = T('Match <b>{0}</b> or <b>{1}</b> to rewrite it.', E.ELEMENTS[sp.el].name, E.FORMS[sp.form].name);
  if (!canAct()) {
    const gone = v.landing ? 0 : v.players[me].passed, note = gone === 1 ? T('You are out until the next round') : gone === 3 ? T('You can answer again if the hex changes') : '';
    return `<div>${say}${note ? `${say ? '<br>' : ''}<span class="sub">${note}.</span>` : ''}</div>`;
  }
  const left = E.finalStrand(s) - sp.strands;
  if (s.players[me].nightfall) return `<div>${T('<b>Nightfall.</b> Your next spell is final.')}</div>`;
  if (aiming) return `<div>${T('<b>Slipstream.</b> Tap the rival who takes your place.')}</div>`;
  if (!learning()) return `<div>${say}${left === 1 ? ` <b>${T(' The next strand is final.')}</b>` : ''}</div>`;
  return `<div>${say ? say + '<br>' : ''}<span class="sub">${n < 0 ? T('This costs you {0} life. ', -n) : n > 0 ? T('This heals you {0}. ', n) : ''}${on}${left === 1 ? T(' The next strand is final.') : ''}${openHands() ? ' ' + T('Tap a rival to see their open hand.') : ''}</span></div>`;
}
function whyNot(id) {
  return ({
    used: T('You can play one arcana a round.'), still: T('Still Hall: nobody can play arcana this round.'), silence: T('Iron Silence: no arcana until the round ends.'), seal: T('You already have a seal in place.'),
    few: T('There are not enough players left for it.'), hex: T('There is no hex yet. Open the round with a spell first.'), weak: T('You need more than {0} life to pay for it.', E.RULES.veil), aim: T('The hex is not aimed at you, or it is your own.'),
    hands: T('No rival has any cards to throw away.'), all: T('The hex is already aimed at every rival.'), first: T('There is only one strand and no brand to undo.'), last: T('The next strand is already the final one.'), echo: T('That spell is no longer in the discards.'), crown: T('You open the next round anyway.'),
    blight: T('Blight stops your healing.'), ill: T('Every rival already has Blight.'), poor: T('No rival has any life to spare.'),
  })[E.blocked(s, id)] || T("It can't be used right now.");
}
function preview() {
  const c = E.CARDS[sel];
  if (!E.isSpell(sel)) {
    const k = E.ARCANA[c.arcana];
    return `<div><b>${k.name}.</b> ${k.text}${usable(sel) ? needsTarget(sel) && openHands() ? `<br><span class="sub">${T('Hold a rival to see their open hand first.')}</span>` : '' : `<br><span class="sub">${whyNot(sel)}</span>`}</div>`;
  }
  const f = E.FORMS[c.form], text = (c.form === E.BRAND ? c.el2 === undefined ? brandsOf(c) : `${E.BRANDS[c.el].name}, ${E.BRANDS[c.el2].name}.` : f.text) + (c.el2 === undefined ? '' : ' ' + T('Match one of its elements and the hex becomes the other.'));
  if (!usable(sel) && E.canGuard(s, me)) { const lose = -E.impact(s, s.spell, me), o = s.players[me].omen, free = E.shieldsOf(sel).includes(E.LIGHT) && o?.kind === 'exposed' && o.el === s.spell.el ? E.RULES.exposed : 0; return `<div><b>${c.name}.</b> ${text}<br><span class="sub">${T('No match. As a guard it is destroyed, and you lose {0} life instead of {1}.', Math.max(0, lose - free - E.guardValue(s.players[me], sel)), lose)} ${E.toAnswer(s).every(i => i === me || s.players[i].rooted) || !learning() ? '' : T('If the hex changes after that, you may answer again.') + ' '}${E.shieldsOf(sel).filter(el => el !== E.EARTH).map(el => E.SHIELDS[el].text).join(' ')}</span></div>`; }
  if (!usable(sel)) return `<div><b>${c.name}.</b> ${text}<br><span class="sub">${T("It doesn't match {0} or {1}.", E.ELEMENTS[s.spell.el].name, E.FORMS[s.spell.form].name)}</span></div>`;
  const sp = E.weave(s, me, act(sel, { target: me, dir: 1 })), from = s.spell ? s.spell.amt : null;
  const rel = s.spell ? { fuel: T('Same element'), quench: T('Opposite element'), neutral: T('New element') }[E.relation(s.spell, c)] : T('Opens'), spark = E.SPARKS[E.sides(s.spell, c)[0]];
  let out = `${rel}: ${from === null ? '' : T('{0} to ', from)}<b>${sp.amt} ${sp.heal ? T('healing') : T('harm')}</b>`;
  if (c.el2 !== undefined) out += `, ${E.ELEMENTS[sp.el].name}`;
  if (!sp.amt) out += T(', so it fizzles');
  else if (!needsTarget(sel) && c.form !== E.SHIFT) out += T(' for {0}', esc(who(sp.targets)));
  return `<div><b>${c.name}.</b> <span class="gen">${text}</span><br><span class="sub">${out}.${s.spell && E.relation(s.spell, c) === 'fuel' ? ` <b>${spark.name}:</b> ${spark.text}` : ''}${sp.strands === E.finalStrand(s) ? T(' Final strand!') : ''}</span></div>`;
}
// Throw away the chosen card for a new one and play on. Stoneborn never can, so they never see the button.
function swapButton(out) {
  const why = E.swapBlocked(s); if (sel === null || why === 'stone' || why === 'empty') return;
  out.push(`<button class="btn" data-do="swap" ${why ? 'disabled' : ''}><span>${T('Swap')}<small>${why === 'used' ? T('once a round') : E.rule(s, 'swapCost') ? T('for {0} life', E.rule(s, 'swapCost')) : T('for free')}</small></span></button>`);
}
// With friends at the table, the end can only be skipped to once it has been played.
const canSkip = () => humans().every(p => !p.alive) && (!net || Net.over);
const turning = () => canAct() && !aiming && sel !== null && usable(sel) && !needsTarget(sel) && E.isSpell(sel) && E.CARDS[sel].form === E.SHIFT;
// The two turning arrows stand on their own sides of the hex, each with the faces it would strike.
function turnsHTML() {
  if (stepping || !turning()) return '';
  const hits = ts => { const all = E.living(v); return ts.length === all.length ? T('Hits everyone') : ts.length > 1 && ts.length === all.length - 1 ? T('Spares only {0}', esc(nm(all.find(i => !ts.includes(i))))) : T('Hits {0}', ts.map(i => esc(nm(i))).join(', ')); };
  return [1, -1].map(dir => { const to = E.weave(s, me, act(sel, { dir })).targets;   // going up the left side of the hex is clockwise
    return `<button class="turns ${dir < 0 ? 'ccw' : 'cw'}" data-do="dir" data-dir="${dir}" aria-label="${dir < 0 ? T('Counterclockwise') : T('Clockwise')}. ${hits(to)}"><span class="blade"><img src="art/turn.webp" alt="" decoding="sync"></span>${to.length < 4 ? `<span class="onto">${to.map(i => face(s.players[i])).join('')}</span>` : `<small>${hits(to)}</small>`}</button>`; }).join('');
}
function actions() {
  if (stepping) return `<button class="btn go" data-do="step">${T('Continue')}</button>`;
  if (v.phase === 'over') return `<button class="btn go" data-do="results">${T('See the result')}</button>`;
  if (haunting()) return `<button class="btn paper" data-do="rest">${T('Rest this round')}</button>${canSkip() ? `<button class="btn" data-do="skip">${T('Skip to the end')}</button>` : ''}`;
  if (canSkip()) return `<button class="btn" data-do="skip">${T('Skip to the end')}</button>`;
  if (!canAct()) {
    const odd = net && !v.landing && trouble1();
    return !odd ? '' : `<div class="waits">${face(v.players[v.turn])}<span><b>${odd.text}</b></span></div>${odd.help ? `<button class="btn" data-do="standin">${T('Let a bot play')}</button>` : ''}`;
  }
  if (aiming) return `<button class="btn" data-do="unaim">${T('Never mind')}</button>`;
  const out = [];
  if (sel !== null && usable(sel)) {
    // A card that needs a target has no button: its text says so and the players it can strike glow. The two turning arrows stand beside the hex.
    if (!needsTarget(sel) && !turning()) out.push(`<button class="btn go" data-do="play">${E.isSpell(sel) ? lang === 'en' ? 'Cast' : T('Cast it') : E.ARCANA[E.CARDS[sel].arcana].kind === 'seal' ? T('Set') : T('Play')}</button>`);
  }
  if (s.phase === 'weave') {
    if (sel !== null && E.canGuard(s, me)) out.push(`<button class="btn shieldbtn" data-do="guard"><span>${T('Guard {0}', E.guardValue(s.players[me], sel))}${E.isSpell(sel) ? `<small>${E.SHIELDS[E.CARDS[sel].el].short}</small>` : ''}</span></button>`);
    swapButton(out);
    out.push(   // always there, whatever is selected
      `<button class="btn paper" data-do="pass"><span>${T('Pass')}<small>${E.toAnswer(s).every(i => i === me || s.players[i].rooted) ? T('the hex lands') : s.boss ? T('for now') : T('for the round')}</small></span></button>`);
  } else { swapButton(out); if (!out.length) out.push(`<button class="btn" disabled>${T('Choose a card')}</button>`); }
  return out.join('');
}

// ---------- table
let lastKey = '', wasDown = true, turnedAt = -1e4;
let sameTurn = false;   // after a swap or an arcana it still is your turn, so nobody needs telling
function yourTurn() {
  if (sameTurn) return;
  sfx('turn'); buzz(18);
  $('.yours')?.remove();
  const d = document.createElement('div'); d.className = 'yours'; d.innerHTML = `<b>${humans().length > 1 ? esc(named(s.players[me].name)) : T('Your turn')}</b>`;
  document.body.append(d); setTimeout(() => d.remove(), 1300);
}
// How close the end is for you, from 0 to 1. The music follows it.
function peril() {
  const p = v.players[me], sp = v.spell, n = sp && p.alive ? -E.impact(v, sp, me) : 0;
  return Math.min(1, (E.stormBonus(v) ? .3 : 0) + Math.min(.3, E.darkness(v) * .15) + (p.alive && E.awake(p) ? .35 : 0) + (n > 0 ? Math.min(.6, n / Math.max(1, p.life) * .8) : 0) + (E.living(v).length === 2 && v.players.length > 2 ? .2 : 0));
}
const embers = `<div class="embers"><b></b><b></b><b></b>${Array.from({ length: 12 }, (_, i) => `<i style="left:${(i * 37 + 9) % 97}%;animation-duration:${9 + i * 5 % 8}s;animation-delay:-${i * 2.3}s"></i>`).join('')}</div>`;
// Who plays when, starting from whoever is playing now: first everyone who still has to answer the hex,
// then the rest. Rooted players lose their turn, so they have no place in it.
function queue() {
  const n = v.ring.length, from = v.phase === 'haunt' ? v.leader : v.turn, at = v.ring.indexOf(from);
  const all = Array.from({ length: n }, (_, k) => v.ring[(at + k * v.dir + n * n) % n]).filter(i => v.players[i].alive && (i === from || !v.players[i].rooted));
  const done = i => i !== from && v.spell && (v.spell.last === i || v.players[i].passed);
  return [...all.filter(i => !done(i)), ...all.filter(i => done(i) && v.players[i].passed !== 1)];   // whoever passed is out until the next round
}
// Whoever is thinking: fire runs round the frame, and a circle of runes turns on the portrait over an hourglass.
function mindHTML(i) {
  if (v.turn !== i || v.landing || v.phase === 'over' || canAct() && i === me) return '';
  const n = esc(named(v.players[i].name));
  return `<span class="aura"></span><span class="fire"></span><span class="mind" role="img" aria-label="${v.players[i].alive ? T('{0} is thinking', n) : T('{0} is choosing', n)}"><i></i><svg viewBox="0 0 48 48" aria-hidden="true"><path class="a" d="M12 4h24l-2 4H14zM12 44h24l-2-4H14z"/><path class="b" d="M15 9c0 9 7 10 7 15s-7 6-7 15h18c0-9-7-10-7-15s7-6 7-15z"/><path class="c" d="M18 14h12c-1 4-5 6-6 9-1-3-5-5-6-9zM17 38c1-5 5-6 7-9 2 3 6 4 7 9z"/></svg></span>`;
}
function placeHTML(line, i) {
  const k = line.indexOf(i);
  if (v.landing || k !== 1 && (v.phase !== 'haunt' || k < 0)) return '';   // whoever is playing has stepped forward, and the rest of the order is a tap away
  return `<span class="place ${k === 1 ? 'next' : ''}">${v.phase === 'haunt' ? k + 1 : T('Next')}</span>`;
}
// What lies on a rival, as small signs: a blue ring is a ward, a broken red ring is a weakness, and a violet ring is a seal.
const marksHTML = p => p.alive ? `<span class="mk">${p.omen ? `<i class="${p.omen.kind}" aria-label="${p.omen.kind === 'warded' ? T('Warded') : T('Exposed')}: ${E.ELEMENTS[p.omen.el].name}">${A.elemIcon(p.omen.el, '#fff')}</i>` : ''}${p.seal >= 0 ? `<i class="sl" aria-label="${T('Seal')}">${A.sign('seal')}</i>` : ''}</span>` : '';
// A portrait with a band: who wove last, who has passed, and who is only missing a turn.
function faceHTML(p, i) {
  const last = v.spell && v.spell.last === i, k = !p.alive || !v.spell ? '' : last ? 'cast' : p.passed === 1 ? 'out' : p.passed ? 'was' : '';
  const g = i !== me && p.alive && p.guard ? `<i class="gd" aria-label="${T('Guard {0}', p.guard)}">${A.sign('guard')}${p.guard}</i>` : '';   // a rival's shield stands where the word would
  const word = !k || g && (p.guarded || last) ? '' : last ? T('Cast') : p.passed === 2 ? T('Stuck') : p.passed === 3 && p.guarded ? T('Guards') : T('Passed');
  return `<span class="pw ${k}">${face(p)}${word || g ? `<span class="band">${word}${g}</span>` : ''}</span>`;
}
const digits = n => n > 9999 ? ' d5' : n > 999 ? ' d4' : n > 99 ? ' d3' : '';   // healing has no limit, so the number may need to shrink
// Seats stand still. When a card makes players change places, they glide there.
// Whoever's turn it is drops out from under the rail, and slips back when it is over. The hex makes room for them.
const sizes = new Map();
function glide(was) {
  if (!was.size || fast || still()) return;
  for (const el of document.querySelectorAll('.rivals .seat,.mine,.hex')) {
    const hex = el.matches('.hex'), a = was.get(hex ? 'hex' : el.dataset.seat), b = restBox(el); if (!a) continue;
    const dx = a.x - b.x, dy = a.y - b.y, k = a.width / b.width; if (Math.abs(dx) < 2 && Math.abs(dy) < 2 || !b.width) continue;
    el.animate([{ transformOrigin: '0 0', transform: `translate(${dx}px,${dy}px)${hex ? ` scale(${k})` : ''}` }, { transformOrigin: '0 0', transform: 'none' }], { duration: hex ? 420 : Math.abs(dx) > 2 ? pace() ? 900 : 450 : dy < 0 ? 520 : 340, easing: !hex && dy < 0 && Math.abs(dx) < 2 ? 'cubic-bezier(.2,1.35,.4,1)' : 'cubic-bezier(.3,.7,.3,1)' });
  }
}
// Where a thing lies once it has come to rest, whatever is still moving it.
function restBox(el) {
  let x = 0, y = 0; for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft + (e === el ? 0 : e.clientLeft); y += e.offsetTop + (e === el ? 0 : e.clientTop); }
  return new DOMRect(x, y, el.offsetWidth, el.offsetHeight);
}
// Numbers do not jump, they run to where they are going.
const rolled = new Map();
function roll(el, key, to, ms = 700) {
  const from = rolled.get(key); rolled.set(key, to);
  if (!el || from === undefined || from === to || fast || still()) return;
  const t0 = performance.now(), my = epoch, mine = el.rolling = {}; el.classList.add(to > from ? 'up' : 'dn'); el.textContent = from;
  (function step() { if (!el.isConnected || my !== epoch || el.rolling !== mine) return; const k = Math.min(1, (performance.now() - t0) / ms), n = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); el.textContent = n; if (k < 1) { rolled.set(key, n); requestAnimationFrame(step); } else rolled.set(key, to); })();
}

// Darkness: how deep it is, or that it deepens next round. A tap tells the rest.
const deeper = g => E.darkness({ ...g, round: g.round + 1 }) > E.darkness(g);
const darkHTML = () => E.darkness(v) || deeper(v) ? `<button class="ev dusk ${E.darkness(v) ? 'on' : ''}" data-do="dark" aria-label="${T('Darkness')} ${E.darkness(v)}"><img src="art/dark.webp" alt="">${E.darkness(v) || ''}${deeper(v) ? '<i>▲</i>' : ''}</button>` : '';
const darkText = (g, round = g.round) => { const x = { ...g, round }; return T('<b>Darkness {0}.</b> Every hit is {1} harder, and everyone loses {2} life at the start of each round, but never their last.', E.darkness(x), E.rule(x, 'darkHarm') * E.darkness(x), E.bite(x)); };
const darkRow = (text, when, on) => `<p class="evt dusk ${on ? 'on' : ''}"><img class="sign" src="art/dark.webp" alt=""><span><small>${when}</small>${text}</span></p>`;
const darkSoon = g => deeper(g) ? darkRow(darkText(g, g.round + 1), T('Later, in round {0}', g.round + 1)) : '';
// A word that is too long for its place gets smaller until it fits, in any language and on any phone.
const TIGHT = '.acts .btn small,.nm,.party b,.party small,.sums small,.turns b,.which b,.which small,.tile b,.card .ft,.mini .cap b,.big .pl,.seat .omen,.choose b,.btn>span,.evs .ev,.ty';
function trim() {
  for (const e of document.querySelectorAll(TIGHT)) {
    if (e.style.fontSize) e.style.fontSize = '';
    e.classList.remove('bare');
    const w = e.clientWidth; if (!w || e.scrollWidth <= w + 1) continue;
    let f = parseFloat(getComputedStyle(e).fontSize); const least = e.matches('.ev') ? 11.5 : Math.max(8.5, f * .6);
    while (f > least && e.scrollWidth > w + 1) { f = Math.max(least, f - .5); e.style.fontSize = f + 'px'; }
    if (e.matches('.ev.on[data-do=event]') && e.scrollWidth > w + 1) e.classList.add('bare');   // the sign alone; a tap tells the rest
  }
  // Labels that stand in a row share one size: the longest of them decides.
  for (const row of document.querySelectorAll('.home .small')) { const all = [...row.querySelectorAll('b')], f = Math.min(...all.map(b => parseFloat(getComputedStyle(b).fontSize))); for (const b of all) b.style.fontSize = f + 'px'; }
}
for (const e of [app, sheet]) new MutationObserver(trim).observe(e, { childList: true, subtree: true });   // runs before anything is painted
addEventListener('resize', trim); document.fonts?.ready.then(trim);

// The table is drawn anew after every move, but only what has changed is touched: pictures stay where they are and nothing flickers.
const keyOf = n => n.nodeType === 1 ? n.dataset.key ?? n.dataset.seat ?? n.dataset.card ?? null : null, kind1 = n => n.nodeName + (n.nodeType === 1 ? '.' + (n.classList[0] || '') : '');
function patch(a, b) {
  if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of b.attributes) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.id !== 'beams') patchKids(a, b);
}
function patchKids(a, b) {
  const old = [...a.childNodes], keyed = new Map(old.filter(n => keyOf(n) !== null).map(n => [keyOf(n), n])), used = new Set(); let at = 0;
  const pairs = [...b.childNodes].map(want => {   // first find what is already there
    const key = keyOf(want); let have;
    if (key !== null) have = keyed.get(key);
    else { const i = old.findIndex((n, i) => i >= at && keyOf(n) === null && kind1(n) === kind1(want)); if (i >= 0) { have = old[i]; at = i + 1; } }
    if (!have || used.has(have) || have.nodeName !== want.nodeName) return [want, null];
    used.add(have); return [want, have];
  });
  for (const n of old) if (!used.has(n)) n.remove();
  let cur = a.firstChild;
  for (const [want, have] of pairs) {   // then put everything in order, moving only what has to move
    if (!have) { a.insertBefore(want, cur); continue; }
    if (have === cur) cur = cur.nextSibling; else a.insertBefore(have, cur);
    patch(have, want);
  }
}
const draft = document.createElement('template');
function paint(html) {
  draft.innerHTML = html; const now = app.firstElementChild, next = draft.content.firstElementChild;
  if (now?.classList.contains('table') && app.childElementCount === 1) { patch(now, next); trim(); } else app.replaceChildren(next);
}

function render() {
  if (screen !== 'table') return;
  if (sel !== null && !s.players[me].hand.includes(sel)) sel = null;   // it has been played or lost
  // Rivals sit where they sit at the table, clockwise from you. Only the labels move, unless a card moves the players.
  const at = v.ring.indexOf(me), line = queue();
  const order = [...v.ring.slice(at + 1), ...v.ring.slice(0, at)];
  const was = new Map([...document.querySelectorAll('.rivals .seat,.mine,.table .hex')].map(el => [el.dataset.seat ?? 'hex', el.getBoundingClientRect()]));
  if (!canAct()) aiming = false;
  const next = foresee(), picking = aiming || canAct() && sel !== null && usable(sel) && needsTarget(sel), haunt = haunting(), self = picking && !aiming && E.isLegal(s, act(sel, { target: me }));
  const sp = v.spell, shown = next || sp, p = v.players[me], storm = E.stormBonus(v);
  const down = resting() && p.alive, turned = down !== wasDown; wasDown = down;
  if (turned) turnedAt = performance.now();
  const moved = performance.now() - turnedAt < 420;   // the table may be drawn again before the cards have settled
  const may = i => ((picking && (aiming || E.isLegal(s, act(sel, { target: i })))) || (haunt && !v.players[i].haunted)) && v.players[i].alive, out = i => order.length === 1 || v.phase === 'over' || v.turn === i && !v.landing || v.landing && sp?.targets.includes(i) || may(i);
  const key = sp ? sp.strands + ':' + sp.amt + ':' + v.round : '';
  const hue = sp ? A.HUE[sp.el] : null, aimed = i => shown && shown.targets.includes(i) && v.players[i].alive ? shown.heal ? 'aided' : 'aimed' : '';
  scene(s?.boss ? s.boss.k : -1); app.classList.remove('front');
  let words = sel !== null && canAct() ? preview() : hint(); if (words === '<div></div>' && canAct()) words = `<div class="sub">${T('Tap a card to see what it does.')}</div>`;
  const wide = innerWidth + 'x' + innerHeight + words;
  paint(`<div class="table ${down ? 'waiting' : ''}${sel !== null && canAct() ? ' told' : ''}">${E.darkness(v) ? `<div class="gloom" style="--d:${Math.min(3, E.darkness(v))}"></div>` : ''}${embers}
    <div class="top"><button class="round" data-do="menu" aria-label="${T('Menu')}">${ICON.gear}</button><span class="evs"><b>${T('Round {0}', v.round)}${v.dir < 0 ? ' ↺' : ''}</b>${storm ? `<button class="ev storm" data-do="dark" aria-label="${T('Storm +{0}', storm)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 1L4 14h6l-2 9 12-14h-7z"/></svg>+${storm}</button>` : ''}${darkHTML()}${v.event >= 0 || v.coming >= 0 ? `<button class="ev ${v.event >= 0 ? 'on' : ''}" data-do="event" aria-label="${v.event >= 0 ? E.EVENTS[v.event].name : T('Next: {0}', E.EVENTS[v.coming].name)}"><img src="art/event-${v.event >= 0 ? v.event : v.coming}.webp" alt=""><span>${v.event >= 0 ? E.EVENTS[v.event].name : T('Next: {0}', E.EVENTS[v.coming].name)}</span></button>` : ''}</span><button class="round" data-do="log" aria-label="${T('Log')}"><img src="art/menu-5.webp" alt=""></button></div>
    <div class="rivals${order.length === 1 ? ' solo' : ''}">${order.map(i => { const q = v.players[i]; return `<button class="seat ${v.turn === i && v.phase !== 'over' ? 'turn' : ''} ${out(i) ? 'out' : ''} ${q.alive ? '' : 'dead'} ${aimed(i)} ${may(i) ? 'pick' : ''}" data-seat="${i}">${mindHTML(i)}${placeHTML(line, i)}${faceHTML(q, i)}${q.alive ? `<span class="held num" aria-label="${T('{0} cards in hand', q.hand.length)}">${q.hand.length}</span>` : ''}<span class="tags">${tagsHTML(q, i)}</span><span class="num life${digits(q.life)}">${q.life}</span>${marksHTML(q)}<span class="nm">${esc(named(q.name))}</span>${hitHTML(shown, i, next)}</button>`; }).join('')}</div>
    <div class="mid">${sp ? `<div class="hex" style="--g:${GEM[sp.el]}"><div class="pic" style="background-image:url(${A.cardImage(v.chain.findLast(c => !c.bell).card)})"></div><img class="rim" src="art/hex.webp" alt="" decoding="sync"><div class="core ${shown.heal ? 'heal' : ''} ${next ? 'maybe' : ''}"><span class="num">${shown.amt}</span><span class="what">${shown.heal ? T('healing') : T('harm')}${!shown.heal && E.surge(v) ? ` <b class="surge">+${E.surge(v)}</b>` : ''}${next ? T(', was {0}', sp.amt) : ''}</span><div class="kin"><span class="what" style="color:${hue[2]}">${A.elemIcon(sp.el)}${E.ELEMENTS[sp.el].name}</span><span class="what" style="color:${hue[2]}">${A.formIcon(sp.form)}${E.FORMS[sp.form].name}</span></div></div><div class="brands">${sp.brands.map(b => `<span>${E.BRANDS[b].name}</span>`).join('')}</div></div>`
      : `<div class="hex idle"><img class="rim" src="art/hex.webp" alt="" decoding="sync"><div class="none" style="position:relative;color:var(--soft);max-width:60%">${T('No hex yet.')}<br>${esc(Nm(v.leader))} ${lang === 'lt' ? verb(v.leader, 'pradeda', 'pradedi') : verb(v.leader, 'opens', 'open')}.</div></div>`}${turnsHTML()}</div>
    <div class="chain">${Array.from({ length: E.finalStrand(v) }, (_, k) => { const c = v.chain[k]; if (!c) return `<div class="${k === E.finalStrand(v) - 1 ? 'end' : ''}"></div>`; if (c.bell) return `<div class="on" style="--g:#7d3fd0">${A.arcIcon(E.BELL, '#fff')}</div>`; const d = E.CARDS[c.card]; return `<button class="on" data-do="strand" data-k="${k}" style="--g:${GEM[d.el]};background-image:url(${A.cardImage(c.card)})" aria-label="${esc(named(v.players[c.by].name))}: ${d.name}">${A.elemIcon(d.el, '#fff')}</button>`; }).join('')}</div>
    <div class="say size${sizes.get(wide) ?? 0}" aria-live="polite" ${sel !== null ? 'data-do="zoom"' : plays.length ? 'data-do="plays"' : ''}>${words}</div>
    <div><button class="mine ${v.turn === me && v.phase !== 'over' ? 'turn' : ''} ${aimed(me)} ${self ? 'pick' : ''}" data-seat="${me}">${placeHTML(line, me)}${faceHTML(p, me)}<span class="num life${digits(p.life)}">${p.life}</span><span class="r">${humans().length > 1 && !net ? `<b>${esc(named(p.name))}</b>` : ''}${omenHTML(p)}<span class="tags">${tagsHTML(p, me)}</span></span>${hitHTML(shown, me, next)}</button>${canAct() && p.secret >= 0 && !p.told ? `<button class="gem ${E.secretBlocked(s) ? 'dim' : ''}" data-do="hidden" aria-label="${E.SECRETS[p.secret].name}"><img src="art/${E.SECRETS[p.secret].pic}.webp" alt=""></button>` : ''}${canAct() && E.legalActions(s).some(a => a.type === 'power') ? `<button class="power" data-do="power">${E.POWERS[p.race].name}</button>` : ''}
    <div class="hand${p.hand.length > 5 ? ' many' : ''}${down ? ' down' : ''}${moved ? ' moved' : ''}">${p.hand.map(id => cardHTML(id, down || usable(id))).join('')}</div></div>
    <div class="acts">${actions()}</div><svg id="beams"></svg></div>`);
  for (const i of v.ring) roll($(`[data-seat="${i}"] .life`), i, v.players[i].life);
  if (!sp) rolled.delete('hex'); else if (next) rolled.set('hex', sp.amt); else roll($('.hex .core .num'), 'hex', sp.amt, 480);
  if (key && key !== lastKey && !fast && !still()) $('.hex')?.animate({ scale: [1, 1.13, 1] }, { duration: 400, easing: 'ease-in-out' });
  lastKey = key;
  if (turned && canAct()) yourTurn();
  Sound.scene(v.phase === 'over' ? 'quiet' : s.boss ? 'boss' + s.boss.k : Sound.TABLE[(lesson < 0 ? store.get('tune', 0) + ((v.round - 1) / 5 | 0) : 0) % 3]);   // another piece each game, and every fifth round
  Sound.danger(peril());
  // The panel never changes its height. The words take the largest size that fits into it, and that size is remembered.
  if (!sizes.has(wide)) { const el = $('.say'), box = el.firstElementChild; let k = 0; while (k < 5 && box && box.scrollHeight > box.clientHeight) el.className = 'say size' + ++k; if (sizes.size > 400) sizes.clear(); sizes.set(wide, k); }
  beams();   // drawn to where the seats will end up
  glide(was);
}
// ---------- what the hex throws: a thorned spear for harm, a leafy staff for healing, and a chain back to whoever cast it.
// All of it is forged in tools/art/forge.mjs; the rod and the chain are laid out of whole pieces, stretched a little to fit.
const WROUGHT = ['spear-head', 'spear-rod', 'lily-head', 'lily-rod', 'link', 'turn'].map(n => Object.assign(new Image(), { src: `art/${n}.webp` }));
const aim = (x, y, X, Y) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.atan2(Y - y, X - x) * 180 / Math.PI).toFixed(1)})`;
const pieces = (name, from, to, w, h) => { const n = Math.max(1, Math.round((to - from) / w)), g = (to - from) / n; return to - from < 3 ? '' : Array.from({ length: n }, (_, k) => `<image href="art/${name}.webp" x="${(from + k * g - .2).toFixed(1)}" y="${-h / 2}" width="${(g + .4).toFixed(1)}" height="${h}" preserveAspectRatio="none"/>`).join(''); };
function spear(x, y, X, Y, heal) {
  const name = heal ? 'lily' : 'spear', L = Math.hypot(X - x, Y - y), q = Math.max(.54, Math.min(.68, L / 46)), neck = L - 42 * q;
  return `<g class="arrow ${heal ? 'boon' : 'bane'}" transform="${aim(x, y, X, Y)}"><path class="halo" d="M0 0H${(L - 12).toFixed(1)}"/><path class="halo" d="M0 0H${(L - 12).toFixed(1)}"/>${pieces(name + '-rod', 0, neck, 36 * q, 30 * q)}<path class="run" d="M2 0H${Math.max(3, neck).toFixed(1)}"/><image class="head" href="art/${name}-head.webp" x="${(L - 74 * q).toFixed(1)}" y="${-25 * q}" width="${78 * q}" height="${50 * q}"/></g>`;
}
const chain = (x, y, X, Y) => `<g class="links" transform="${aim(x, y, X, Y)}">${pieces('link', 0, Math.hypot(X - x, Y - y), 20, 13)}</g>`;
function beams() {
  const el = $('#beams'), sp = v && (foresee() || v.spell), hx = $('.hex');
  if (!el) return; if (!sp || !hx) { if (el.firstChild) el.replaceChildren(); return; }
  const o = el.getBoundingClientRect(), h = restBox(hx), x = h.x + h.width / 2 - o.x, y = h.y + h.height / 2 - o.y;
  // An arrow to everyone the hex is aimed at, and a dotted line from whoever cast it last.
  const box = seatBox, strand = $('.chain'), low = strand && restBox(strand).bottom - o.y + 5, rx = h.width * .42, ry = h.height * .42;
  const line = (i, out) => {
    const b = box(i); if (!b) return '';
    const mine = i === me, tx = mine ? x + (out ? 26 : 0) : Math.min(Math.max(b.x + b.width / 2 - o.x + (out ? -b.width * .28 : 0), 14), o.width - 14), ty = mine ? b.y - o.y - 3 : b.bottom - o.y + (out ? $(`[data-seat="${i}"] .place`) ? 23 : 4 : 15);
    // It leaves from the edge of the hex, or from further in when the seat is right beside it.
    const far = Math.hypot(tx - x, ty - y) || 1, k = Math.max(0, Math.min(1 / (Math.hypot((tx - x) / rx, (ty - y) / ry) || 1), 1 - (h.height < 130 ? 27 : 44) / far)), sx = x + (tx - x) * k, sy = mine && low ? Math.min(low, ty - 22) : y + (ty - y) * k;
    return out ? chain(tx, ty, sx, sy) : spear(sx, sy, tx, ty, sp.heal);
  };
  const art = (sp.targets.includes(sp.last) ? '' : line(sp.last, true)) + sp.targets.map(i => line(i)).join('');
  if (el.drawn !== art || !el.firstChild) { el.drawn = art; el.innerHTML = art; }
}
addEventListener('resize', beams);

// ---------- sheets
let sheetQueue = Promise.resolve();
function openSheet(html, actions = [[T('Close'), 'go']]) {
  // One sheet at a time: a second one waits its turn, so no answer is ever lost.
  const born = epoch, shown = sheetQueue.then(() => born !== epoch ? -1 : showSheet(html, actions));
  sheetQueue = shown;
  return shown;
}
function showSheet(html, actions) {
  sheet.dataset.out = actions[0] && [T('Close'), T('Back to the game')].includes(actions[0][0]) ? 1 : '';   // may be closed by a tap outside
  sheet.innerHTML = `<div class="box" role="dialog">${sheet.dataset.out ? `<button class="shut" data-sheet="0" aria-label="${T('Close')}">${ICON.cross}</button>` : ''}<div class="in">${html}</div><div class="doors">${actions.map((a, i) => `<button class="btn ${a[1] || ''}" data-sheet="${i}">${a[0]}</button>`).join('')}</div></div>`;   // only the text scrolls: the way out is always in sight
  const title = sheet.querySelector('.in>:is(h2,.who):first-child'); if (title && sheet.dataset.out) title.parentNode.before(title);   // the title stays beside the cross
  sheet.hidden = false; document.body.classList.add('still');   // nothing moves behind an open window
  return new Promise(r => { sheetDone = i => { sheet.hidden = true; document.body.classList.remove('still'); sheetDone = null; r(i); closed.splice(0).forEach(f => f()); }; });
}
sheet.addEventListener('click', e => {
  if (e.target === sheet && sheet.dataset.out) { sheetDone?.(0); return; }
  const tune = e.target.closest('[data-tune]'); if (tune) { playTune?.(+tune.dataset.tune); return; }
  if (e.target.closest('[data-do=tunes]')) { sfx('tap'); tunes(); return; }
  const set = e.target.closest('[data-set]'); if (set) { change1(set.dataset.set, set.dataset.v); return; }
  const go = e.target.closest('[data-turn]'); if (go) { turnPage(+go.dataset.turn); return; }
  const q = e.target.closest('[data-play]'); if (q) { const x = plays[q.dataset.play]; sheetDone?.(-1); if (x) cardSheet(x.card, x.line).then(showPlays); return; }
  const k = e.target.closest('[data-peek]'); if (k) { const who = peeked; sfx('pick'); sheetDone?.(-1); cardSheet(+k.dataset.peek).then(i => { if (i === 0 && screen === 'table' && v?.players[who]?.alive) seatInfo(who); }); return; }
  const b = e.target.closest('[data-sheet]'); if (b) { sfx('tap'); sheetDone?.(+b.dataset.sheet); } });

let peeked = 0;   // whose open hand is being looked at
function seatInfo(i) {
  const p = v.players[i], r = E.RACES[p.race], o = p.omen, notes = [];
  if (o) notes.push(A.elemIcon(o.el) + (o.kind === 'warded' ? T('<b>Warded against {0}:</b> a hex of that element does nothing to them, harm or healing.', E.ELEMENTS[o.el].name) : T('<b>Exposed to {0}:</b> a hex of that element does {1} more, harm or healing.', E.ELEMENTS[o.el].name, E.RULES.exposed)));
  if (p.seal >= 0) notes.push(A.sign('seal') + (i === me ? T('<b>Your seal, {0}:</b> {1}', E.CARDS[p.seal].name, E.ARCANA[E.sealOf(p)].text) : T('<b>A face-down seal</b> waits for the hex to land.')));
  const line = queue(); if (line.length > 2 && v.phase !== 'over') notes.push(T('<b>Turn order:</b> {0}.', line.map(k => k === i ? `<b>${esc(nm(k))}</b>` : esc(nm(k))).join(', ')));
  if (p.alive && v.spell) {
    if (v.spell.last === i) notes.push(T('<b>Cast:</b> made the last change to the hex. It lands when everyone else passes.'));
    else if (p.passed) notes.push(p.passed === 1 ? T('<b>Passed:</b> out until the next round.') : p.passed === 3 ? p.guarded ? T('<b>Guards:</b> shielded, and may answer again once the hex changes.') : T('<b>Passed:</b> may answer again once the hex changes.') : T('<b>Stuck:</b> misses this turn, but may answer again once the hex changes.'));
  }
  if (p.guard) notes.push(A.sign('guard') + T('<b>Guard {0}:</b> takes that much off any harm this round.', p.guard));
  if (p.guarded && (p.shield ?? -1) >= 0) for (const el of E.shieldsOf(p.shield)) notes.push(`${A.elemIcon(el)}<b>${E.SHIELDS[el].name}:</b> ${E.SHIELDS[el].text}`);
  if (p.bloom) notes.push(A.sign('heal') + T('<b>Slow Bloom:</b> heals {0} at the start of the next {1} rounds, until a hex harms them.', E.RULES.bloom, p.bloom));
  if (p.blight) notes.push(T('<b>Blight:</b> cannot heal.'));
  if (p.burn) notes.push(T('<b>Burn:</b> loses {0} life when the next round starts.', p.burn));
  if (p.chill || p.chillNext) notes.push(T('<b>Chill:</b> {0}', E.BRANDS[1].text));
  if (p.rooted || p.rootNext) notes.push(T('<b>Root:</b> {0}', E.BRANDS[2].text));
  const open = E.faceUp(v, i), why = v.event === E.OPEN ? E.EVENTS[E.OPEN].name : p.dazzled ? E.BRANDS[4].name : s?.eye >= 0 ? E.SECRETS[E.EYE].name : '';
  if (open && i === me) notes.push(T('<b>Your hand is open:</b> your rivals can see it this round.'));
  if (p.dazzleNext) notes.push(`<b>${E.BRANDS[4].name}:</b> ${E.BRANDS[4].text}`);
  const hand = open && i !== me ? `<h3 class="shownh">${T('Hand face up')}<small>${why}</small></h3>${p.hand.length ? `<div class="shelf shownhand">${p.hand.map(id => `<button data-peek="${id}" aria-label="${E.CARDS[id].name}">${smallCard(id)}</button>`).join('')}</div>` : `<p class="soft">${T('No cards left in hand.')}</p>`}` : '';
  peeked = i;
  openSheet(`<div class="who">${face(p)}<div><h2>${esc(named(p.name))}</h2>${T('{0}, {1} life, started with {2}, {3} cards', r.name, p.life, p.max, p.hand.length)}</div></div>${hand}<p><b>${T('Boon.')}</b> ${r.boon}</p><p><b>${T('Flaw.')}</b> ${r.flaw}</p><p><b>${T('Power, {0}.', E.POWERS[p.race].name)}</b> ${E.POWERS[p.race].text} ${p.spent ? T('Already used.') : E.awake(p) ? T('Awake now.') : T('Wakes at {0} life.', E.wakesAt(p))}</p>${s?.boss && i === s.boss.seat ? `<p><b>${T('Boss rule.')}</b> ${E.BOSSES[s.boss.k].text}</p>` : ''}${s?.boss && i === s.boss.seat && s.boss.night > 1 ? `<p><b>${E.NIGHTS[s.boss.night - 1].name}.</b> ${E.NIGHTS.slice(1, s.boss.night).map(n => n.text).join(' ')}</p>` : ''}${[p.charm, p.charm2].filter(c => c >= 0).map(c => `<p><b>${E.CHARMS[c].name}.</b> ${E.CHARMS[c].text}</p>`).join('')}${p.vows?.some(Boolean) ? `<p><b>${T('Vows')}.</b> ${p.vows.map((r, k) => r ? `${E.VOWS[k].name}${E.VOWS[k].cost.length > 1 ? ' ' + r : ''}` : '').filter(Boolean).join(', ')}</p>` : ''}<ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>`);
}

function describe(e) {   // one line for each event, used by the log and the result sheet
  if (lang === 'lt') return describeLT(e, { nm: i => esc(nm(i)), Nm: i => esc(Nm(i)), is: verb, cardName });
  const P = () => esc(Nm(e.p));
  switch (e.t) {
    case 'cast': return `${P()} ${verb(e.p, 'casts', 'cast')} <b>${E.CARDS[e.card].name}</b> and ${change(e).replace(/^(\w+)s /, (m, w) => isYou(e.p) ? (w === 'quenche' ? 'quench' : w) + ' ' : m)}${e.target !== undefined ? `, trading places with ${esc(nm(e.target))}` : ''}.`;
    case 'spark': { const k = E.SPARKS[e.el], V = esc(nm(e.victim));
      return `<b>${k.name}:</b> ${[`the hex flares ${E.RULES.flare} higher`, `${nm(e.p)} ${verb(e.p, 'heals', 'heal')} ${e.n}`, `${nm(e.p)} ${verb(e.p, 'gains', 'gain')} ${E.RULES.bulwark} guard`, `${V} ${verb(e.victim, 'loses', 'lose')} a card`, 'older brands are gone', `${e.n} life taken from ${V}`][e.el]}.`; }
    case 'power': return `<b>${P()} ${verb(e.p, 'awakens', 'awaken')}: ${E.POWERS[e.race].name}!</b> ${E.POWERS[e.race].text}${e.n ? ` ${P()} ${verb(e.p, 'heals', 'heal')} ${e.n}.` : ''}`;
    case 'pass': if (e.guard !== undefined) return `${P()} ${verb(e.p, 'guards', 'guard')} with ${cardName(e.guard)}: ${e.stops} blocked${e.healed ? `, ${e.healed} healed` : ''}${e.took ? `, ${e.took} life taken` : ''}.`;
      return `${P()} ${verb(e.p, 'passes', 'pass')}.`;
    case 'swap': return `${P()} ${verb(e.p, 'pays', 'pay')} ${e.n} life, ${verb(e.p, 'throws', 'throw')} away ${cardName(e.card)} and ${verb(e.p, 'draws', 'draw')} a new card.`;
    case 'rooted': return `${P()} ${verb(e.p, 'is', 'are')} rooted and can't reply.`;
    case 'arcana': { const k = E.ARCANA[e.id];
      if (k.kind === 'seal') return `${P()} ${verb(e.p, 'sets', 'set')} a seal face down.`;
      return `${P()} ${verb(e.p, 'plays', 'play')} <b>${k.name}</b>${e.target !== undefined ? ' on ' + esc(nm(e.target)) : ''}${e.n ? ` and ${verb(e.p, 'heals', 'heal')} ${e.n}` : ''}${e.id === E.ECHO ? `, taking back ${cardName(e.took)}` : ''}.${e.id === E.PLAGUE ? ' Every rival has a new hand.' : e.id === E.DOLL ? ` ${esc(Nm(e.target))} ${verb(e.target, 'has', 'have')} a new hand.` : ''}`; }
    case 'toll': return `The Death Toll takes ${e.n} life from ${esc(nm(e.p))}.`;
    case 'broken': return `The seal of ${esc(nm(e.p))} breaks. It was ${E.ARCANA[e.id].name}.`;
    case 'seal': return `<b>${E.ARCANA[e.id].name}</b> (${esc(nm(e.p))}): ${{ [E.PHOENIX]: `back up with ${E.RULES.phoenix} life`, [E.MIRROR]: e.victim === e.p ? 'half the harm is shrugged off' : `half the harm strikes ${esc(nm(e.victim))}`, [E.THIEF]: `steals the healing meant for ${esc(nm(e.victim))}`, [E.CUP]: `the healing for ${esc(nm(e.victim))} turns to poison`, [E.THORNS]: `blocks ${E.RULES.thorns}, and ${esc(nm(e.victim))} ${verb(e.victim, 'loses', 'lose')} ${E.RULES.thorns}`, [E.BREATH]: `${esc(nm(e.victim))} ${verb(e.victim, 'loses', 'lose')} ${E.RULES.lastBreath} life` }[e.id]}.`;
    case 'fizzle': return `The hex fizzles out. ${P()} ${verb(e.p, 'heals', 'heal')} ${e.n}.`;
    case 'brand': return `${P()}: ${E.BRANDS[e.el].name}.`;
    case 'gain': return `${P()} ${verb(e.p, 'drains', 'drain')} ${e.n} life back.`;
    case 'burn': return `${P()} ${verb(e.p, 'burns', 'burn')} for ${e.n}.`;
    case 'rest': return `${P()} ${verb(e.p, 'heals', 'heal')} ${e.n}.`;
    case 'steal': return `The crows carry off a card from ${esc(nm(e.from))}: ${cardName(e.card)}.`;
    case 'trim': return 'Only two are left. The cards that need a bigger table leave the game.';
    case 'secret': return `${P()} ${verb(e.p, 'reveals', 'reveal')} <b>${E.SECRETS[e.id].name}</b>${e.n ? ` and ${verb(e.p, 'heals', 'heal')} ${e.n}` : ''}. ${E.SECRETS[e.id].text}`;
    case 'stand': return `<b>Last Stand: ${esc(nm(e.p))} ${verb(e.p, 'stays', 'stay')} up with ${e.n} life!</b>`;
    case 'rise': return `<b>${P()} rises again with ${e.n} life!</b>`;
    case 'event': return `<b>${E.EVENTS[e.id].name}.</b> ${E.EVENTS[e.id].text}${e.n ? ` ${esc(Nm(e.from))} ${verb(e.from, 'gives', 'give')} ${e.n} life to ${esc(nm(e.to))}.` : ''}`;
    case 'dark': return e.fresh ? `<b>Darkness ${e.step} falls.</b> Everyone loses ${e.n} life.` : `The darkness takes ${e.n} life from everyone.`;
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

// ---------- what has been played this round, so every card can be looked at again
let plays = [];   // { by, card, line }; card is missing when it is nobody's business
const cardSheet = (id, line, more = []) => openSheet(`${bigCard(id, E.isSpell(id) ? E.CARDS[id].power : 0)}${line ? `<p class="told">${line}</p>` : ''}`, [[T('Close'), 'go'], ...more]);
function showPlays() {
  openSheet(`<h2>${T('This round')}</h2><ul class="plays">${plays.map((x, k) => `<li ${x.card === undefined ? '' : `data-play="${k}"`}>${face(v.players[x.by])}<span>${x.line}</span>${x.card === undefined ? '' : `<img src="${A.cardImage(x.card, true)}" alt="">`}</li>`).join('')}</ul>`);
}

// ---------- who did what, for the end of the game
// Achievements: only when exactly one person plays, so it is clear who earned them.
let run = {}, earned = [];
const book = () => store.get('feats', { done: {}, got: {} });
function award(before, a, ev) {
  if (lesson >= 0 || net || s.house || humans().length !== 1 || !s.players[me].human) return [];
  const x = soul(), lost = s.boss ? x.lost[s.boss.k] || 0 : 0;
  const found = F.discover(run, before, a, ev, s, me, { lost }).filter(k => !x.found.includes(k));
  if (found.length) { keepSoul({ found: [...x.found, ...found], secret: x.secret < 0 ? found[0] : x.secret }); (run.found ||= []).push(...found); }
  const b = book(), got = F.watch(run, before, a, ev, s, me, { wins: record().wins + 1, level: level(), lost, fights: x.won + 1 });
  if (!got.length) return [];
  const fresh = F.record(b, got); store.set('feats', b); earned.push(...fresh.map(f => f.id));
  return s.phase === 'over' ? [] : fresh;   // the last ones are on the sheet with the result
}
let medals = Promise.resolve();
const coin = (pic, cls = '') => `<span class="medal ${cls}" style="--pic:url(art/${pic}.webp)"></span>`;   // a picture in a ring of thorns
const secretPic = k => coin(E.SECRETS[k].pic, 'dark');
const medalPic = f => coin(f.pic);
function medal(f, title = T('Achievement'), art = medalPic(f)) {
  medals = medals.then(async () => {
    const d = document.createElement('div'); d.className = 'won'; d.setAttribute('role', 'status'); d.innerHTML = `${art}<span><small>${title}</small><b>${f.name}</b></span>`;
    document.body.append(d); Sound.play('event', { vol: .6 }); buzz(30); await new Promise(r => setTimeout(r, 3000)); d.remove();
  });
}
// What lasts between campaign fights: souls gathered, vows sworn, hidden cards found, and how every boss has treated you.
const soul = () => ({ gathered: 0, vows: E.VOWS.map(() => 0), lost: {}, best: {}, won: 0, found: [], secret: -1, ...store.get('soul', {}) });
const keepSoul = x => store.set('soul', { ...soul(), ...x });
const MEDAL = 5;   // souls for a campaign achievement. Nothing outside the campaign pays any.
const allSouls = () => soul().gathered + MEDAL * F.FEATS.filter(f => f.g === 0 && book().done[f.id]).length;
const spentSouls = () => soul().vows.reduce((n, r, k) => n + E.VOWS[k].cost.slice(0, r).reduce((a, b) => a + b, 0), 0);
const purse = () => allSouls() - spentSouls();
const beaten = (n, q = quest()) => n === 1 ? Math.min(7, q.beat) : q.nights?.[n] || 0;   // bosses beaten on night n
const nightsOpen = q => { let n = 1; while (n < E.NIGHTS.length && beaten(n, q) >= 7) n++; return n; };
// Totals that no single move can show.
function tallySoul() {
  const b = book(), x = soul(), fresh = F.record(b, [['souls', allSouls()], ['hidden', x.found.length], ['sworn', x.vows.filter((r, k) => r === E.VOWS[k].cost.length).length]]);
  store.set('feats', b); return fresh;
}
// A fight is over: count it, pay for it, and remember how close it was.
function settleFight() {
  const { k, hero, night = 1 } = s.boss, q = quest(), x = soul(), won = s.winner === hero, share = E.wornDown(s), had = beaten(night, q), first = won && had <= k, key = night + '-' + k;
  const n = won ? E.souls(k, night, first) : 0, was = x.best[key] || 0;
  if (won) store.set('quest', { ...q, ...(night === 1 ? { beat: Math.max(q.beat, k + 1) } : { nights: { ...q.nights, [night]: Math.max(had, k + 1) } }), fresh: first && night === 1, opened: first && k === E.LAST && night < E.NIGHTS.length ? night + 1 : 0 });
  keepSoul({ gathered: x.gathered + n, won: x.won + won, lost: won ? x.lost : { ...x.lost, [k]: (x.lost[k] || 0) + 1 }, best: won ? x.best : { ...x.best, [key]: Math.max(was, share) } });
  earned.push(...tallySoul().map(f => f.id));
  run.pay = { n, share: won ? 1 : share, closer: !won && was > 0 && share > was + .005 };
}
// What was already won before there were achievements.
function catchUp() {
  const b = book(), q = store.get('quest', {}).beat || 0, w = record().wins;
  F.record(b, [...(q > 0 ? ['widow'] : []), ...(q > 3 ? ['crow'] : []), ...(q > 6 ? ['end'] : []), ...(w ? ['first', ['ten', w], ['fifty', w]] : [])]); store.set('feats', b);
  // Bosses and games won before there were souls are paid for too.
  if (!store.get('soul', null)) { const n = Math.min(q, 7); keepSoul({ gathered: Array.from({ length: n }, (_, k) => E.souls(k, 1, true)).reduce((a, x) => a + x, 0), apart: true, won: n, found: n > E.CROWS ? [E.EYE] : [], secret: n > E.CROWS ? E.EYE : -1 }); }
  // Other achievements used to pay as well. What they paid stays yours.
  if (!soul().apart) keepSoul({ apart: true, gathered: soul().gathered + MEDAL * F.FEATS.filter(f => f.g !== 0 && b.done[f.id]).length });
  tallySoul();
}
const medalsWon = () => Object.keys(book().done).length;
// ---------- finished games, kept on this phone: who won, and every move that led there
const KEEP = 80, ROLL = 1500;   // so many games with every move, and older ones with their result
// One move: who made it, what it did to the hex, what happened, and everybody's life afterwards.
function note(before, a, ev) {
  if (lesson >= 0) return;
  const end = ev.find(e => e.t === 'land' || e.t === 'fizzle'), h = end ? end.spell || null : s.spell;
  trace.push({ r: before.round, p: before.turn, a: a.guard !== undefined ? 'guard' : a.type, c: a.card ?? a.guard, x: ev.filter(e => e.t !== 'round').map(describe).filter(Boolean),
    h: h ? [h.amt, h.el, h.form, h.heal ? 1 : 0, h.targets] : 0, l: s.players.map(p => p.life), d: before.players.map(p => [...p.hand]), e: end ? 1 : 0 });
}
function chronicle() {
  if (lesson >= 0 || !trace.length || trace.kept) return;
  const people = humans().length, mine = !net && !s.boss && people !== 1 ? null : s.winner === (s.boss ? s.boss.hero : me);
  const game = { t: Date.now(), m: s.boss ? 'boss' : net ? 'online' : people > 1 ? 'hot' : 'table', k: s.boss?.k, short: !!s.short, c: s.house ? 1 : undefined, me, w: s.winner, won: mine, r: s.round, n: tally && { harm: tally.harm, heal: tally.heal },
    p: s.players.map(p => ({ n: p.name, race: p.race, art: p.art, l: p.life, s: p.max })), x: trace };
  trace.kept = true;
  const all = [game, ...store.get('games', [])];
  for (const most of [KEEP, 40, 20, 8, 1]) { store.set('games', all.slice(0, ROLL).map((g, i) => i < most || !g.x ? g : { ...g, x: undefined })); if (store.get('games', [])[0]?.t === game.t) break; }   // a full phone keeps fewer moves, but never forgets a result
}
let gameKind = 'all', gameEnd = '';
const MODES = () => ({ table: T('Random match'), boss: T('Campaign'), online: T('With friends'), hot: T('On one phone') });
const dayOf = t => new Date(t).toLocaleDateString(lang === 'lt' ? 'lt-LT' : 'en-GB', { day: 'numeric', month: 'short' }) + ', ' + new Date(t).toLocaleTimeString(lang === 'lt' ? 'lt-LT' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
const callIt = (g, i) => i === g.me && g.m !== 'hot' ? T('You') : named(g.p[i].n), verdict = g => g.won === null ? T('{0} won', esc(callIt(g, g.w))) : g.won ? T('Victory') : T('Defeat');
function games() {
  epoch++; s = null;
  const all = store.get('games', []), list = all.map((g, i) => [g, i]).filter(([g]) => gameKind === 'all' || g.m === gameKind), seen = list.filter(([g]) => !gameEnd || g.won === (gameEnd === 'won')), told = list.filter(([g]) => g.won !== null), wins = told.filter(([g]) => g.won).length;
  let streak = 0; for (const [g] of told) { if (g.won !== told[0][0].won) break; streak++; }
  const box = (n, text, cls = '', end = '') => end ? `<button class="${cls}" data-do="ended" data-v="${end}" aria-pressed="${gameEnd === end}"><b class="num">${n}</b><small>${text}</small></button>` : `<div class="${cls}"><b class="num">${n}</b><small>${text}</small></div>`;
  page('history', `${head(T('History'))}${!all.length ? `<div class="empty"><p>${T('Play a game to the end and it is kept here, turn by turn. Every result stays on this phone, and the last {0} games with all their moves.', KEEP)}</p><button class="btn go" data-do="setup">${T('New game')}</button></div>` : `
    <div class="strip kinds">${[['all', T('All')], ...Object.entries(MODES()).filter(([k]) => all.some(g => g.m === k))].map(([k, name]) => `<button class="chip" aria-pressed="${gameKind === k}" data-do="which1" data-v="${k}">${name}</button>`).join('')}</div>
    <div class="sums">${box(wins, T('Won'), 'good', 'won')}${box(told.length - wins, T('Lost'), 'bad', 'lost')}${box(told.length ? Math.round(wins / told.length * 100) + '%' : '–', T('Win rate'))}${box(streak, told[0]?.[0].won === false ? T('Losses in a row') : T('Wins in a row'))}</div>
    ${told.length ? `<i class="winbar"><i style="width:${wins / told.length * 100}%"></i></i>` : ''}
    <div class="strip kinds ends">${[['', T('All games'), list.length], ['won', T('Won'), wins], ['lost', T('Lost'), told.length - wins]].map(([k, name, n]) => `<button class="chip ${k}1" aria-pressed="${gameEnd === k}" data-do="ended" data-v="${k}" data-set="1">${name} ${n}</button>`).join('')}</div>
    ${seen.length ? '' : `<p class="soft">${gameEnd === 'won' ? T('No won games here yet.') : T('No lost games here yet.')}</p>`}<div class="past">${seen.map(([g, i]) => `<button class="${g.won === null ? '' : g.won ? 'good1' : 'bad1'}" data-do="past" data-i="${i}">${face(g.p[g.won === null ? g.w : g.me])}<span><b>${verdict(g)}</b><small>${MODES()[g.m]}. ${g.r === 1 ? T('1 round') : T('{0} rounds', g.r)}</small><small>${dayOf(g.t)}</small></span><span class="foes">${g.p.map((p, j) => j === (g.won === null ? g.w : g.me) ? '' : face(p)).join('')}</span></button>`).join('')}</div>`}`, 'history');
}
const LINES = ['#ff6a3c', '#4aa3ff', '#86c440', '#6fe0dc', '#ffcf4a', '#b57bff'];
let replay = { i: 0, k: 0, tab: 'replay', who: -1 };   // the game being looked at, the move on show, and whose hand
const hexLine = (g, h) => `<span class="after ${h[3] ? 'good' : 'bad'}"><b class="num">${h[0]}</b>${A.elemIcon(h[1])}${A.formIcon(h[2])}<i>→</i>${h[4].map(j => face(g.p[j])).join('')}</span>`;
const lineHue = (g, j) => LINES[g.p[j].race], twinOf = (g, j) => g.p.findIndex(p => p.race === g.p[j].race) !== j;
// Everybody's life, move by move. Tap it to go there.
function lifeChart(g) {
  const all = [g.p.map(p => p.s), ...g.x.map(x => x.l)], top = Math.max(...all.flat(), 1), X = k => 8 + k / (all.length - 1) * 304, Y = n => 112 - n / top * 100;
  const marks = g.x.flatMap((x, k) => k && g.x[k - 1].r !== x.r ? [k] : []);
  return `<svg class="lives" viewBox="0 0 320 120" preserveAspectRatio="none" role="img" aria-label="${T('Everyone’s life, move by move')}"><path class="base" d="M8 112H312M8 62H312M8 12H312${marks.map(k => `M${X(k).toFixed(1)} 12V112`).join('')}"/>${g.p.map((p, j) => `<path d="M${all.map((l, k) => X(k).toFixed(1) + ' ' + Y(l[j]).toFixed(1)).join('L')}" stroke="${lineHue(g, j)}" ${twinOf(g, j) ? 'stroke-dasharray="5 4"' : ''} ${j === g.me ? 'style="stroke-width:3.5"' : ''}/>`).join('')}<path class="now" d=""/></svg>`;
}
function stepHTML(g) {
  const k = replay.k, x = g.x[k], was = k ? g.x[k - 1].l : g.p.map(p => p.s), who = replay.who < 0 ? x.p : replay.who, aimed = x.h ? x.h[4] : [], hand = x.d?.[who] || [];
  return `<div class="party live">${g.p.map((p, j) => { const d = x.l[j] - was[j]; return `<button class="${j === x.p ? 'lead' : ''} ${aimed.includes(j) ? x.h[3] ? 'aided' : 'aimed' : ''} ${x.l[j] > 0 ? '' : 'dead'}" data-do="handof" data-w="${j}" aria-pressed="${j === who}">${face(p)}<b style="color:${lineHue(g, j)}">${esc(callIt(g, j))}</b><span class="num">${x.l[j]}</span>${d ? `<em class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : ''}</button>`; }).join('')}</div>
    <div class="scene1 ${x.e ? 'end' : ''}">${x.c !== undefined ? `<button data-do="bare" data-c="${x.c}" aria-label="${E.CARDS[x.c].name}">${smallCard(x.c)}</button>` : face(g.p[x.p])}<div>${x.x.map(l => `<p>${l}</p>`).join('')}${x.h ? hexLine(g, x.h) : ''}</div></div>
    <h4>${who === g.me && g.m !== 'hot' ? T('Your hand before this move') : T('Hand before this move: {0}', esc(callIt(g, who)))}</h4><div class="hand1">${hand.map(c => `<button class="${c === x.c && who === x.p ? 'used' : ''}" data-do="bare" data-c="${c}" aria-label="${E.CARDS[c].name}">${smallCard(c)}</button>`).join('') || `<p class="soft">${T('Empty')}</p>`}</div>`;
}
function stepTo(k) {
  const g = replay.g; if (!g || !$('#replay')) return; replay.k = Math.max(0, Math.min(g.x.length - 1, k));
  $('#replay').innerHTML = stepHTML(g); $('#scrub').value = replay.k; $('#where').innerHTML = `${T('Round {0}', g.x[replay.k].r)}<small>${T('Move {0} of {1}', replay.k + 1, g.x.length)}</small>`;
  const at = (8 + (replay.k + 1) / g.x.length * 304).toFixed(1); $('.lives .now').setAttribute('d', `M${at} 4V118`);
  for (const b of document.querySelectorAll('.player [data-by]')) b.disabled = +b.dataset.by < 0 ? !replay.k : replay.k === g.x.length - 1;
}
const partyHTML = g => `${g.n ? `<div class="party">${g.p.map((p, j) => `<div class="${j === g.w ? 'lead' : ''}">${face(p)}<b style="color:${lineHue(g, j)}">${esc(callIt(g, j))}</b><small class="bad">${T('Harm')} ${g.n.harm[j]}</small><small class="good">${T('Healing')} ${g.n.heal[j]}</small></div>`).join('')}</div>` : ''}`;
function showGame(i, tab = 'replay', k = 0) {
  const g = store.get('games', [])[i]; if (!g) { games(); return; }
  if (!g.x) {   // an old one: the result without the moves
    page('pastgame', `${head(verdict(g), '', 'history')}<p class="soft">${MODES()[g.m]}${g.short ? ', ' + T('Short game') : g.c ? ', ' + T('Custom game') : ''}. ${g.r === 1 ? T('1 round') : T('{0} rounds', g.r)}. ${dayOf(g.t)}</p>${partyHTML(g)}<p class="soft">${T('The moves are kept for the last {0} games.', KEEP)}</p>`, 'pastgame'); return;
  }
  replay = { i, k, tab, who: -1, g };
  const rounds = [...new Set(g.x.map(x => x.r))]; let was = g.p.map(p => p.s), worst = null;
  if (g.won !== null) g.x.reduce((l, x) => { const d = x.l[g.me] - l[g.me]; if (d < 0 && (!worst || d < worst[1])) worst = [x.r, d]; return x.l; }, was);
  const turn = (x, n) => { const gone = x.l.map((v, j) => [j, v - was[j]]).filter(([, d]) => d); was = x.l;
    return `<div class="step ${x.e ? 'end' : ''}"><button data-do="watch" data-k="${n}" aria-label="${T('Show this move')}">${face(g.p[x.p])}</button><div>${x.x.map(l => `<p>${l}</p>`).join('')}${x.h && x.a !== 'pass' && x.a !== 'guard' ? hexLine(g, x.h) : ''}${gone.length ? `<span class="gone">${gone.map(([j, d]) => `<span>${esc(callIt(g, j))} <b class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</b> = ${x.l[j]}</span>`).join('')}</span>` : ''}</div>${x.c !== undefined ? `<button class="pic1" data-do="bare" data-c="${x.c}" aria-label="${E.CARDS[x.c].name}"><img src="${A.cardImage(x.c)}" alt="" loading="lazy"></button>` : ''}</div>`; };
  const key = (by, icon, name) => `<button class="round ${by < 0 ? '' : 'fwd'} ${Math.abs(by) > 1 ? 'far' : ''}" data-do="stepby" data-by="${by}" aria-label="${name}">${icon}</button>`;
  page('pastgame', `${head(verdict(g), '', 'history')}<p class="soft">${MODES()[g.m]}${g.short ? ', ' + T('Short game') : g.c ? ', ' + T('Custom game') : ''}. ${g.r === 1 ? T('1 round') : T('{0} rounds', g.r)}. ${dayOf(g.t)}</p>
    ${choice(tab, [['replay', T('Replay')], ['log', T('Full log')]], v => `data-do="gametab" data-v="${v}"`)}
    ${tab === 'replay' ? `${lifeChart(g)}<div id="replay"></div>${worst ? `<p class="soft">${T('Your hardest blow came in round {0}: {1} life.', worst[0], -worst[1])}</p>` : ''}
      <div class="dock player"><input id="scrub" type="range" min="0" max="${g.x.length - 1}" value="${k}" aria-label="${T('Move')}"><div>${key(-999, ICON.back, T('To the start'))}${key(-1, ICON.back, T('One move back'))}<b id="where"></b>${key(1, ICON.next, T('One move on'))}${key(999, ICON.next, T('To the end'))}</div></div>`
    : `${partyHTML(g)}<div class="strip kinds">${rounds.map(r => `<button class="chip" data-do="turnto" data-r="${r}">${r}</button>`).join('')}</div>
      ${rounds.map(r => `<section id="r-${r}"><h4>${T('Round {0}', r)}</h4>${g.x.map((x, n) => x.r === r ? turn(x, n) : '').join('')}</section>`).join('')}<button class="round up" data-do="top" aria-label="${T('Back to the top')}">${ICON.back}</button>`}`, 'pastgame');
  if (tab === 'replay') stepTo(k);
}
function feats() {
  epoch++; s = null;
  const b = book(), n = medalsWon();
  page('feats', `${head(T('Achievements'), `<span class="count">${n}/${F.FEATS.length}</span>`)}<i class="meter tall"><i style="width:${n / F.FEATS.length * 100}%"></i></i><p class="soft">${T('They count in games with one person at the table. Campaign achievements also pay {0} souls each.', MEDAL)}</p>
  ${F.GROUPS.map((g, k) => `<h3 class="group">${g}<small>${F.FEATS.filter(f => f.g === k && b.done[f.id]).length}/${F.FEATS.filter(f => f.g === k).length}</small></h3><div class="feats">${F.FEATS.filter(f => f.g === k).map(f => { const won = b.done[f.id], at = F.progress(b, f); return `<div class="feat ${won ? 'done' : ''}">${medalPic(f)}<span><b>${f.name}</b><small>${f.text}</small>${f.goal && !won ? `<i class="meter"><i style="width:${at / f.goal * 100}%"></i></i>` : ''}</span><em>${won ? '✓' : f.goal ? `${at}/${f.goal}` : ''}</em></div>`; }).join('')}</div>`).join('')}`, 'feats-page');
}

let tally = null;   // { harm, heal: one total per player, hit: the hardest single blow { by, p, n } }
function count(ev) {
  tally ||= { harm: s.players.map(() => 0), heal: s.players.map(() => 0), hit: null };
  for (const e of ev) {
    if (e.t === 'land') for (const h of e.hits) {
      if (h.n > 0) tally.heal[h.p] += h.n;
      else if (h.n < 0 && h.p !== e.spell.last) {
        tally.harm[e.spell.last] -= h.n;
        if (!tally.hit || -h.n > tally.hit.n) tally.hit = { by: e.spell.last, p: h.p, n: -h.n };
      }
    } else if (['gain', 'bloom', 'fizzle', 'power', 'arcana', 'secret'].includes(e.t) && e.n > 0) tally.heal[e.p] += e.n;
  }
}
const record = () => store.get('record', { games: 0, wins: 0 });
const recordText = () => T('You have won {0} of {1}', record().wins, record().games);

// ---------- game loop
const clone = x => JSON.parse(JSON.stringify(x));
function save() { if (lesson < 0 && !net) store.set('game', s && s.phase !== 'over' ? { s, me, tally, run, earned, plays, trace, log: log.slice(-80), level: setup.level } : null); }

// A guarding card turns into a shield in front of its owner.
async function shield(i, id) {
  const b = $(`[data-seat="${i}"]`)?.getBoundingClientRect(), a = i === me ? $('.hand')?.getBoundingClientRect() : b;
  if (fast || !a || !b || still()) return;
  const box = document.createElement('div'), y = i === me ? b.y - 130 : b.bottom + 130, x = Math.min(Math.max(b.x + b.width / 2, 95), innerWidth - 95);
  box.className = 'fly ward'; box.innerHTML = `<b class="whose">${T('Guard {0}', s.players[i].guard)}</b>${bigCard(id, E.isSpell(id) ? E.powerOf(s.players[i], E.CARDS[id]) : 0)}${E.isSpell(id) ? `<em>${E.shieldsOf(id).map(el => `<b>${E.SHIELDS[el].name}.</b> ${E.SHIELDS[el].text}`).join(' ')}</em>` : ''}`;
  document.body.append(box);
  const at = (x, y, k, o) => ({ transform: `translate(${x - 85}px,${y - 118}px) scale(${k})`, opacity: o });
  try { await box.animate([at(a.x + a.width / 2, a.y + a.height / 2, .4, .2), { ...at(x, y, 1, 1), offset: .2 }, { ...at(x, y, 1, 1), offset: .8 }, at(b.x + b.width / 2, b.y + b.height / 2, .2, 0)], { duration: pace() ? 2200 : 1400 }).finished; } catch { /* skipped */ }
  box.remove();
  FX.shield(E.CARDS[id].el ?? 1, seatBox(i) || b);
}
// The played card travels from its owner's seat to the hex.
async function fly(from, id, note = '') {
  const a = seatBox(from), b = hexBox();
  if (fast || !a || !b || still()) return;
  const box = document.createElement('div');
  box.className = 'fly'; box.innerHTML = `<b class="whose">${esc(Nm(from))}${note && `<small>${note}</small>`}</b>` + bigCard(id, E.isSpell(id) ? E.powerOf(s.players[from], E.CARDS[id]) : 0);
  document.body.append(box); sfx('fly');
  // It turns over on its way, is held up to be read, and then burns into the hex in the fire of its own element.
  const y = Math.min(Math.max(b.y + b.height / 2, 172), innerHeight - 172), at = (px, py, k, o, r = 0) => ({ transform: `translate(${px - 85}px,${py - 118}px) perspective(700px) rotateY(${r}deg) scale(${k})`, opacity: o }), x = b.x + b.width / 2, el = E.CARDS[id].el ?? 5;
  const ms = pace() ? s.players[from].human ? 850 : 1700 : s.players[from].human ? 380 : 800;
  try {
    await box.animate([at(a.x + a.width / 2, a.y + a.height / 2, .3, .3, -150), { ...at(x, y, 1.26, 1, 12), offset: .26 }, { ...at(x, y, 1.22, 1), offset: .36 }, at(x, y, 1.27, 1)], { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished;
    const burnt = pace() ? 460 : 300; FX.burn(box.querySelector('.big'), el, burnt, { x, y, w: 210, h: 290 }); box.querySelector('.whose').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); await wait(burnt * .8);
  } catch { /* skipped */ }
  box.remove();
}

// A race power: the awakened face fills the table for a moment.
function wakeUp(e) {
  const tb = $('.table'); if (!tb || fast) return;
  const d = document.createElement('div'); d.className = 'wakeup'; d.style.setProperty('--g', GEM[E.RACES[e.race].el]);
  d.innerHTML = `<img src="art/race-${e.race}.webp" alt=""><b class="num">${E.POWERS[e.race].name}</b>`;
  app.append(d); setTimeout(() => d.remove(), pace() ? 1700 : 900);
}

const seatBox = i => {   // only the part that can be seen: the rest is under the rail
  const el = $(`[data-seat="${i}"]`); if (!el) return undefined;
  const b = restBox(el), top = el.closest('.rivals') ? Math.max(b.y, restBox($('.rivals')).y) : b.y; return new DOMRect(b.x, top, b.width, b.bottom - top);
}, hexBox = () => { const el = $('.hex'); return el ? restBox(el) : undefined; };
// The hex goes off. What is seen follows from its element and form, and everything the blow sets off comes after it.
async function strike(land, ev, before) {
  const tb = $('.table'), hex = hexBox(), sp = land.spell, my = epoch; if (!tb || !hex) return;
  const struck = [...new Set([...sp.targets, ...land.hits.map(h => h.p)])].filter(i => before.players[i].alive && seatBox(i));
  const targets = struck.map(i => ({ rect: seatBox(i), n: land.hits.find(h => h.p === i)?.n || 0 }));
  let first = true;
  const hit = k => {
    if (my !== epoch) return;
    const { n } = targets[k], seat = $(`[data-seat="${struck[k]}"]`);
    if (first) { first = false; sfx(sp.heal ? 'heal' : 'hit', { vol: sp.heal ? 1 : Math.min(1, .6 + sp.amt / 50) }); }
    if (n < 0) FX.punch(tb, -n);
    if (struck[k] === me && n < 0) { sfx('hurt', { at: .25 }); buzz([40, 40, 90]); }
    seat?.animate(n < 0 ? [{ transform: 'none', filter: 'brightness(3) saturate(.4)' }, { transform: 'translate(-7px,6px) rotate(-1.6deg)', filter: 'brightness(1.7) sepia(1) hue-rotate(-50deg) saturate(4)', offset: .18 }, { transform: 'translate(6px,-4px) rotate(1.2deg)', offset: .4 }, { transform: 'none', filter: 'none' }] : n ? [{ transform: 'none', filter: 'brightness(1)' }, { transform: 'scale(1.05)', filter: 'brightness(1.8) drop-shadow(0 0 14px #3dffa0)', offset: .3 }, { transform: 'none', filter: 'none' }] : [{ filter: 'brightness(1.9)' }, { filter: 'none' }], { duration: 620, easing: 'ease-out' });
  };
  if (!targets.length) sfx('fizzle');
  const took = FX.land(sp, hex, seatBox(sp.last), targets, { hit });
  await wait(targets.length ? Math.max(650, took - 450) : 300); if (my !== epoch) return;
  let more = 0;
  before.players.forEach((p, i) => { if (p.guarded && (p.shield ?? -1) >= 0 && seatBox(i)) { FX.shatter(E.CARDS[p.shield].el ?? 1, A.cardImage(p.shield), seatBox(i)); more = Math.max(more, 900); } });
  for (const e of ev) {
    const box = e.p !== undefined && seatBox(e.p); if (!box) continue;
    if (e.t === 'seal') { FX.arcana(17 + e.id, E.ARCANA[e.id].group, box, e.victim !== undefined && e.victim !== e.p ? seatBox(e.victim) : null); sfx('seal', { vol: .7 }); more = Math.max(more, 1250); }
    if (e.t === 'fall') { FX.burn($(`[data-seat="${e.p}"] .pw`), 5, 1100); FX.fall(box); sfx('fall', { at: .2 }); more = Math.max(more, 1200); }
    if (e.t === 'rise' || e.t === 'stand') { FX.rise(box); more = Math.max(more, 1200); }
  }
  await wait(more);
}

// The hex spins once in its frame, and fire carries every target one seat on.
function whirl(dir, el, from) {
  const hex = hexBox(); if (!hex || still()) return;
  for (const e of app.querySelectorAll('.hex .rim,.hex .pic')) e.animate([{ transform: 'rotate(0)' }, { transform: `rotate(${dir * 378}deg)`, offset: .8 }, { transform: `rotate(${dir * 360}deg)` }], { duration: 1150, easing: 'cubic-bezier(.5,0,.25,1)' });
  sfx('spin');
  FX.whirl(hex, dir, el, from.map(i => [seatBox(i), seatBox(E.nextSeat(v, i, dir))]).filter(x => x[0] && x[1]));
}

// What a single move looks like. A seal is set face down, so nothing may give away which one it is.
function show(e, a, old) {
  const hex = hexBox(), seat = e.p !== undefined && seatBox(e.p); if (!hex) return;
  if (seat && e.t === 'cast') FX.trace(seat, E.CARDS[a.card].el);
  if (e.t === 'cast') { const c = E.CARDS[a.card]; FX.weave({ el: c.el, el2: c.el2, form: c.form, heal: v.spell?.heal }, hex); if (c.form === E.SHIFT && a.dir) whirl(a.dir, c.el, old.spell?.targets || []); }
  else if (e.t === 'arcana' && e.id === E.WIDDER) whirl(v.dir, 4, E.living(v));
  else if (e.t === 'arcana') E.ARCANA[e.id].kind === 'seal' ? seat && FX.arcana(A.SIGN.seal, 'trick', seat) : FX.arcana(17 + e.id, E.ARCANA[e.id].group, hex, seatBox(e.target ?? e.p));
  else if (e.t === 'secret') FX.arcana(A.SIGN.arcana, 'trick', hex, seat);
  else if (e.t === 'broken') seat && FX.arcana(A.SIGN.seal, 'antiheal', seat);
  else if (e.t === 'power') seat && setTimeout(FX.power, 250, E.RACES[e.race].el, seat);
  else if (e.t === 'swap') seat && FX.pay(seat, e.n);
  else if (e.t === 'haunt') seat && seatBox(e.target) && FX.haunt(seat, seatBox(e.target));
}

async function perform(a, told = false) {
  if (!E.isLegal(s, a)) return;
  if (net) {   // the same move on every phone: first it goes to the others, unless it came from them
    if (!told) { playing = true; const ok = Net.play(at, a); playing = false; if (!ok) { const other = Net.act(at); if (other) perform(other, true); else render(); return; } }
    at++;
  }
  const my = epoch, before = clone(s);
  busy = true; sel = null; born = []; aiming = false;
  const ev = E.apply(s, a);
  sameTurn = ['swap', 'arcana', 'secret', 'power'].includes(a.type);
  count(ev);
  const won = award(before, a, ev);
  const settled = ev.find(e => e.t === 'land' || e.t === 'fizzle');
  // Until the result has been shown, keep showing the round that just ended.
  v = settled ? before : s;
  if (settled) {
    v.landing = true;
    if (a.type === 'pass') v.players[before.turn].passed = s.boss || a.guard !== undefined ? 3 : 1;
    if (a.type === 'cast') {
      for (const q of v.players) if (q.passed > 1) q.passed = 0;
      v.spell = settled.spell || { ...E.weave(before, before.turn, a) };
      if (E.CARDS[a.card].form === E.TRADE) v.ring = s.ring;
      v.chain.push({ card: a.card, by: before.turn });
      v.players[before.turn].hand = v.players[before.turn].hand.filter(c => c !== a.card);
    }
  }
  note(before, a, ev); save();
  const recap = [];
  for (const e of ev) {
    const line = describe(e);
    if (line) log.push(line);
    if (e.t === 'round') plays = [];
    if (e.t === 'spark' || e.t === 'toll') continue;   // told together with its spell or pass
    if (['cast', 'pass', 'rooted', 'arcana', 'secret', 'broken', 'haunt', 'power', 'swap'].includes(e.t)) {
      say = line;
      const sp = e.t === 'cast' ? ev.find(x => x.t === 'spark') : e.t === 'pass' && ev.find(x => x.t === 'toll');
      if (sp) say += ' ' + describe(sp);
      if (e.p !== undefined && e.t !== 'broken') plays.push({ by: e.p, line: say, card: e.t === 'cast' || e.t === 'swap' ? e.card : e.t === 'arcana' && E.ARCANA[e.id].kind === 'rite' ? a.card : undefined });
      if (e.t === 'power') { sfx('power'); buzz(120); wakeUp(e); }
      if (e.t === 'secret') { sfx('arcana'); buzz(60); }
      if (e.t === 'pass') sfx(e.guard !== undefined ? 'guard' : 'pass');
      if (e.t === 'pass' && e.guard !== undefined) { await shield(e.p, e.guard); if (my !== epoch) return; }
      if (e.t === 'pass' && sp) sfx('toll', { at: .25, vol: .7 });
      if (e.t === 'broken') sfx('break'); if (e.t === 'haunt') sfx('haunt');
      if (e.t === 'cast' || e.t === 'arcana' && E.ARCANA[e.id].kind === 'rite' || e.t === 'swap') await fly(before.turn, a.card, e.t === 'swap' ? T('Thrown away') : '');
      if (my !== epoch) return;
      if (e.t === 'cast') sfx('cast-' + v.spell.el, { rate: 1 + .03 * (v.spell.strands - 1) });   // a little higher with every strand
      if (e.t === 'swap') { sfx('deal', { vol: .7 }); if (e.p === me && s.players[me].human) { born = [e.got]; sel = e.got; } }   // the new card is picked up, so you see what it does
      if (e.t === 'arcana' && (e.id === E.PLAGUE || e.id === E.DOLL)) { const old = before.players[me].hand; born = s.players[me].hand.filter(id => !old.includes(id)); if (e.p === me) born = []; else if (born.length) { sfx('deal', { at: .3 }); buzz(50); } }
      if (e.t === 'arcana') sfx(E.ARCANA[e.id].kind === 'seal' ? 'seal' : e.id === E.BELL || e.id === E.TOLL ? 'toll' : 'arcana');
      render();
      if (!fast) show(e, a, before);
      if (pace() === 2 && !fast && !settled && !before.players[before.turn].human && e.t !== 'broken') { await new Promise(r => { stepping = r; render(); }); stepping = null; }
      else if (!before.players[before.turn].human || settled || e.t === 'rooted') await wait(e.t === 'pass' ? 420 : e.t === 'power' ? 1900 : sp ? 1600 : 1250);
      if (my !== epoch) return;
    } else if (settled && e.t !== 'round') recap.push(e);
  }
  if (settled) {
    if (settled.t === 'land') {
      if (fast) sfx(settled.spell.heal ? 'heal' : 'hit', { vol: .5 });
    } else { sfx('fizzle'); const took = !fast && hexBox() && FX.fizzle(before.spell?.el ?? 1, hexBox(), settled.n); if (took) await wait(took - 200); }
    if (!fast && settled.t === 'land') await strike(settled, ev, before);
    if (my !== epoch) return;
    won.splice(0).forEach(f => medal(f));   // not before the blow has landed
    if (!fast) await resultSheet(settled, recap, before);
    if (my !== epoch) return;
    if (lesson >= 0) { busy = false; judge(settled, recap); return; }
    say = ''; v = s;
  }
  won.forEach(f => medal(f));
  busy = false;
  render();
  next();
}

const omenPic = k => `<img class="sign" src="art/event-${k}.webp" alt="">`;
// Rounds go by their number here: this is read between two rounds, when "next" could mean either.
const eventHTML = (now, g = s) => `${now ? `<p class="evt on">${g.event >= 0 ? omenPic(g.event) : ''}<span><small>${T('Round {0}, now', g.round)}</small>${now}</span></p>` : ''}${g.coming >= 0 ? `<p class="evt">${omenPic(g.coming)}<span><small>${T('Later, in round {0}', g.round + 1)}</small><b>${E.EVENTS[g.coming].name}.</b> ${E.EVENTS[g.coming].text}</span></p>` : ''}`;
function resultSheet(land, recap, before) {
  const notes = recap.filter(e => !['land', 'win', 'brand', 'event', 'dark'].includes(e.t) && !(e.t === 'rest')).map(describe), ev = recap.find(e => e.t === 'event'), dusk = recap.find(e => e.t === 'dark');
  const sp = land.spell;
  const marks = i => [...new Set(recap.filter(e => e.t === 'brand' && e.p === i && e.el !== E.SHADOW).map(e => E.BRANDS[e.el].name))].join(', ');
  const rows = before.players.map((p, i) => ({ i, p, was: p.life, now: s.players[i].life })).filter(x => x.p.alive)
    .map(x => `<li>${face(x.p)}<span>${esc(Nm(x.i))}<br><small>${T('{0} to {1} life', x.was, x.now)}${marks(x.i) ? '. ' + marks(x.i) : ''}${dusk && x.now > 1 ? `. ${T('Darkness')} −${dusk.n}` : ''}</small></span><span class="num ${x.now < x.was ? 'bad' : x.now > x.was ? 'good' : ''}">${x.now > x.was ? '+' : ''}${x.now - x.was || '0'}</span></li>`).join('');
  const over = s.phase === 'over';
  if (!over) sfx(ev ? 'event' : 'round', { at: .9, vol: .7 });
  if (!over && (dusk?.fresh || E.stormBonus(s) && !E.stormBonus(before))) sfx('storm', { at: .3 });
  return brief(`<h2>${sp ? T(sp.heal ? '{0} {1} healing lands' : '{0} {1} harm lands', sp.amt, E.ELEMENTS[sp.el].name) : T('The hex fizzles out')}</h2>${sp ? `<p>${T('Aimed at {0}.', esc(who(sp.targets)))}</p>` : ''}<ul>${rows}</ul>${notes.length ? `<ul class="notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}${over ? '' : (dusk?.fresh ? darkRow(darkText(s), T('Round {0}, now', s.round), true) : '') + eventHTML(ev ? describe(ev) : '') + darkSoon(s)}`, [[lesson >= 0 ? T('Continue') : over ? T('See who won') : T('Next round'), 'go']]);
}

async function next() {
  const my = epoch;
  if (s.phase === 'over') {
    // Only a game with one person at the table says anything about that person.
    if (s.boss) settleFight();
    else if (net) Net.settle(s.winner);
    else if (humans().length === 1 && !s.house) { const r = record(); store.set('record', { games: r.games + 1, wins: r.wins + (s.players[s.winner].human ? 1 : 0) }); }
    chronicle(); if (!net) store.set('game', null);
    fast = false; Sound.finale(s.boss ? s.winner === s.boss.hero ? 'win' : 'lose' : s.players[s.winner].human || !humans().length ? 'win' : 'lose'); render();
    const won = s.boss ? s.winner === s.boss.hero : s.players[s.winner].human || !humans().length, at = seatBox(s.winner);
    if (at) { await wait(FX.finale(at, won, E.RACES[s.players[s.winner].race].el) * .8); if (my !== epoch) return; }
    results(); return;
  }
  const p = s.players[s.turn];
  if (net) {
    const known = Net.act(at);
    if (p.human && !known) { render(); return; }
    busy = true; render(); await wait(400); if (my !== epoch) return;
    const a = known || await Net.next(at); if (my === epoch && a) perform(a, true);
    return;
  }
  if (lesson >= 0 && !p.human) { busy = true; render(); await wait(500); if (my === epoch) perform({ type: 'pass' }); return; }
  if (p.human) {
    if (s.turn !== me) {
      busy = true; screen = 'cover';
      app.innerHTML = `<div class="cover">${face(p)}<h2>${T('Pass the phone to {0}', esc(named(p.name)))}</h2><p>${T('Your hand is hidden until you tap.')}</p><button class="btn go" data-do="ready">${T("I'm {0}", esc(named(p.name)))}</button></div>`;
      return;
    }
    render(); return;
  }
  busy = true; render();
  await wait(700);
  if (my !== epoch) return;
  perform(LEVELS[level()].move(s));
}

function results() {
  const w = s.winner, r = E.RACES[s.players[w].race], best = a => a.indexOf(Math.max(...a)), h = tally?.hit;
  const line = (i, name, n) => `<li>${face(s.players[i])}<span>${esc(name)}</span><span class="num">${n}</span></li>`;
  const deeds = !tally ? '' : `<ul>${[['harm', T('Most harm')], ['heal', T('Most healing')]].map(([k, t]) => { const i = best(tally[k]); return tally[k][i] ? line(i, `${t}: ${Nm(i)}`, tally[k][i]) : ''; }).join('')}${h ? line(h.by, `${T('Hardest blow')}: ${Nm(h.by)} → ${Nm(h.p)}`, h.n) : ''}</ul>`;
  openSheet(`<div class="who">${face(s.players[w])}<div><h2>${esc(Nm(w))} ${lang === 'lt' ? 'laimi' : verb(w, 'wins', 'win')}</h2>${s.round === 1 ? T('{0}, {1} life left after a single round', r.name, s.players[w].life) : T('{0}, {1} life left after {2} rounds', r.name, s.players[w].life, s.round)}</div></div>${deeds}${earned.length ? `<div class="feats">${F.FEATS.filter(f => earned.includes(f.id)).map(f => `<div class="feat done">${medalPic(f)}<span><b>${f.name}</b><small>${f.text}</small></span><em>✓</em></div>`).join('')}</div>` : ''}${s.boss ? prize() : !net && humans().length === 1 ? `<p>${recordText()}</p>` : ''}${payHTML()}`, net ? [...(Net.host ? [[T('Play again'), 'go']] : []), [T('Back to the room'), Net.host ? '' : 'go'], [T('Leave the room')]] : s.boss ? s.winner === s.boss.hero ? [[T('Back to the campaign'), 'go']] : [[T('Try again'), 'go'], [canSwear() ? T('Swear a vow') : T('Vows')], [T('Back to the campaign')]] : [[T('Play again'), 'go'], [T('Change players')], [T('Home')]])
    .then(i => i < 0 ? null : net ? (i + !Net.host === 0 ? Net.start() || showRoom() : i + !Net.host === 1 ? (Net.lobby(), showRoom()) : (Net.leave(), home())) : s.boss ? s.winner === s.boss.hero || i === 2 ? showQuest() : i ? vows() : fight(s.boss.k, s.boss.night) : i === 0 ? start() : i === 1 ? showSetup() : home());
}

const canSwear = () => soul().vows.some((r, k) => r < E.VOWS[k].cost.length && E.VOWS[k].cost[r] <= purse());
function payHTML() {
  const p = run.pay; if (!p) return '';
  const found = (run.found || []).map(k => `<div class="feat done dark">${secretPic(k)}<span><small>${T('Hidden card found')}</small><b>${E.SECRETS[k].name}</b><small>${E.SECRETS[k].text}</small></span></div>`).join('');
  const how = !s.boss || p.share === 1 ? '' : `<p>${T('You wore down {0}% of its strength.', Math.round(p.share * 100))}${p.closer ? ' <b>' + T('Closer than ever before.') + '</b>' : ''}</p><i class="meter tall"><i style="width:${p.share * 100}%"></i></i>`;
  return `${how}${found ? `<div class="feats">${found}</div>` : ''}${p.n ? `<p class="souls">${SOUL}<b>+${p.n}</b> ${T('souls. You have {0} to spend on vows.', purse())}</p>` : s.boss ? `<p class="soft">${T('Only winning pays souls. You can beat the same boss again for more.')}</p>` : ''}`;
}

function start() {
  if (Net.room) { alone(start); return; }
  epoch++; lesson = -1; fast = false; tally = null; run = {}; earned = []; plays = []; stepping = null; log = []; trace = []; say = ''; sel = null; busy = false; lastKey = '';
  // Random seats draw from the races nobody picked, while there are any left.
  const left = E.shuffle({ rng: (Math.random() * 2 ** 31) | 0 }, E.RACES.map((_, k) => k).filter(k => !setup.seats.some(x => x.race === k)));
  const drawn = setup.seats.map(x => x.race < 0 ? left.pop() : x.race);
  s = E.newGame(setup.seats.map((x, i) => ({ ...x, race: drawn[i], name: x.name.trim() || T('Mage') })), (Math.random() * 2 ** 31) | 0, { ghosts: setup.ghosts !== false, short: !!setup.short, events: setup.events !== false, house: houseOf(setup) });
  me = Math.max(0, s.players.findIndex(p => p.human));
  v = s; screen = 'table'; save(); sfx('deal');
  store.set('tune', (store.get('tune', -1) + 1) % 3); Sound.finale('start', 4.6);
  const fate = setup.seats.flatMap((x, i) => x.race < 0 ? [i] : []);
  if (!fate.length) { next(); return; }
  drawn1(fate);
}
function drawn1(fate) {
  // Show what the draw gave before anyone has to act.
  busy = true; render();
  brief(`<h2>${T('Fate has chosen')}</h2>${fate.map(i => { const p = s.players[i], r = E.RACES[p.race]; return `<div class="who">${face(p)}<div><b>${esc(Nm(i))}</b><br>${r.name}</div></div>${p.human ? `<p><b>${T('Boon.')}</b> ${r.boon} <b>${T('Flaw.')}</b> ${r.flaw} <b>${T('Power.')}</b> ${E.POWERS[p.race].text}</p>` : ''}`; }).join('')}`, [[T('Begin'), 'go']])
    .then(i => { if (i < 0) return; busy = false; next(); });
}
function resume(g) {
  if (Net.room) { alone(() => resume(g)); return; }
  epoch++; lesson = -1; fast = false; s = g.s; v = s; me = g.me; log = g.log; tally = g.tally || null; run = g.run || { arcana: true }; trace = g.trace || []; earned = g.earned || []; plays = g.plays || []; stepping = null; setup.level = g.level; say = ''; sel = null; busy = false; screen = 'table'; next();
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
  { name: 'Brace yourself', text: 'You have 6 life and nothing that matches. Any card can still save you: set one aside as a guard. Half its number comes off the harm, and its element helps too. The card is destroyed.', life: 6,
    hex: { el: 4, form: E.NOVA, amt: 8, targets: [0, 1] }, hand: [cid(1, E.SWELL), cid(2, E.BOLT, 1), cid(3, E.SHIFT)],
    ok: (l, r) => !r.some(e => e.t === 'fall' && e.p === 0), tip: 'Earth Bolt 5 blocks 3, and Earth blocks 2 more. Select it, then tap Guard 5.' },
  { name: 'Awaken', text: 'At half life or less your race power wakes. You are Emberkin: Immolate turns the hex to Fire and adds 5. Moss is warded against Earth, so this hex does nothing. Change that.', life: 12, rival: 10, wake: true, omen: { kind: 'warded', el: 2 },
    hex: { el: 2, form: E.BOLT, amt: 5, targets: [1] }, hand: [cid(1, E.NOVA), cid(3, E.SWELL), cid(5, E.BRAND)],
    ok: (l, r) => r.some(e => e.t === 'fall' && e.p === 1), tip: 'Tap Immolate beside your life, use it, then pass.' },
];
function teach(n) {
  if (Net.room) { alone(() => teach(n)); return; }
  const L = LESSONS[n];
  epoch++; lesson = n; fast = false; log = []; trace = []; say = ''; sel = null; busy = false; lastKey = ''; me = 0;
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
  openSheet(`<h2>${T(L.name)}</h2><p>${T(L.text)}</p>`, [[T('Try it'), 'go'], [T('Leave the lessons')]]).then(i => { if (i === 1) home(); });
}
function judge(land, recap) {
  const L = LESSONS[lesson], good = L.ok(land, recap), last = lesson === LESSONS.length - 1, n = lesson;
  if (good && last) store.set('taught', true);
  openSheet(`<h2>${good ? last ? T("You're ready") : T('Well played') : T('Not quite')}</h2><p>${good ? last ? T('Each round also gives everyone a new ward or weak spot, so read the table before you cast. The rulebook has the rest.') : T('Lesson {0} of {1} done.', n + 1, LESSONS.length) : T(L.tip)}</p>`,
    good ? last ? [[T('Play a real game'), 'go'], [T('Home')]] : [[T('Next lesson'), 'go'], [T('Leave the lessons')]] : [[T('Try again'), 'go'], [T('Leave the lessons')]])
    .then(i => i < 0 ? null : i ? home() : good ? last ? showSetup() : teach(n + 1) : teach(n));
}

// ---------- other screens
function switchLang() { setup.lang = lang === 'lt' ? 'en' : 'lt'; setLang(setup.lang); document.documentElement.lang = lang; store.set('setup', setup); }
// The Android app downloads and installs the update, and reports here how far it is.
let updating = ['', 0, '', ''], waiting = false, looked = false;   // waiting: a newer version is out
const updateText = () => ({
  checking: T('Looking for an update'), loading: T('Downloading {0}%', updating[1]), latest: T('You have the latest version'),
  installing: T('Installing. The game will close, then open it again'), failed: updating[2] === 'permission' ? T('The update needs your permission') : T("The update didn't work. See why"),
})[updating[0]] || (waiting ? T('A new version is ready. Update') : T('Get the latest version'));
const updateButton = c => `<button id="update" class="${c}" data-do="update" aria-live="polite">${updateText()}</button>`;
// Why it stopped, and the button that helps: [what to say, label of the button that opens an Android page].
const trouble = () => ({
  offline: [T('No internet connection'), T('Check your Wi-Fi or mobile data, then try again.'), T('Open network settings')],
  secure: [T('No secure connection'), T("Check that the phone's date and time are right, or use another network.")],
  server: [T('The download page did not answer properly'), T('On public Wi-Fi you may have to sign in first. Otherwise wait a few minutes and try again.')],
  cut: [T('The download broke off'), T('Stay on a steady connection and try again.')],
  broken: [T('The downloaded file is damaged'), T('Try again. The game downloads a new copy.')],
  space: [T('Not enough free space'), T('Free up some space on the phone, then try again.'), T('Open storage settings')],
  permission: [T('Android needs your permission'), `${T('Open the setting and switch on “Allow from this source” for Hexwake. Then come back, and the update carries on by itself. If the game has closed, open it and press update again.')}</p><p><b>${T('No such switch on your phone?')}</b> ${/samsung/i.test(updating[3]) ? T('Look under Settings, Security and privacy, More security settings, Install unknown apps. If it is greyed out, switch off Auto Blocker on the same page first.') : /xiaomi|redmi|poco/i.test(updating[3]) ? T('Look under Settings, Apps, Permissions, Special app access, Install unknown apps.') : T('Search the settings for “unknown apps”, or look under Apps, Special app access.')} ${T('Or update through the browser: it downloads the game, and you open the file. Your progress stays.')}`, T('Open the setting')],
  forbidden: [T('This phone does not allow it'), T('A work profile, parental controls or the owner of the phone forbid installing apps from outside the store. Only they can change that.')],
  autoblock: [T('Samsung Auto Blocker stopped the update'), T('You did nothing wrong. Auto Blocker stops every app that is not from the Play Store or the Galaxy Store. Open Settings, Security and privacy, Auto Blocker and switch it off. Come back and press “Try again”. Once the game has updated you can switch it on again.'), T('Open security settings')],
  blocked: [T('Android blocked the update'), T('This is usually Play Protect. Press “Try again”. If it asks, choose “More details”, then “Install anyway”.'), T('Open security settings')],
  restricted: [T('The phone refused the update'), T('This phone has its own switch for installing apps from outside the store. Look for “Install unknown apps” in the security settings and allow Hexwake. Then try again.'), T('Open security settings')],
  interrupted: [T('The update was interrupted'), T('Android stopped halfway, and the version you have still works. Close the game and open it again: if the version at the bottom is new, the update worked after all. Otherwise press “Try again”.')],
  signature: [T('This copy cannot be updated'), T('It was signed with a different key. Uninstall Hexwake and download it again. Progress saved on this phone will be lost.')],
  unsupported: [T('This phone is too old for the new version'), T('The version you have keeps working.')],
  cancelled: [T('The update was cancelled'), T('To update, press “Try again” and choose “Update” when Android asks. If the new version is already on the phone, just open the game again.')],
})[updating[2]] || [T('Something unexpected went wrong'), T('The line below is what Android said. Try again, or download the game in the browser.')];
function whyFailed() {
  const [title, text, fix] = trouble(), why = updating[2], detail = updating[3];
  const go = [...(fix ? [[fix, 'go', () => window.HexwakeApp?.fix?.(why)]] : []), ...(['signature', 'unsupported', 'forbidden'].includes(why) ? [] : [[T('Try again'), fix ? '' : 'go', () => DO.update({ again: 1 })]])];
  openSheet(`<h2>${title}</h2><p>${text}</p>${detail ? `<p class="detail"><small>${why === 'permission' ? T('This phone:') : T('What Android said:')}</small>${esc(detail)}</p>` : ''}${why === 'unsupported' ? '' : `<a class="btn" href="${LATEST.replace('tag', 'download')}/Hexwake.apk">${T('Update through the browser')}</a>`}`, [...go, [T('Close')]]).then(i => go[i]?.[2]());
}
window.hexwakeUpdate = (state, percent, why = '', detail = '') => {
  if (state === 'ready') { waiting = true; if (screen === 'home' && !updating[0]) home(); return; }
  const was = updating[0]; updating = [state, percent, why, detail];
  if (screen !== 'home') return;
  if (state === 'failed') { home(); whyFailed(); } else if (was === 'failed') home(); else if ($('#update')) $('#update').textContent = updateText();
};
const NEWS = [   // rewrite this list for every release
  '<b>Steadier and lighter.</b> The table needs much less memory when a game starts. If Android ever stops the game, it now comes back by itself with your game saved. Settings also has Lighter effects for slower phones.',
  '<b>Your own rules.</b> Choose Custom when you start a game and set everything on sliders: life, cards in hand, when the storm comes, how fast it gets harder and more. It works in rooms with friends too.',
  '<b>Who is thinking.</b> The box at the bottom is gone. Fire runs round the card of whoever is playing, and runes turn on it round an hourglass.',
  '<b>Turn the hex.</b> Two great blades stand beside it: one turns every target clockwise, the other counterclockwise. The hex spins with them, and fire carries the targets to their new seats.',
  '<b>Forged arrows.</b> Harm flies as a thorned spear, healing as a green leaf, and a golden chain leads to whoever cast last. Labels, switches and frames match them.',
  '<b>Your life card moves with your hand.</b> While others play it slides down onto your cards, so no room is wasted, and it rises again when it is your turn.',
];
const ICON = {
  cross: '<svg class="cross" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 4L30 18L44 44L18 30Z"/><path d="M44 4L30 30L4 44L18 18Z"/><circle cx="24" cy="24" r="3"/></svg>',
  back: A.sign('back'), next: A.sign('next'), gear: A.sign('gear'), find: A.sign('find'),
};
// Every menu page: it slides in when you arrive, but stays put when something on it changes.
// Every boss receives you in their own hall.
function scene(k) { const url = k < 0 ? 'hall' : 'hall-' + k; if (app.dataset.hall !== url) { app.dataset.hall = url; app.style.backgroundImage = `url(art/${url}.webp)`; } }
function page(name, html, cls = '') {
  FX.clear();   // what was still flying over the table stays there
  const fresh = app.dataset.page !== name || screen !== name; app.dataset.page = name; screen = name; wasDown = true;
  if (fresh && name !== 'home') sfx('page', { vol: .6 });
  if (!s) Sound.scene('menu');
  scene(-1);
  app.classList.toggle('front', name === 'home');
  app.innerHTML = `<div class="page ${cls} ${fresh ? 'in' : ''}">${html}</div>`;
}
const head = (title, note = '', to = 'home') => `<div class="bar"><button class="round" data-do="${to}" aria-label="${T('Back')}">${ICON.back}</button><h2>${title}</h2>${note}</div>`;
const toggle = (on, name, text, attr) => `<button class="row" role="switch" aria-checked="${on}" ${attr}><span><b>${name}</b><small>${text}</small></span><i class="switch"></i></button>`;
const choice = (now, all, attr) => `<div class="choose">${all.map(([v, name, text]) => `<button ${attr(v)} aria-pressed="${v === now}"><b>${name}</b>${text ? `<small>${text}</small>` : ''}</button>`).join('')}</div>`;

const liteRow = () => toggle(!!setup.lite, T('Lighter effects'), T('For a phone that gets hot or slow'), 'data-set="lite"');
const dress = () => document.body.classList.toggle('lite', !!setup.lite);
const settingsHTML = () => `<div class="settings"><h4>${T('Music')}</h4>${choice(musicLevel(), [[0, T('Off')], [1, T('Quiet')], [2, T('Full')]], v => `data-set="music" data-v="${v}"`)}${s ? '' : `<button class="row" data-do="tunes"><span><b>${T('Listen to the music')}</b><small>${T('{0} pieces, one for every boss', Sound.TUNES.length)}</small></span>${ICON.next}</button>`}${toggle(!!setup.sound, T('Sound and vibration'), setup.sound ? T('On') : T('Off'), 'data-set="sound"')}${liteRow()}
  <h4>${T('Bot speed')}</h4>${choice(pace(), [[0, T('Fast')], [1, T('Relaxed')], [2, T('Wait for my tap')]], v => `data-set="pace" data-v="${v}"`)}
  <h4>${T('Language')}</h4>${choice(lang, [['en', 'English'], ['lt', 'Lietuvių']], v => `data-set="lang" data-v="${v}"`)}</div>`;
function change1(what, to) {
  if (what === 'lang') { if (to === lang) return; switchLang(); sheetDone?.(-1); if (screen === 'table') { say = ''; render(); menu(); } else { home(); settings(); } return; }
  if (what === 'lite') { setup.lite = !setup.lite; dress(); } else if (what === 'sound') { setup.music ??= musicLevel(); setup.sound = !setup.sound; } else if (what === 'music') setup.music = +to; else setup.pace = +to;
  store.set('setup', setup); Sound.setup(musicLevel(), setup.sound); sfx('tap');
  if ($('#sheet .stopped')) $('#sheet [data-set=lite]').outerHTML = liteRow(); else $('#sheet .settings').outerHTML = settingsHTML();
}
// Every piece of music, to listen to from the menu.
const tuneName = (x, i) => i ? i < 4 ? [T('The Long Game'), T('The Cloister'), T('Nocturne')][i - 1] : E.BOSSES[i - 4].name : T('The Waltz of the Menu');
function tunes() {
  if (!musicLevel()) { setup.music = 2; store.set('setup', setup); Sound.setup(2, setup.sound); }
  sheetDone?.(-1);
  let now = 0;
  const list = () => Sound.TUNES.map((x, i) => `<button class="row tune" data-tune="${i}" aria-pressed="${i === now}">${i < 4 ? `<img class="face" src="art/${['logo', 'hall', 'light-judge', 'shadow-shift'][i]}.webp" alt="">` : A.portrait('boss-' + (i - 4))}<span><b>${tuneName(x, i)}</b></span><i class="bars"><i></i><i></i><i></i></i></button>`).join('');
  const shown = openSheet(`<h2>${T('Music')}</h2><div class="list">${list()}</div>`);
  playTune = i => { now = i; Sound.danger(0); Sound.scene(Sound.TUNES[i]); $('#sheet .list').innerHTML = list(); };
  shown.then(() => { playTune = null; if (!s) Sound.scene('menu'); });
}
let playTune = null;
const settings = () => openSheet(`<h2>${T('Settings')}</h2>${settingsHTML()}`);

function home() {
  epoch++; lesson = -1; s = null; net = false; gameEnd = '';
  const g = store.get('game', null), ok = g && g.s.v === 3, taught = store.get('taught', false), q = quest(), beat = Math.min(q.beat, 7);
  const tile = (to, name, text, art, cls = '') => `<button class="tile ${cls}" data-do="${to}">${art}<span><b>${name}</b><small>${text}</small></span></button>`, pic = n => `<img src="art/${n}.webp" alt="" draggable="false">`;
  const meter = k => `<i class="meter"><i style="width:${k * 100}%"></i></i>`;   // both big tiles are built alike, line for line
  page('home', `${embers}<button class="round gear" data-do="settings" aria-label="${T('Settings')}">${ICON.gear}</button>
    <header>${A.logo()}<h1>Hexwake</h1><p>${T('One spell on the table. Everyone rewrites it. Nobody wants to be under it.')}</p></header><i class="gap"></i>
    <div class="calls">${waiting ? updateButton('btn go') : ''}${ok ? `<button class="btn go" data-do="resume">${T('Continue your game')}</button>` : taught || record().games || Net.friends().length ? '' : `<button class="btn go" data-do="teach">${T('Learn in {0} quick puzzles', LESSONS.length)}</button>`}
    ${Net.room || Net.saved() ? `<button class="btn go" data-do="back">${T('Back to the room {0}', (Net.room || Net.saved().room).code)}</button>` : ''}</div>
    <nav class="tiles">${tile('setup', T('New game'), (record().games ? T('{0} of {1} won', record().wins, record().games) : T('2 to 5 players')) + meter(record().wins / (record().games || 1)), pic('fire-nova'))}
    ${tile('quest', T('Campaign'), T('{0} of 7 bosses', beat) + meter(beat / 7), pic('boss-' + Math.min(beat, 6)))}
    ${tile('friends', T('Play with friends'), T('Everyone on their own phone'), pic('menu-4'), 'wide')}</nav>
    <nav class="tiles small">${tile('feats', T('Achievements'), T('{0} of {1} earned', medalsWon(), F.FEATS.length) + `<i class="meter"><i style="width:${medalsWon() / F.FEATS.length * 100}%"></i></i>`, pic('menu-0'))}${tile('cards', T('Cards'), T('{0} different cards', KINDS.length), pic('menu-1'))}
    ${taught || ok || record().games || Net.friends().length ? tile('lessons', T('Lessons'), T('{0} quick puzzles', LESSONS.length), pic('menu-2')) : ''}${tile('rules', T('Rulebook'), T('Every rule, by chapter'), pic('menu-3'))}${tile('history', T('History'), T('Your finished games, turn by turn'), pic('menu-5'))}</nav>
    <div class="foot">${VERSION ? `${waiting ? '' : window.HexwakeApp ? updateButton('') : `<a href="${LATEST}">${T('Get the latest version')}</a>`}${updating[0] === 'failed' ? `<a href="${LATEST}">${T('Download it in the browser')}</a>` : ''}<small>${T('Version {0}', esc(VERSION))}</small>` : ''}</div>`, 'home');
  if (!looked) { looked = true; window.HexwakeApp?.look?.(); }
  // Once after each update, say what is new. Someone who has just installed the game has nothing to compare with.
  const seen = store.get('seen', null);
  if (VERSION && seen !== VERSION) {
    store.set('seen', VERSION);
    if (seen || taught || ok || store.get('setup', null)) openSheet(`<h2>${T('New in version {0}', esc(VERSION))}</h2><ul class="notes">${NEWS.map(x => `<li>${T(x)}</li>`).join('')}</ul>`);
  }
}
function lessons() {
  openSheet(`<h2>${T('Lessons')}</h2><div class="list">${LESSONS.map((L, i) => `<button class="row" data-sheet="${i + 1}"><em class="num">${i + 1}</em><span><b>${T(L.name)}</b></span>${ICON.next}</button>`).join('')}</div>`).then(i => { if (i > 0) teach(i - 1); });
}
// All races side by side. Answers with the chosen race, -1 for a random one, or undefined.
function pickRace(now, life, random) {
  const row = (k, name, body, extra = '') => `<button class="race" data-sheet="${k + 2}" aria-pressed="${k === now}">${A.portrait(k)}<span><b>${name}${extra}</b>${body}</span></button>`;
  const shown = openSheet(`<h2>${T('Choose a race')}</h2><div class="list">${random ? row(-1, T('Random'), `<small>${T('A surprise. You find out when the cards are dealt, and nobody gets a race someone else picked.')}</small>`) : ''}${E.RACES.map((r, k) => row(k, r.name, `<small><i class="up">+</i>${r.boon}</small><small><i class="down">−</i>${r.flaw}</small><small><i class="pow">★</i>${E.POWERS[k].text}</small>`, life ? ` <em>${T('{0} life', life(k))}</em>` : '')).join('')}</div>`);
  requestAnimationFrame(() => $('#sheet [aria-pressed=true]')?.scrollIntoView({ block: 'center' }));
  return shown.then(i => i > 0 ? i - 2 : undefined);
}
// ---------- the campaign: seven bosses, each with a rule of its own and a charm to win
const quest = () => ({ beat: 0, race: 0, charm: -1, charm2: -1, night: 1, nights: {}, ...store.get('quest', {}) });
const SOUL = A.sign('soul', 'soul');
// What to try against each boss, shown once it has beaten you.
const TIPS = [
  'Her Burn travels with the hex. Aim it back at her with a Bolt, and she is the one who burns.',
  'With a smaller hand you match less often. Keep cards of different elements, and swap a useless one while the hex is still small.',
  'Small hexes die on his guard. Let one grow before it lands on him, or pierce him.',
  'He takes a card at the start of every round, so use your best ones instead of saving them.',
  'She outlasts small hits. Save up for big hexes, and stop her healing with Blight or Poisoned Cup.',
  'You start every round exposed. Look at which element it is, and turn the hex away from it before it lands.',
  'It has to fall twice, so keep a seal and a strong card for its second life. Read the next event before you commit.',
];
const prize = () => { if (s.winner !== s.boss.hero) return ''; const k = s.boss.k, c = E.CHARMS[k]; return `${quest().fresh ? `<p class="evt on"><b>${T('You win a charm: {0}.', c.name)}</b> ${c.text}</p>` : ''}${k === E.LAST ? `<p>${T('You have broken the Hexwake. All seven have fallen.')}</p>` : ''}${quest().opened ? `<p class="evt on"><b>${T('{0} begins.', E.NIGHTS[quest().opened - 1].name)}</b> ${E.NIGHTS[quest().opened - 1].text}</p>` : ''}`; };
function showQuest() {
  epoch++; s = null;
  const q = quest(), x = soul(), r = E.RACES[q.race], open = nightsOpen(q), night = Math.min(q.night, open), beat = beaten(night, q), two = x.vows[E.OATH] > 0;
  const way = (to, art, name, text, hot) => `<button class="tile ${hot ? 'hot' : ''}" data-do="${to}"><img src="art/${art}.webp" alt="" draggable="false"><span><b>${name}</b><small>${text}</small></span></button>`;
  page('quest', `${head(T('Campaign'), `<span class="count">${beat}/7</span>`)}<i class="meter tall"><i style="width:${beat / 7 * 100}%"></i></i>
  ${beat ? '' : `<p>${T('Seven bosses, and the last of them is Hexwake itself. Each breaks one rule, and some bring servants. Beat the boss and you win, whoever else is standing.')}</p>`}
  ${open > 1 ? `<div class="nights">${E.NIGHTS.slice(0, open).map((n, i) => `<button data-do="night" data-n="${i + 1}" aria-pressed="${i + 1 === night}">${n.name}</button>`).join('')}</div><p class="soft">${E.NIGHTS.slice(night > 1 ? 1 : 0, night).map(n => n.text).join(' ')}</p>` : ''}
  <div class="tiles two">${way('hero', 'race-' + q.race, T('Your hero'), r.name)}${q.beat ? way('charms', 'charm-' + Math.max(0, q.charm), T('Your charm'), q.charm < 0 ? T('Choose one') : [q.charm, two ? q.charm2 : -1].filter(c => c >= 0).map(c => E.CHARMS[c].name).join(', '), q.charm < 0) : way('charms', 'charm-0', T('Your charm'), T('Beat a boss to win one'))}
  ${way('vows', 'vow-4', T('Vows'), `${SOUL}${T('{0} souls', purse())}`, canSwear())}${way('secrets', 'secret-2', T('Hidden cards'), x.secret >= 0 ? E.SECRETS[x.secret].name : T('{0} of {1} found', x.found.length, E.SECRETS.length))}</div>
  <h3>${T('Bosses')}</h3><div class="bosses">${E.BOSSES.map((b, k) => { const open = k <= beat, now = k === beat; return `<button data-do="boss" data-k="${k}" style="--hall:url(art/hall-${k}.webp)" ${open ? '' : 'disabled'} class="${k < beat ? 'beaten' : now ? 'now' : ''}">${A.portrait('boss-' + k)}<span><b>${k + 1}. ${open ? b.name : T('Not yet')}</b><small>${k < beat ? T('Beaten') : open ? b.text : T('Beat the one before first.')}</small></span>${now ? `<em>${T('Fight')}</em>` : open ? ICON.next : ''}</button>`; }).join('')}</div>`, 'quest');
}
function charms() {
  epoch++; s = null;
  const q = quest(), two = soul().vows[E.OATH] > 0;
  page('charms', `${head(T('Your charm'), `<span class="count">${Math.min(q.beat, 7)}/7</span>`, 'quest')}<p>${T('Every boss you beat for the first time leaves you a charm.')} ${two ? T('You can carry two into a fight.') : T('You can carry one into a fight.')}</p>
  <div class="secrets charmed">${E.CHARMS.map((c, k) => { const got = k < q.beat; return `<button data-do="charm" data-k="${k}" ${got ? '' : 'disabled'} aria-pressed="${k === q.charm || two && k === q.charm2}"><img src="art/charm-${k}.webp" alt=""><span><b>${c.name}</b><small>${got ? c.text : T('Not yet')}</small></span></button>`; }).join('')}</div>`, 'secrets-page');
}
// Vows: what the souls are for.
function vows() {
  epoch++; s = null;
  const x = soul(), have = purse();
  page('vows', `${head(T('Vows'), `<span class="count souls">${SOUL}${have}</span>`, 'quest')}<p>${T('Beating bosses and earning campaign achievements pays souls. Vows make you stronger for good, in the campaign only. The bosses never get weaker.')}</p>
  <div class="vows">${E.VOWS.map((w, k) => { const r = x.vows[k], top = r === w.cost.length, c = w.cost[r]; return `<div class="vow ${r ? 'sworn' : ''}">${coin(w.pic)}<span><b>${w.name}</b><small>${w.text}</small><i class="pips" role="img" aria-label="${r}/${w.cost.length}">${w.cost.map((_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('')}</i></span>${top ? '<em>✓</em>' : `<button class="btn ${c <= have ? 'go' : ''}" data-do="swear" data-k="${k}" ${c <= have ? '' : 'disabled'} aria-label="${w.name}, ${c}">${SOUL}${c}</button>`}</div>`; }).join('')}</div>
  ${x.vows.some(Boolean) ? `<button class="btn paper" data-do="unswear">${T('Take all souls back and choose again')}</button>` : ''}`, 'vows-page');
}
function secrets() {
  epoch++; s = null;
  const x = soul();
  page('secrets', `${head(T('Hidden cards'), `<span class="count">${x.found.length}/${E.SECRETS.length}</span>`, 'quest')}<p>${T('Each waits for somebody to solve its riddle in a boss fight. You carry one beside your hand, where nobody can steal it. It works once in a fight and counts as your arcana for the round.')}</p>
  <div class="secrets">${E.SECRETS.map((c, k) => { const got = x.found.includes(k); return `<button data-do="secret" data-k="${k}" ${got ? '' : 'disabled'} aria-pressed="${k === x.secret}"><img src="art/${got ? c.pic : 'race-x'}.webp" alt=""><span><b>${got ? c.name : '? ? ?'}</b><small>${got ? c.text : `<i>${c.riddle}</i>`}</small></span></button>`; }).join('')}</div>`, 'secrets-page');
}
function bossSheet(k) {
  const q = quest(), x = soul(), night = Math.min(q.night, nightsOpen(q)), b = { ...E.BOSSES[k], ...E.foe(k, night) }, lost = x.lost[k] || 0, best = x.best[night + '-' + k];
  openSheet(`<i class="door" style="background-image:url(art/hall-${k}.webp)"></i><div class="who boss">${A.portrait('boss-' + k)}<div><h2>${b.name}</h2>${E.RACES[b.race].name}, ${T('{0} life', b.life)}</div></div><p><b>${T('Boss rule.')}</b> ${b.text}</p>${b.servants.length ? `<p>${b.servants.length > 1 ? T('Two servants fight at their side, with {0} life each. You start with {1} more life.', b.servant, b.extra) : T('One servant fights at their side, with {0} life. You start with {1} more life.', b.servant, b.extra)}</p>` : ''}${night > 1 ? `<p><b>${E.NIGHTS[night - 1].name}.</b> ${E.NIGHTS.slice(1, night).map(n => n.text).join(' ')}</p>` : ''}${q.beat > k ? '' : `<p class="evt"><b>${T('The prize: {0}.', E.CHARMS[k].name)}</b> ${E.CHARMS[k].text}</p>`}<p class="souls">${SOUL}${T('{0} souls for winning', E.souls(k, night, beaten(night, q) <= k))}</p>${lost ? `<p>${T('Fights lost here: {0}.', lost)}${best ? ' ' + T('At best you wore down {0}%.', Math.round(best * 100)) : ''}</p><p class="evt"><b>${T('Advice.')}</b> ${T(TIPS[k])}</p>` : ''}${carried(q, x).length ? `<p>${T('You carry {0}.', carried(q, x).join(', '))}</p>` : ''}${store.get('game', null) ? `<p>${T('This replaces your unfinished game.')}</p>` : ''}`, [[T('Fight'), 'go'], [T('Back')]]).then(i => { if (i === 0) fight(k, night); });
}
const carried = (q, x) => [q.charm >= 0 && E.CHARMS[q.charm].name, x.vows[E.OATH] && q.charm2 >= 0 && E.CHARMS[q.charm2].name, x.secret >= 0 && E.SECRETS[x.secret].name].filter(Boolean);
function fight(k, night = 1) {
  if (Net.room) { alone(() => fight(k, night)); return; }
  epoch++; lesson = -1; fast = false; tally = null; run = {}; earned = []; plays = []; stepping = null; log = []; trace = []; say = ''; sel = null; busy = false; lastKey = '';
  const q = quest(), x = soul();
  s = E.newFight(k, { name: setup.seats.find(x => x.human)?.name.trim() || 'You', race: q.race, charm: q.charm, charm2: q.charm2, vows: x.vows, secret: x.secret, night, servant: T('Servant') }, (Math.random() * 2 ** 31) | 0);
  me = 0; v = s; screen = 'table'; save(); sfx('deal');
  if (s.event < 0) { next(); return; }
  busy = true; render();
  openSheet(eventHTML(`<b>${E.EVENTS[s.event].name}.</b> ${E.EVENTS[s.event].text}`), [[T('Begin'), 'go']]).then(i => { if (i < 0) return; busy = false; next(); });
}

// ---------- a custom game: every number the table may set, on a slider. Only what differs from the standard game is kept.
const often = v => !v ? T('Never') : v === 1 ? T('Every round') : T('Every {0} rounds', v);
const DIALS = () => ({
  life: [T('Starting life'), T('Each race still adds or takes its own'), v => v],
  hand: [T('Cards in hand'), T('Everyone draws back up to this'), v => v],
  swapCost: [T('Price of a swap'), T('Life paid for a new card'), v => v || T('Free')],
  openBonus: [T('Strength of a new hex'), T('Added to the power of the first card'), v => '+' + v],
  strands: [T('Longest strand'), T('The last card after which the hex lands'), v => v],
  stormRound: [T('The storm'), T('From then on every new hex is stronger'), v => v ? T('From round {0}', v) : T('Never')],
  darkEvery: [T('Darkness'), T('How often the whole game gets harder'), often],
  darkHarm: [T('Weight of the darkness'), T('How much harder every hit gets each time'), v => '+' + v],
  eventEvery: [T('Round events'), T('How often a round has its own rule'), often],
});
const GROUPS = () => [[T('Players'), ['life', 'hand', 'swapCost']], [T('The hex'), ['openBonus', 'strands']], [T('How it gets harder'), ['stormRound', 'darkEvery', 'darkHarm', 'eventEvery']]];
const dialOf = k => E.HOUSE.find(h => h.k === k), lastOf = h => h.max + (h.never ? h.step : 0);
const sayDial = (k, v) => DIALS()[k][2](v);
function dialsHTML(house, n) {
  const h = E.tidyHouse(house, n), usual = E.usualHouse(n), D = DIALS(), flags = [['arcana', T('Arcana and relics'), T('The cards that are not spells')], ['powers', T('Race powers'), T('They awaken at half life')]];
  const dial = k => { const d = dialOf(k), v = h[k] || (d.never ? lastOf(d) : 0); return `<label class="dial ${h[k] !== usual[k] ? 'own' : ''}"><span><b>${D[k][0]}</b><small>${D[k][1]}</small></span><output>${sayDial(k, h[k])}</output><input type="range" data-dial="${k}" min="${d.min}" max="${lastOf(d)}" step="${d.step}" value="${v}" style="--p:${((v - d.min) / (lastOf(d) - d.min) * 100).toFixed(1)}%"></label>`; };
  return `<div class="dials">${GROUPS().map(([name, ks]) => `<h4>${name}</h4>${ks.map(dial).join('')}`).join('')}<p class="soft">${T('The storm or the darkness always stays. Without both, healing would keep a game going forever.')}</p>${flags.map(([k, name, text]) => toggle(h[k], name, text, `data-do="houseflag" data-k="${k}"`)).join('')}<button class="btn" data-do="usual">${T('Back to the standard values')}</button><p class="soft">${T('Custom games do not count towards achievements or your wins.')}</p></div>`;
}
// What a custom game has changed, in one line.
function houseLine(house, n) {
  const h = E.tidyHouse(house, n), usual = E.usualHouse(n), D = DIALS();
  const own = E.HOUSE.filter(d => h[d.k] !== usual[d.k]).map(d => `${D[d.k][0]}: ${String(sayDial(d.k, h[d.k])).replace(/\.$/, '')}`);
  if (!h.arcana) own.push(T('No arcana or relics')); if (!h.powers) own.push(T('No race powers'));
  return own.length ? own.join('. ') + '.' : T('Everything as in a full game.');
}
// Sets one of them. The storm and the darkness cannot both be off, so the other one comes back at its latest.
function setHouse(house, n, k, v) {
  const o = { ...house }, d = dialOf(k); o[k] = d?.never && v > d.max ? 0 : v;
  const h = E.tidyHouse({ ...o, [k === 'darkEvery' ? 'stormRound' : 'darkEvery']: 5 }, n), twin = k === 'darkEvery' ? 'stormRound' : 'darkEvery', now = o[twin] ?? E.usualHouse(n)[twin];
  o[k] = h[k]; if ((k === 'darkEvery' || k === 'stormRound') && !o[k] && !now) o[twin] = dialOf(twin).max;
  if (o[k] === E.usualHouse(n)[k]) delete o[k];
  return o;
}
const modeOf = o => o.house && o.custom !== false ? 'custom' : o.short ? 'short' : 'full';
const lengthHTML = (mode, n, attr) => `<h3>${T('Rules of the game')}</h3>${choice(mode, [['full', T('Standard')], ['short', T('Short')], ['custom', T('Custom')]], attr)}<p class="soft how">${mode === 'custom' ? T('You set the rules yourself.') : mode === 'short' ? T('Less life, and the storm comes sooner') + '.' : T('About {0} life each, and darker every {1} rounds', E.RULES.life[Math.max(2, n)], E.RULES.darkEvery) + '.'}</p>`;
const houseOf = o => modeOf(o) === 'custom' ? o.house : null;

function showSetup() {
  epoch++; s = null;
  const n = setup.seats.length, mode = modeOf(setup), own = houseOf(setup), life = k => E.maxLife(k, n, mode === 'short', own && E.tidyHouse(own, n));
  page('setup', `${head(T('New game'))}
  <h3>${T("Who's playing?")} <small>${n}/5</small></h3>
  <div class="seats">${setup.seats.map((x, i) => `<div class="seatrow">
    <button class="pic" data-do="race" data-i="${i}" aria-label="${T('Choose a race')}">${A.portrait(x.race)}</button>
    <input id="name-${i}" aria-label="${T('Name')}" maxlength="12" value="${esc(named(x.name))}" data-name="${i}">
    ${n > 2 ? `<button class="x" data-do="drop" data-i="${i}" aria-label="${T('Remove {0}', esc(named(x.name)))}">${ICON.cross}</button>` : '<span></span>'}
    <div class="duo"><button class="which" data-do="race" data-i="${i}"><b>${x.race < 0 ? T('Random') : E.RACES[x.race].name}</b><small>${x.race < 0 ? T('A surprise') : T('{0} life', life(x.race))}</small></button>${choice(!!x.human, [[true, A.sign('person')], [false, A.sign('bot')]], v => `data-do="kind" data-i="${i}" data-v="${v ? 1 : ''}" aria-label="${v ? T('Person') : T('Bot')}"`)}</div></div>`).join('')}</div>
  ${n < 5 ? `<button class="more" data-do="add">+ ${T('Add a player')}</button>` : ''}
  ${setup.seats.every(x => x.human) ? '' : `<h3>${T('Bot skill')}</h3>${choice(setup.level, LEVELS.map((l, i) => [i, l.name, l.text]), v => `data-do="level" data-i="${v}"`)}`}
  ${lengthHTML(mode, n, v => `data-do="length" data-v="${v}"`)}${own ? dialsHTML(own, n) : ''}
  <h3>${T('Extras')}</h3>${own ? '' : toggle(setup.events !== false, T('Round events'), T('Every third round has its own rule'), 'data-do="events"')}${toggle(setup.ghosts !== false, T('Ghosts'), T('Fallen players keep haunting'), 'data-do="ghosts"')}
  <div class="dock"><button class="btn go" data-do="start">${T('Deal the cards')}</button></div>`, 'setup');
}

// ---------- every card, with filters
const KINDS = E.CARDS.map(c => c.id);
const isRelic = c => c.arcana >= E.TITHE, seats = c => c.arcana === E.WIDDER || c.arcana >= E.SNARE && c.arcana <= E.CROWN;
const none = () => ({ type: 'all', els: [], forms: [], use: '', q: '' });
let filter = none(), shown = [], look = 0;
const USES = () => [['heal', T('Healing')], ['guard', T('Protection')], ['antiheal', T('Stops healing')], ['trick', T('Tricks')], ['order', T('Turn order')], ['seal', T('Seals')]];
const useOf = (c, u) => { const k = E.ARCANA[c.arcana]; return u === 'seal' ? k.kind === 'seal' : u === 'order' ? seats(c) : k.group === u && !(u === 'trick' && seats(c)); };
const plain = x => x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // so "zeme" finds "Žemė"
function matches(id, f = filter) {
  const c = E.CARDS[id], spell = E.isSpell(id);
  if (f.type === 'spell' && !spell || f.type === 'twin' && c.el2 === undefined || f.type === 'arcana' && (spell || isRelic(c)) || f.type === 'relic' && (spell || !isRelic(c))) return false;
  if (f.els.length && !(spell && f.els.some(x => x === c.el || x === c.el2))) return false;
  if (f.forms.length && !(spell && f.forms.includes(c.form))) return false;
  if (f.use && (spell || !useOf(c, f.use))) return false;
  const kind = { spell: T('Spells'), twin: T('Twin spells'), arcana: T('Arcana'), relic: T('Relics') }[kindOf(c)], words = plain(f.q).split(/\s+/).filter(Boolean);
  return !words.length || (all => words.every(w => all.includes(w)))(plain(`${c.name} ${kind} ${lang === 'lt' ? { spell: 'burtas', twin: 'burtas dvyniai', arcana: 'arkana', relic: 'relikvija' }[kindOf(c)] : ''} ${spell ? '' : typeOf(E.ARCANA[c.arcana])} ${c.el2 === undefined ? '' : E.ELEMENTS[c.el2].name} ${spell ? `${spellName(c)} ${E.ELEMENTS[c.el].name} ${E.FORMS[c.form].name} ${c.form === E.BRAND ? brandsOf(c) : E.FORMS[c.form].text}` : E.ARCANA[c.arcana].text}`));
}
function filtersHTML() {
  const f = filter, spells = ['all', 'spell', 'twin'].includes(f.type), chip = (on, attr, inner, hue = '') => `<button class="chip" aria-pressed="${on}" data-do="filter" ${attr} ${hue && `style="--g:${hue}"`}>${inner}</button>`;
  return `<div class="strip types">${[['all', T('All')], ['spell', T('Spells')], ['twin', T('Twin spells')], ['arcana', T('Arcana')], ['relic', T('Relics')]].map(([k, name]) => chip(f.type === k, `data-k="type" data-v="${k}"`, A.sign(k) + name)).join('')}</div>
  ${spells ? `<div class="elems">${E.ELEMENTS.map((e, i) => `<button aria-pressed="${f.els.includes(i)}" data-do="filter" data-k="els" data-v="${i}" style="--g:${GEM[i]}"><i>${A.elemIcon(i, '#fff')}</i>${e.name}</button>`).join('')}</div>
  <div class="strip forms">${E.FORMS.map((x, i) => chip(f.forms.includes(i), `data-k="forms" data-v="${i}"`, A.formIcon(i) + x.name)).join('')}</div>`
    : `<div class="strip uses">${USES().filter(([u]) => KINDS.some(id => matches(id, { ...none(), type: f.type, use: u }))).map(([u, name]) => chip(f.use === u, `data-k="use" data-v="${u}"`, A.sign(u) + name)).join('')}</div>`}`;
}
function shelfHTML() {
  shown = KINDS.filter(id => matches(id));
  if (!shown.length) return `<div class="empty"><p>${filter.q ? T('Nothing found for “{0}”.', esc(filter.q)) : T('No card fits all of these filters.')}</p>${filter.q && KINDS.some(id => matches(id, { ...none(), q: filter.q })) ? `<button class="btn go" data-do="widen">${T('Search all cards')}</button>` : ''}<button class="btn" data-do="unfilter">${T('Clear the filters')}</button></div>`;
  const groups = [...E.ELEMENTS.map((e, i) => [e.name, c => c.el === i && c.el2 === undefined, GEM[i], A.elemIcon(i)]), [T('Twin spells'), c => c.el2 !== undefined, '#9a4be0', A.sign('twin')], [T('Arcana'), c => c.arcana < E.TITHE, '#4c86e8', A.sign('arcana')], [T('Relics'), isRelic, '#d9a441', A.sign('relic')]];
  return groups.map(([name, is, hue = '#b9a06a', icon = '']) => { const a = shown.filter(id => is(E.CARDS[id])); return a.length ? `<h3 style="--g:${hue}">${icon}${name}<small>${a.length}</small></h3><div class="shelf ${setup.large ? 'large' : ''}">${a.map(id => `<button data-do="look" data-id="${id}" aria-label="${E.CARDS[id].name}">${setup.large ? bigCard(id, E.CARDS[id].power) : smallCard(id)}</button>`).join('')}</div>` : ''; }).join('');
}
function smallCard(id) {
  const c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana];
  return `<span class="mini t-${kindOf(c)}" style="--g:${spell ? GEM[c.el] : A.ARC_HUE[k.group]}${twinHue(c)}"><img src="${A.cardImage(id, true)}" alt="" loading="lazy" decoding="async" draggable="false"><span class="gem el">${spell ? A.elemIcon(c.el, '#fff') : A.arcIcon(c.arcana, '#fff')}</span>${spell ? `${second(c)}<span class="pw2 num">${c.power}</span>` : `<span class="gem mark">${A.sign(kindOf(c))}</span>`}<span class="cap"><b>${c.name}</b><small>${spell ? A.formIcon(c.form) + E.FORMS[c.form].name : k.kind === 'seal' ? T('Seal') : T('Rite')}</small></span></span>`;
}
const countText = () => T('{0} cards', shown.length) + (shown.length < KINDS.length ? ` <button data-do="unfilter">${T('Clear')}</button>` : '');
function cards() {
  epoch++; s = null;
  const shelf = shelfHTML();
  page('cards', `${head(T('Cards'), `<button class="chip size" data-do="large" aria-pressed="${!!setup.large}">${T('Large')}</button>`)}
  <label class="find search">${ICON.find}<input id="find" type="search" autocomplete="off" enterkeyhint="search" placeholder="${T('Search: name, type or effect')}" aria-label="${T('Search: name, type or effect')}" value="${esc(filter.q)}"></label>
  <div class="filters">${filtersHTML()}</div><p class="tally" aria-live="polite">${countText()}</p><div class="shelves">${shelf}</div>`, 'cards');
}
function refilter(chips = true) {
  const p = $('.page'), f = $('.filters');
  if (chips) { const at = [...f.querySelectorAll('.strip')].map(x => [x.className, x.scrollLeft]); f.innerHTML = filtersHTML(); for (const [c, x] of at) { const e = f.querySelector('.' + c.split(' ')[1]); if (e) e.scrollLeft = x; } }
  $('.shelves').innerHTML = shelfHTML(); $('.tally').innerHTML = countText();
  p.scrollTop = Math.min(p.scrollTop, $('.tally').offsetTop - f.offsetHeight - 8);
}
const ALONE = () => T('Only in games of three or more, where seats matter. It is never dealt in the campaign.');
// One card up close, with the rest of the shelf a swipe away.
function lookHTML() {
  const id = shown[look], c = E.CARDS[id], spell = E.isSpell(id), k = spell ? null : E.ARCANA[c.arcana], foe = [1, 0, 3, 2, 5, 4][c.el], facts = [];
  if (spell) {
    facts.push(T('<b>Play it on</b> a hex of {0}, or on any {1}.', [c.el, c.el2].filter(x => x !== undefined).map(x => E.ELEMENTS[x].name).join(T(' or ')), E.FORMS[c.form].name));
    for (const x of [c.el, c.el2]) if (x !== undefined) facts.push(T('<b>On {0}:</b> it adds its number and sets off {1}. {2}', E.ELEMENTS[x].name, E.SPARKS[x].name, E.SPARKS[x].text));
    if (E.needsSeats(c)) facts.push(ALONE()); else if (E.needsThree(c)) facts.push(T('Only in the deck while three or more players are left.'));
    if (c.el2 === undefined) facts.push(T('<b>On {0}:</b> it subtracts its number.', E.ELEMENTS[foe].name));
  } else {
    if (k.needsHex) facts.push(T('Needs a hex on the table, so it cannot be played before the round is opened.'));
    if (E.needsSeats(c)) facts.push(ALONE()); else if (k.table === 3) facts.push(T('Only in the deck while three or more players are left.'));
    facts.push(T('You can play one arcana a round.'));
  }
  facts.push(id < 72 ? T('<b>In the deck:</b> this one and {0}, the same spell with power {1}.', E.CARDS[id ^ 1].name, E.CARDS[id ^ 1].power) : !spell && !isRelic(c) ? T('<b>In the deck:</b> two copies.') : T('<b>In the deck:</b> only this one.'));
  return `<div class="viewer">${bigCard(id, c.power)}<div class="turner"><button class="round" data-turn="-1" aria-label="${T('Previous card')}" ${look ? '' : 'disabled'}>${ICON.back}</button><span>${look + 1} / ${shown.length}</span><button class="round" data-turn="1" aria-label="${T('Next card')}" ${look < shown.length - 1 ? '' : 'disabled'}>${ICON.next}</button></div><ul class="notes">${facts.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
}
function turnPage(d) {
  const to = look + d, el = $('#sheet .viewer'); if (!el || !shown[to] && shown[to] !== 0) return;
  look = to; el.outerHTML = lookHTML(); sfx('page');
  $('#sheet .viewer .big').animate([{ transform: `translateX(${d * 60}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'ease-out' });
}
let swipe = null;
// Hold a card in your hand to look at it closely, whoever's turn it is, or a player to read about them even while you choose a target.
let held = 0, holding = null;
const letGo = () => { clearTimeout(holding?.timer); holding = null; };
function closer(id) {
  const c = E.CARDS[id], spell = E.isSpell(id), guards = spell ? E.shieldsOf(id).map(el => `<b>${E.SHIELDS[el].name}.</b> ${E.SHIELDS[el].text}`).join(' ') : '', p = v.players[me];
  openSheet(`${bigCard(id, spell ? E.powerOf(p, c) : 0)}<p class="soft">${E.guardValue(p, id) ? T('As a guard it blocks {0}.', E.guardValue(p, id)) + ' ' : ''}${guards}</p>`);
}
app.addEventListener('pointerdown', e => {
  letGo(); const c = e.target.closest?.('.hand [data-card], .table [data-seat]'); if (!c || !sheet.hidden) return;
  holding = { x: e.clientX, y: e.clientY, timer: setTimeout(() => { held = performance.now(); letGo(); buzz(15); sfx('pick'); if (c.dataset.card !== undefined) closer(+c.dataset.card); else seatInfo(+c.dataset.seat); }, 380) };
});
app.addEventListener('pointermove', e => { if (holding && Math.hypot(e.clientX - holding.x, e.clientY - holding.y) > 12) letGo(); });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { letGo(); if (held) held = performance.now(); });
addEventListener('click', e => { if (held && performance.now() - held < 350) { e.stopPropagation(); e.preventDefault(); } held = 0; }, true);   // letting go is not a tap
addEventListener('contextmenu', e => { if (e.target.closest?.('.card, .big, .seat, .mine')) e.preventDefault(); });
sheet.addEventListener('touchstart', e => { swipe = [e.touches[0].clientX, e.touches[0].clientY]; }, { passive: true });
sheet.addEventListener('touchend', e => { if (!swipe) return; const x = e.changedTouches[0].clientX - swipe[0], y = e.changedTouches[0].clientY - swipe[1]; swipe = null; if (Math.abs(x) > 50 && Math.abs(x) > 2 * Math.abs(y)) turnPage(x < 0 ? 1 : -1); });

async function rules(back) {
  epoch++;
  let md;
  try { md = await (await fetch(lang === 'lt' ? 'rules.lt.md' : 'rules.md')).text(); } catch { md = `# ${T('Rulebook')}\n\n${T('The rulebook could not be loaded.')}`; }
  const parts = md.trim().split(/\n(?=## )/), names = parts.slice(1).map(x => x.slice(3, x.indexOf('\n')));
  page('rules', `${head(T('Rulebook'), '', back)}${markdown(parts[0].replace(/^# .*\n/, ''))}
    <nav class="toc">${names.map((n, i) => `<button class="chip" data-do="chapter" data-i="${i}">${esc(n)}</button>`).join('')}</nav>
    ${parts.slice(1).map((x, i) => `<section id="ch-${i}">${markdown(x)}</section>`).join('')}<button class="round up" data-do="top" aria-label="${T('Back to the top')}">${ICON.back}</button>`, 'md');
}
// The name of an element, a form, a card, a race or a boss brings its picture along into the tables of the rulebook.
function pictured() {
  const m = new Map(), put = (list, pic) => list.forEach((x, k) => m.has(x.name) || m.set(x.name, pic(k))), img = n => `<img class="face" src="art/${n}.webp" alt="" loading="lazy">`;
  put(E.ELEMENTS, A.elemIcon); put(E.FORMS, A.formIcon); put(E.ARCANA, A.arcIcon); put(E.RACES, k => img('race-' + k)); put(E.BOSSES, k => img('boss-' + k));
  put(E.CHARMS, k => img('charm-' + k)); put(E.VOWS, k => coin('vow-' + k)); put(E.SECRETS, k => coin('secret-' + k)); put(E.EVENTS, k => img('event-' + k));
  return m;
}
function markdown(t) {   // just enough for rules.md
  const icons = pictured();
  const inl = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/&#42;&#42;(.+?)&#42;&#42;/g, '<strong>$1</strong>');
  return t.trim().split(/\n\s*\n/).map(b => {
    const L = b.split('\n');
    if (/^#+ /.test(b)) { const n = b.match(/^#+/)[0].length; return `<h${n}>${inl(b.slice(n + 1))}</h${n}>`; }
    if (b[0] === '|') { const R = L.filter(l => !/^\|[\s:|-]+$/.test(l)).map(l => l.split('|').slice(1, -1).map(c => inl(c.trim())));
      return `<div class="scroll"><table><tr>${R[0].map(c => `<th>${c}</th>`).join('')}</tr>${R.slice(1).map(r => `<tr>${r.map((c, k) => `<td>${k ? '' : icons.get(c) || ''}${c}</td>`).join('')}</tr>`).join('')}</table></div>`; }
    if (/^- /.test(b)) return `<ul>${L.map(l => `<li>${inl(l.slice(2))}</li>`).join('')}</ul>`;
    if (/^\d+\. /.test(b)) return `<ol>${L.map(l => `<li>${inl(l.replace(/^\d+\. /, ''))}</li>`).join('')}</ol>`;
    return `<p>${inl(L.join(' '))}</p>`;
  }).join('');
}

function menu() {
  if (lesson >= 0) { openSheet(`<h2>${T('Paused')}</h2>`, [[T('Back to the lesson'), 'go'], [T('Leave the lessons')]]).then(i => { if (i === 1) home(); }); return; }
  openSheet(`<h2>${T('Paused')}</h2>${s.house ? `<p class="soft"><b>${T('Custom game')}.</b> ${houseLine(s.house, s.players.length)}</p>` : ''}${settingsHTML()}`, [[T('Back to the game'), 'go'], [T('Rulebook')], [net ? T('Leave the room') : T('Save and leave')]]).then(i => { if (i === 1) rules('resume'); if (i === 2) net ? quit() : home(); });
}

// ---------- playing with friends: every phone holds the game, and net.js keeps them in step
let playing = false, briefs = 0, lookedFor = 0;
const Net = create({
  store, version: VERSION || '', relays: new URLSearchParams(location.search).get('relay')?.split(',') || RELAYS, bot: (x, k) => LEVELS[k].move(x),
  on: {
    room() { window.HexwakeApp?.awake?.(!!Net.room); if (screen === 'room') showRoom(); else waitLine(); },
    link() { if (screen === 'room') showRoom(); else if (screen === 'friends') pals(); else waitLine(); },
    game(x, n) { if (net || !s) sitDown(x, n); },
    act(n) { if (net && !playing && !busy && n === at && s.phase !== 'over') perform(Net.act(n), true); },   // a bot played for you while you were away
    came(x) { if (screen !== 'table') sfx('event', { vol: .6 }); medal({ name: x.name }, T('Joined the room'), coin(x.race < 0 ? 'race-x' : 'race-' + x.race)); },
    friends() { if (screen === 'friends') pals(); },
    out(why, v) {
      const was = screen; window.HexwakeApp?.awake?.(false); if (was !== 'room' && !net) return; showFriends();
      openSheet(`<h2>${T('You cannot join this room')}</h2><p>${{ version: T('The two phones have different versions of the game ({0} and {1}). Both need the newest one.', esc(VERSION || '?'), esc(v || '?')), playing: T('They are in the middle of a game. Try again when it is over.'), full: T('All five seats are taken.'), kicked: T('The host has closed your seat.') }[why] || ''}</p>`);
    },
    ask(x) {
      if (Net.room?.code === x.code) return;
      if (s || !sheet.hidden) { medal({ name: x.name }, T('Invites you to a room'), coin('menu-4')); return; }
      sfx('event'); buzz(60); openSheet(`<div class="who"><img class="face" src="art/menu-4.webp" alt=""><div><h2>${esc(x.name)}</h2>${T('Invites you to a room')}</div></div>`, [[T('Join'), 'go'], [T('Not now')]]).then(i => { if (i === 0) enterRoom(x.code); });
    },
  },
});
// Sheets that would hold up the others close by themselves after a while.
function brief(html, actions) {
  const k = ++briefs, shown = openSheet(html + (net ? `<i hidden data-brief="${k}"></i>` : ''), actions);
  if (net) setTimeout(() => { if (sheet.querySelector(`[data-brief="${k}"]`)) sheetDone?.(0); }, 20000);
  return shown;
}
// Why nothing happens, when it is not just somebody thinking.
function trouble1() {
  const r = Net.room, x = r?.seats[v.turn]; if (!r || !x) return null;
  const help = Net.host && x.pid && !x.gone && at === Net.count && v.turn !== me && (x.off || Net.idle > (v.phase === 'haunt' ? 20000 : 45000));
  if (!Net.up) return { text: T('No connection. Trying again') };
  if (Net.hostLost) return { text: T('Waiting for the phone of {0}', esc(r.seats.find(y => y.pid === r.host)?.name || '?')) };
  return x.off && !x.gone ? { text: T('{0} has lost the connection', esc(x.name)), help } : help ? { text: T('{0} is taking a while', esc(x.name)), help } : null;
}
function waitLine() { const el = net && screen === 'table' && !stepping && v.phase !== 'over' && !canAct() && !haunting() && $('.acts'); if (el) { const h = actions(); if (el.dataset.now !== h) { el.dataset.now = h; el.innerHTML = h; } } }
function sitDown(x, n) {
  epoch++; lesson = -1; sheetDone?.(-1); FX.clear(); fast = false; tally = null; run = {}; earned = []; plays = []; stepping = null; log = []; trace = []; say = ''; sel = null; busy = false; lastKey = '';
  net = true; at = n; me = Net.mine; s = x; s.players.forEach((p, i) => { p.human = i === me; }); v = s; screen = 'table';
  if (n || s.phase === 'over') { next(); return; }
  sfx('deal'); store.set('tune', (store.get('tune', -1) + 1) % 3); Sound.finale('start', 4.6);
  const fate = Net.room.seats.flatMap((y, i) => y.race < 0 ? [i] : []);
  if (fate.length) drawn1(fate); else next();
}
// A game without friends cannot run next to one with them.
function alone(go) { openSheet(`<h2>${T('Leave the room?')}</h2><p>${Net.host ? T('You are the host, so the room closes for everyone.') : T('A bot takes your seat if a game is going on.')}</p>`, [[T('Stay'), 'go'], [T('Leave the room')]]).then(i => { if (i === 1) { Net.leave(); window.HexwakeApp?.awake?.(false); go(); } else if (i === 0 && screen !== 'table') goBack(); }); }
const quit = () => alone(home);
function goBack() { if (!Net.room && !Net.restore()) { home(); return; } if (Net.state && Net.room.phase !== 'lobby') { if (!net) sitDown(Net.state, Net.count); } else showRoom(); }
const invitation = () => T('Play Hexwake with me! Room code: {0}', Net.room.code) + '\n' + T('Get the game: {0}', LATEST.replace('tag', 'download') + '/Hexwake.apk');

const linkLine = () => `<p class="link ${Net.up ? 'up' : ''}"><i></i>${Net.up ? T('Connected') : T('Connecting')}</p>`;
function friendRows(invite) {
  const all = Net.friends().map(f => ({ ...f, here: Net.isHere(f.id) })).filter(f => !invite || !Net.room.seats.some(x => x.pid === f.id)).sort((a, b) => b.here - a.here);
  return all.map(f => `<div class="seatrow pal ${f.here ? 'here' : ''}">${A.portrait(f.race)}<span><b>${esc(f.name)}</b><small>${f.here ? T('Has the game open') : T('Away')}${f.games ? '. ' + T('You won {0} of {1} together', f.wins, f.games) : ''}</small></span>${invite ? `<button class="chip" data-do="invite" data-id="${f.id}" ${asked.has(f.id) ? 'disabled' : ''}>${asked.has(f.id) ? T('Invited') : T('Invite')}</button>` : `<button class="x" data-do="unfriend" data-id="${f.id}" aria-label="${T('Remove {0}', esc(f.name))}">${ICON.cross}</button>`}</div>`).join('');
}
const asked = new Set();
function pals() { const el = $('#pals'); if (!el) return; el.innerHTML = friendRows() || `<p class="soft">${T('Everyone you share a room with is added here. After that you can invite them without a code.')}</p>`; $('.link').outerHTML = linkLine(); }
function showFriends() {
  epoch++; s = null; net = false; Net.wake(); Net.ping();
  page('friends', `${head(T('Play with friends'))}
    <h3>${T('Your name')}</h3><label class="find"><input id="myname" maxlength="12" autocomplete="off" placeholder="${T('So they know who you are')}" value="${esc(Net.me().name)}"></label>
    <h3>${T('Start a room')}</h3><p class="soft">${T('You get a short code. Your friends type it in on their phones.')}</p><button class="btn go" data-do="hostroom">${T('Host a room')}</button>
    <h3>${T('Join a room')}</h3><div class="join"><label class="find"><input id="code" maxlength="${CODE + 2}" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${T('Code')}" aria-label="${T('Room code')}"></label><button class="btn" data-do="joinroom">${T('Join')}</button></div>
    <h3>${T('Friends')}</h3><div class="seats" id="pals"></div>${linkLine()}<p class="soft">${T('Free, without an account. Everyone needs the same version of the game and a connection.')}</p>`, 'friends');
  pals();
}
function withName(go) {
  const n = $('#myname')?.value.trim() || Net.me().name;
  if (!n) { openSheet(`<h2>${T('What is your name?')}</h2><p>${T('Type it at the top, so your friends can see who you are.')}</p>`).then(() => $('#myname')?.focus()); return; }
  Net.setMe({ name: n.slice(0, 12) }); go();
}
function enterRoom(code) { withName(() => { lookedFor = Date.now(); asked.clear(); Net.join(code); showRoom(); }); }
function showRoom() {
  const r = Net.room; if (!r) { showFriends(); return; }
  if (screen !== 'room') { epoch++; s = null; net = false; Net.wake(); Net.ping(); }
  const letters = `<div class="code" aria-label="${T('Room code')}">${[...r.code].map(c => `<b>${c}</b>`).join('')}</div>`;
  if (r.phase === 'joining') {
    const long = Date.now() - lookedFor > 12000;
    draw(`${head(T('Room'))}${letters}<div class="waits seek"><span><b>${Net.up ? T('Looking for the room') : T('Connecting')}<i class="dots"><i></i><i></i><i></i></i></b></span></div>${long ? `<p class="soft mid1">${Net.up ? T('Nobody answers. Check the code, and ask the host to keep the game open.') : T('No way through to the internet. Check your connection.')}</p>` : ''}<div class="dock"><button class="btn" data-do="leaveroom">${T('Cancel')}</button></div>`); return;
  }
  const n = r.seats.length, o = r.opts, mine = Net.mine, host = Net.host, mode = modeOf(o), own = houseOf(o), life = k => E.maxLife(k, Math.max(2, n), mode === 'short', own && E.tidyHouse(own, n)), playing = r.phase === 'play' && !Net.over;
  const seat = (x, i) => { const own = i === mine, can = own || host && x.bot; return `<div class="seatrow ${x.off ? 'off' : ''} ${own ? 'own' : ''}"><button class="pic" ${can ? `data-do="roomrace" data-i="${i}"` : 'disabled'} aria-label="${T('Choose a race')}">${A.portrait(x.race)}</button>
    <span class="nm1"><b>${esc(x.name)}</b><small>${x.bot ? T('Bot') : x.off ? T('No connection') : x.pid === r.host ? own ? T('You, the host') : T('Host') : own ? T('You') : T('Here')}</small></span>${host && !own ? `<button class="x" data-do="kick" data-i="${i}" aria-label="${T('Remove {0}', esc(x.name))}">${ICON.cross}</button>` : '<span></span>'}
    <div class="duo"><${can ? `button class="which" data-do="roomrace" data-i="${i}"` : 'span class="which"'}><b>${x.race < 0 ? T('Random') : E.RACES[x.race].name}</b><small>${x.race < 0 ? T('A surprise') : T('{0} life', life(x.race))}</small></${can ? 'button' : 'span'}></div></div>`; };
  const friendsHere = friendRows(true);
  draw(`${head(T('Room'), `<button class="chip" data-do="leaveroom">${T('Leave')}</button>`)}${letters}
    <button class="btn ${n < 2 ? 'go' : ''}" data-do="share">${T('Send the code')}</button>${linkLine()}
    <h3>${T("Who's playing?")} <small>${n}/${SEATS}</small></h3><div class="seats">${r.seats.map(seat).join('')}</div>
    ${host && n < SEATS ? `<button class="more" data-do="addbot">+ ${T('Add a bot')}</button>` : ''}
    <p class="soft">${n < 2 ? T('Waiting for somebody to join. You can also add bots.') : n === 2 ? T('One on one: the cards that move seats or need a third player are left out of the deck.') : T('A full table: the whole deck is in play, with the cards that change seats and the turn order.')}</p>
    ${friendsHere ? `<h3>${T('Friends')}</h3><div class="seats">${friendsHere}</div>` : ''}
    ${host ? `${r.seats.some(x => x.bot) ? `<h3>${T('Bot skill')}</h3>${choice(o.level, LEVELS.map((l, i) => [i, l.name, l.text]), v => `data-do="roomset" data-k="level" data-v="${v}"`)}` : ''}
    ${lengthHTML(mode, n, v => `data-do="roomset" data-k="mode" data-v="${v}"`)}${own ? dialsHTML(own, n) : ''}
    <h3>${T('Extras')}</h3>${own ? '' : toggle(o.events !== false, T('Round events'), T('Every third round has its own rule'), 'data-do="roomset" data-k="events"')}${n > 2 ? toggle(o.ghosts !== false, T('Ghosts'), T('Fallen players keep haunting'), 'data-do="roomset" data-k="ghosts"') : ''}`
    : `<p class="soft">${[own ? T('Custom game') : o.short ? T('Short game') : T('Full game'), ...(!own && o.events !== false ? [T('Round events')] : []), ...(o.ghosts !== false && n > 2 ? [T('Ghosts')] : [])].join(', ')}</p>${own ? `<p class="soft">${houseLine(own, n)}</p>` : ''}`}
    <div class="dock">${host ? `<button class="btn go" data-do="deal" ${n < 2 || r.seats.some(x => x.off) ? 'disabled' : ''}>${T('Deal the cards')}</button>` : `<div class="waits"><span><b>${Net.hostLost ? T('Waiting for the phone of {0}', esc(r.seats.find(y => y.pid === r.host)?.name || '?')) : playing ? T('The cards are on their way') : T('Waiting for the host to deal')}<i class="dots"><i></i><i></i><i></i></i></b></span></div>`}</div>`);
}
// The room is told about every two seconds. It is only drawn again when something has changed.
let drawnRoom = '';
function draw(html) { if (screen === 'room' && drawnRoom === html) return; const y = screen === 'room' ? $('.page').scrollTop : 0; drawnRoom = html; page('room', html, 'setup room'); $('.page').scrollTop = y; }

const again = show => { const y = $('.page').scrollTop; show(); $('.page').scrollTop = y; };
const DO = {
  home, setup: showSetup, start, menu, quest: showQuest, plays: showPlays, feats, tunes,
  boss(d) { bossSheet(+d.k); },
  charm(d) {
    const q = quest(), k = +d.k, two = soul().vows[E.OATH] > 0;
    let on = [q.charm, two ? q.charm2 : -1].filter(c => c >= 0);
    on = on.includes(k) ? on.filter(c => c !== k) : [...on, k].slice(two ? -2 : -1);   // one too many puts the oldest back
    store.set('quest', { ...q, charm: on[0] ?? -1, charm2: on[1] ?? -1 }); again(charms);
  },
  night(d) { store.set('quest', { ...quest(), night: +d.n }); again(showQuest); },
  vows, secrets, charms,
  swear(d) { const x = soul(), k = +d.k, c = E.VOWS[k].cost[x.vows[k]]; if (!(c <= purse())) return; keepSoul({ vows: x.vows.map((r, i) => r + (i === k)) }); sfx('seal'); buzz(40); tallySoul().forEach(f => medal(f)); again(vows); },
  unswear() { openSheet(`<h2>${T('Choose again?')}</h2><p>${T('Every soul comes back. You lose nothing.')}</p>`, [[T('Take them back'), 'go'], [T('Back')]]).then(i => { if (i === 0) { keepSoul({ vows: E.VOWS.map(() => 0) }); store.set('quest', { ...quest(), charm2: -1 }); again(vows); } }); },
  secret(d) { const x = soul(), k = +d.k; keepSoul({ secret: x.secret === k ? -1 : k }); again(secrets); },
  hidden() {
    const c = E.SECRETS[s.players[me].secret], why = E.secretBlocked(s);
    const text = { used: T('You can play one arcana a round.'), still: T('Still Hall: nobody can play arcana this round.'), silence: T('Iron Silence: no arcana until the round ends.'), hex: T('There is no hex yet. Open the round with a spell first.'),
      blight: T('Blight stops your healing.'), whole: T('You have lost too little life for it.'), weak: T('You need more than {0} life to pay for it.', E.RULES.mirrorCost), own: T('You cast this hex yourself.'), mirrored: T('The hex already aims only at whoever cast it.'), awake: T('Your power is awake already.') }[why];
    openSheet(`<div class="secret-card"><img src="art/${c.pic}.webp" alt=""><small>${T('Hidden card, once in a fight')}</small><h2>${c.name}</h2><p>${c.text}</p></div><p class="soft">${why ? text : T('Your turn continues afterwards.')}</p>`, why ? [[T('Close'), 'go']] : [[T('Play it'), 'go'], [T('Save it')]]).then(i => { if (i === 0 && !why && canAct()) perform({ type: 'secret' }); });
  },
  step() { stepping?.(); },
  dark() { openSheet((E.darkness(v) ? darkRow(darkText(v), T('Round {0}, now', v.round), true) : '') + darkSoon(v) + `<p class="soft">${T('It grows darker after every {0} rounds, so a full game cannot go on forever.', E.rule(v, 'darkEvery') || E.RULES.darkEvery)}</p>`); },
  event() { openSheet(eventHTML(v.event >= 0 ? `<b>${E.EVENTS[v.event].name}.</b> ${E.EVENTS[v.event].text}` : '', v)); },
  strand(d) { const c = v.chain[d.k]; if (!c) return; const x = plays.findLast(y => y.card === c.card && y.by === c.by); cardSheet(c.card, x?.line ?? esc(named(v.players[c.by].name)), [[T('Everything this round')]]).then(i => { if (i === 1) showPlays(); }); }, results, rules: () => rules('home'),
  resume() { if (net && s) { v = s; busy = false; say = ''; screen = 'table'; next(); return; } const g = store.get('game', null); g ? resume(g) : home(); },
  ready() { me = s.turn; busy = false; screen = 'table'; render(); },
  log() { openSheet(`<h2>${T('What happened')}</h2><ul class="notes">${[...log].reverse().map(x => `<li>${x}</li>`).join('')}</ul>`); },
  play() { if (sel !== null) perform(act(sel)); },
  dir(d) { if (sel !== null) perform(act(sel, { dir: +d.dir })); },
  pass() { perform({ type: 'pass' }); },
  swap() { if (canSwap()) perform({ type: 'swap', card: sel }); },
  update(d) { if (updating[0] === 'failed' && !d?.again) whyFailed(); else window.HexwakeApp?.update(); },
  zoom() { if (sel !== null) openSheet(bigCard(sel, E.isSpell(sel) ? E.powerOf(v.players[me], E.CARDS[sel]) : 0)); },
  guard() { if (sel !== null) perform({ type: 'pass', guard: sel }); },
  unaim() { aiming = false; render(); },
  power() {
    const w = E.POWERS[s.players[me].race];
    openSheet(`<div class="who">${face(s.players[me])}<div><h2>${w.name}</h2>${T('Once a game')}</div></div><p>${w.text}</p><p>${T('You also heal {0}. Your turn continues afterwards.', E.RULES.awakenHeal + E.RULES.vowHeal * E.rank(s.players[me], E.BLOOD))}</p>`, [[T('Use it now'), 'go'], [T('Save it')]]).then(i => {
      if (i !== 0 || !canAct()) return;
      if (w.target) { aiming = true; sel = null; render(); } else perform({ type: 'power' });
    });
  },
  skip() { if (net) { const x = Net.state; if (x?.phase === 'over') sitDown(x, Net.count); return; } fast = true; epoch++; while (s.phase !== 'over') { const was = clone(s), a = LEVELS[1].move(s), ev = E.apply(s, a); count(ev); note(was, a, ev); log.push(...ev.map(describe)); } v = s; busy = false; next(); },
  events() { setup.events = setup.events === false; keep(); },
  length(d) { setup.short = d.v === 'short'; setup.custom = d.v === 'custom'; if (setup.custom) setup.house ||= {}; keep(); },
  houseflag(d) { changeHouse((h, n) => { const o = { ...h }; if (E.tidyHouse(h, n)[d.k]) o[d.k] = false; else delete o[d.k]; return o; }); },
  usual() { changeHouse(() => ({})); },
  kind(d) { setup.seats[d.i].human = !!d.v; keep(); },
  drop(d) { setup.seats.splice(+d.i, 1); keep(); },
  add() { const used = setup.seats.map(x => x.race), names = setup.seats.map(x => x.name); setup.seats.push({ name: BOTS.find(b => !names.includes(b)) || T('Mage'), race: [0, 1, 2, 3, 4, 5].find(r => !used.includes(r)) ?? 0, human: false }); keep(); },
  race(d) { const x = setup.seats[d.i]; pickRace(x.race, k => lifeIn(setup, setup.seats.length, k), true).then(r => { if (r !== undefined) { x.race = r; keep(); } }); },
  hero() { pickRace(quest().race).then(r => { if (r !== undefined) { const y = $('.page').scrollTop; store.set('quest', { ...quest(), race: r }); showQuest(); $('.page').scrollTop = y; } }); },
  settings, lessons, cards, friends: showFriends, back: goBack,
  hostroom() { withName(() => { asked.clear(); Net.hostRoom({ level: setup.level, house: houseOf(setup), short: !!setup.short, events: setup.events !== false, ghosts: setup.ghosts !== false }); showRoom(); }); },
  joinroom() { const c = tidyCode($('#code').value); if (c.length < CODE) { openSheet(`<h2>${T('Room code')}</h2><p>${T('A code has {0} letters and digits. The host sees it at the top of their screen.', CODE)}</p>`).then(() => $('#code')?.focus()); return; } enterRoom(c); },
  leaveroom() { if (Net.room?.phase === 'joining') { Net.leave(true); showFriends(); } else alone(showFriends); },
  share() {
    const text = invitation(), app = window.HexwakeApp;
    if (app?.share) app.share(text); else if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text).then(() => openSheet(`<h2>${T('Copied')}</h2><p>${T('Paste it into a message to your friends.')}</p>`), () => {});
  },
  invite(d) { Net.invite(d.id); asked.add(d.id); showRoom(); setTimeout(() => { asked.delete(d.id); if (screen === 'room') showRoom(); }, 15000); },
  unfriend(d) { const f = Net.friends().find(x => x.id === d.id); openSheet(`<h2>${T('Remove {0}', esc(f.name))}?</h2><p>${T('They come back to the list when you share a room again.')}</p>`, [[T('Keep'), 'go'], [T('Remove')]]).then(i => { if (i === 1) Net.unfriend(d.id); }); },
  addbot() { Net.edit(r => { const names = r.seats.map(x => x.name), used = r.seats.map(x => x.race); r.seats.push({ bot: true, name: BOTS.find(b => !names.includes(b)) || T('Mage'), race: [0, 1, 2, 3, 4, 5].find(k => !used.includes(k)) ?? 0 }); }); },
  kick(d) { Net.edit(() => {}); Net.kick(+d.i); },
  roomset(d) { Net.edit(r => { const o = r.opts; if (d.k === 'level') o.level = +d.v; else if (d.k === 'mode') { o.short = d.v === 'short'; o.house = d.v === 'custom' ? o.house || setup.house || {} : null; } else o[d.k] = o[d.k] === false; }); },
  roomrace(d) { const i = +d.i, x = Net.room.seats[i], n = Math.max(2, Net.room.seats.length); pickRace(x.race, k => lifeIn(Net.room?.opts || {}, n, k), true).then(k => { if (k === undefined || !Net.room) return; if (i === Net.mine) Net.setMe({ race: k }); else Net.edit(r => { r.seats[i].race = k; }); }); },
  deal() { Net.start(); },
  standin() { if (trouble1()?.help) { Net.standIn(v.turn); waitLine(); } },
  filter(d) {
    const f = filter, n = +d.v;
    if (d.k === 'type') filter = { ...none(), q: f.q, type: d.v, ...(['all', 'spell', 'twin'].includes(d.v) ? { els: f.els, forms: f.forms } : {}) };
    else if (d.k === 'use') f.use = f.use === d.v ? '' : d.v;
    else f[d.k] = f[d.k].includes(n) ? f[d.k].filter(x => x !== n) : [...f[d.k], n];
    refilter();
  },
  unfilter() { filter = none(); $('#find').value = ''; refilter(); },
  widen() { filter = { ...none(), q: filter.q }; refilter(); },
  history: games, past(d) { showGame(+d.i); }, which1(d) { gameKind = d.v; gameEnd = ''; games(); }, ended(d) { gameEnd = !d.set && gameEnd === d.v ? '' : d.v; games(); }, turnto(d) { $('#r-' + d.r)?.scrollIntoView({ behavior: 'smooth' }); }, bare(d) { cardSheet(+d.c); },
  gametab(d) { showGame(replay.i, d.v, replay.k); $('.page').scrollTop = 0; }, watch(d) { showGame(replay.i, 'replay', +d.k); $('.page').scrollTop = 0; }, stepby(d) { stepTo(replay.k + +d.by); }, handof(d) { replay.who = replay.who === +d.w ? -1 : +d.w; stepTo(replay.k); },
  large() { setup.large = !setup.large; store.set('setup', setup); cards(); },
  look(d) { look = shown.indexOf(+d.id); openSheet(lookHTML()); },
  chapter(d) { $('#ch-' + d.i).scrollIntoView({ behavior: 'smooth' }); },
  top() { $('.page').scrollTo({ top: 0, behavior: 'smooth' }); },
  teach: () => teach(0),
  rest() { perform({ type: 'rest' }); },
  ghosts() { setup.ghosts = setup.ghosts === false; keep(); },
  level(d) { setup.level = +d.i; keep(); },
};
const lifeIn = (o, n, k) => { const h = houseOf(o); return E.maxLife(k, n, modeOf(o) === 'short', h && E.tidyHouse(h, n)); };
function changeHouse(f) {
  if (screen === 'room') Net.edit(r => { r.opts.house = f(r.opts.house || {}, r.seats.length); setup.house = r.opts.house; store.set('setup', setup); });
  else { setup.house = f(setup.house || {}, setup.seats.length); keep(); }
}
function keep() { store.set('setup', setup); const y = $('.page')?.scrollTop; showSetup(); $('.page').scrollTop = y; }

app.addEventListener('click', e => {
  const t = e.target.closest('[data-do],[data-card],[data-seat]');
  // A tap on nothing in particular puts the selected card back.
  if (!t && sheet.hidden && screen === 'table' && !e.target.closest('button') && (sel !== null || aiming)) { sel = null; aiming = false; render(); return; }
  if (!t || t.disabled || !sheet.hidden) return;
  // A second tap can reach a button that is about to disappear.
  if (['play', 'dir', 'pass', 'swap', 'rest', 'guard', 'power', 'unaim'].includes(t.dataset.do) && !canAct() && !haunting()) return;
  if (t.dataset.do) { if (!['play', 'dir', 'pass', 'guard', 'power', 'start'].includes(t.dataset.do)) sfx('tap', { vol: .8 }); DO[t.dataset.do](t.dataset); return; }
  if (t.dataset.card !== undefined) { const id = +t.dataset.card; sfx('pick');
    if (resting()) { openSheet(bigCard(id, E.isSpell(id) ? E.powerOf(v.players[me], E.CARDS[id]) : 0)); return; }   // not your turn: just have a look
    sel = sel === id ? null : id;   // a second tap puts it back
    aiming = false; render(); return; }
  const i = +t.dataset.seat;
  if (aiming) { if (E.isLegal(s, { type: 'power', target: i })) perform({ type: 'power', target: i }); return; }
  if (haunting() && E.isLegal(s, { type: 'haunt', target: i })) { perform({ type: 'haunt', target: i }); return; }
  if (canAct() && sel !== null && usable(sel) && needsTarget(sel) && E.isLegal(s, act(sel, { target: i }))) perform(act(sel, { target: i }));
  else seatInfo(i);
});
app.addEventListener('change', e => {
  const d = e.target.dataset;
  if (e.target.id === 'myname') Net.setMe({ name: e.target.value.trim().slice(0, 12) });
  if (d.dial) { changeHouse((h, n) => setHouse(h, n, d.dial, +e.target.value)); sfx('pick'); return; }
  if (d.name !== undefined) { setup.seats[d.name].name = e.target.value; store.set('setup', setup); }
});
app.addEventListener('click', e => { const c = e.target.closest('.lives'); if (c && replay.g) { const b = c.getBoundingClientRect(); stepTo(Math.round(((e.clientX - b.x) / b.width * 320 - 8) / 304 * replay.g.x.length) - 1); } });
addEventListener('keydown', e => { if (screen === 'pastgame' && e.target.id !== 'scrub' && ['ArrowLeft', 'ArrowRight'].includes(e.key)) stepTo(replay.k + (e.key === 'ArrowLeft' ? -1 : 1)); });
app.addEventListener('input', e => {
  const k = e.target.dataset.dial; if (k) { const d = dialOf(k), v = +e.target.value, now = d.never && v > d.max ? 0 : v; e.target.style.setProperty('--p', `${((v - d.min) / (lastOf(d) - d.min) * 100).toFixed(1)}%`); e.target.closest('.dial').querySelector('output').textContent = sayDial(k, now); return; }
  if (e.target.id === 'scrub') { stepTo(+e.target.value); return; } if (e.target.id === 'find') { filter.q = e.target.value.trim(); refilter(false); }
});
// Android back button. Returns true when the game handled it.
window.hexwakeBack = () => {
  if (!sheet.hidden) { const b = sheet.querySelectorAll('[data-sheet]'); if (b.length && s?.phase !== 'over') sheetDone?.(0); return true; }
  if (screen === 'home') return false;
  if (screen === 'table') { menu(); return true; }
  const back = app.querySelector('.bar .round');
  back ? back.click() : home();
  return true;
};
// If something in the game itself goes wrong, the table is set again from the last saved move, so nobody is left looking at a stuck game.
let mended = 0;
function mend(e) {
  store.set('fault', String(e?.stack || e).slice(0, 400));
  if (net || lesson >= 0 || screen !== 'table' || Date.now() - mended < 5000) return;
  mended = Date.now(); const g = store.get('game', null); sheetDone?.(-1); if (g) resume(g); else home();
}
addEventListener('error', e => e.error && mend(e.error)); addEventListener('unhandledrejection', e => mend(e.reason));
// The app says so when Android closed the game, and why. `away` means it happened out of sight, so the game just goes on.
function stopped() {
  const q = new URLSearchParams(location.search), why = q.get('stopped'), g = store.get('game', null), ok = g && g.s.v === 3; if (!why) return;
  history.replaceState(null, '', `?v=${VERSION}`);   // say it only once
  if (why === 'away') { if (ok && !Net.saved()) resume(g); return; }
  openSheet(`<div class="stopped"><h2>${T('The game stopped')}</h2><p>${why === 'memory' ? T('The phone ran out of memory.') : why === 'frozen' ? T('The game stopped answering.') : T('A part of Android that draws the game failed.')} ${ok ? T('Your game is saved up to the last move.') : ''}</p>${liteRow()}<p class="soft">${T('If this happens again, send a picture of this window.')}<br>${esc(q.get('detail') || why)}</p></div>`, ok ? [[T('Continue your game'), 'go'], [T('Main menu')]] : [[T('Close'), 'go']]).then(i => { if (ok && i === 0) resume(g); });
}
document.documentElement.lang = lang;
catchUp(); Sound.setup(musicLevel(), setup.sound); window.hexwakeHide = x => { Sound.hide(x); if (!x) Net.show(); };
addEventListener('online', () => Net.show());
if (Net.friends().length) { Net.wake(); setTimeout(Net.ping, 2500); }   // so that friends can reach you
dress(); home(); stopped();
A.preload(); FX.preload();
