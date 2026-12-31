// Hexwake rules engine. Pure game logic: no DOM, no timers, state is plain JSON.
// Every tunable number lives in RULES or RACES so balance changes stay in one place.

export const RULES = {
  life: { 2: 30, 3: 34, 4: 38, 5: 40 },   // bigger tables hit harder, so everyone starts tougher
  hand: 5,           // everyone draws back up to this at the end of their turn
  swapCost: 2,       // life paid to swap a card when passing; the card is also shown
  openBonus: 2,      // an opening spell starts at card power + this
  neutralGain: 1,    // weaving in an unrelated element
  strands: 7,        // the 7th strand can't be answered
  stormRound: 6,     // from this round on, openings gain +1 per round
  exposed: 4,        // extra harm or healing from the element you're exposed to
  umbralHeal: 1,
  dawnHeal: 5,
  burn: 2,
  drain: 2,
  scatter: 2,
  fizzleHeal: 3,
  windBase: 3, priceHeal: 6, priceGrow: 3, bloom: 3, bloomRounds: 4, phoenix: 5,
};

export const ELEMENTS = [
  { id: 'fire', name: 'Fire', opposite: 1 },
  { id: 'water', name: 'Water', opposite: 0 },
  { id: 'earth', name: 'Earth', opposite: 3 },
  { id: 'air', name: 'Air', opposite: 2 },
  { id: 'light', name: 'Light', opposite: 5 },
  { id: 'shadow', name: 'Shadow', opposite: 4 },
];
export const FIRE = 0, WATER = 1, EARTH = 2, AIR = 3, LIGHT = 4, SHADOW = 5;

export const FORMS = [
  { id: 'bolt', name: 'Bolt', text: 'Aim the hex at any one player.' },
  { id: 'nova', name: 'Nova', text: 'The hex now hits everyone except you.' },
  { id: 'shift', name: 'Shift', text: 'Slide every target one seat left or right.' },
  { id: 'swell', name: 'Swell', text: 'This card changes the number by double.' },
  { id: 'invert', name: 'Invert', text: 'Harm becomes healing. Healing becomes harm.' },
  { id: 'brand', name: 'Brand', text: 'Tie an affliction to the hex.' },
];
export const BOLT = 0, NOVA = 1, SHIFT = 2, SWELL = 3, INVERT = 4, BRAND = 5;

export const BRANDS = [
  { name: 'Burn', text: `Victims lose ${RULES.burn} more life when the next round starts.` },
  { name: 'Chill', text: 'Victims hold 1 card fewer all next round.' },
  { name: 'Root', text: 'Victims miss their first reply next round.' },
  { name: 'Scatter', text: `Victims discard ${RULES.scatter} random cards and refill only after their next turn.` },
  { name: 'Dazzle', text: 'Victims play next round with their hand face up.' },
  { name: 'Drain', text: `The last weaver heals ${RULES.drain} for each victim.` },
];

const NAMES = [
  ['Cinder Lance', 'Wildfire', 'Leaping Ember', 'Bellows', 'Phoenix Turn', 'Searing Mark'],
  ['Riptide Spear', 'Flood', 'Crosscurrent', 'High Tide', 'Still Water', 'Frostbite'],
  ['Stone Javelin', 'Landslide', 'Fault Line', 'Mountain Heart', 'Turned Soil', 'Grasping Root'],
  ['Skylance', 'Tempest', 'Weathervane', 'Gathering Gale', 'Updraft', 'Scattering Wind'],
  ['Sunspear', 'Daybreak', 'Prism', 'Zenith', 'Absolution', 'Blinding Seal'],
  ['Night Needle', 'Eclipse', 'Long Shadow', 'Deepening Dark', 'Dark Bargain', 'Leech Sigil'],
];

// One shared deck of 92 cards.
// 72 spells: 6 elements x 6 forms x 2 copies. The copies differ by 2 power (1-5).
export const CARDS = [];
for (let el = 0; el < 6; el++) for (let form = 0; form < 6; form++) for (let c = 0; c < 2; c++) {
  CARDS.push({ id: CARDS.length, el, form, power: 1 + ((el + form) % 3) + c * 2, name: NAMES[el][form] });
}

// 20 arcana: 10 skills x 2 copies, shuffled into the same deck. Rites work at once.
// Seals wait face down until something sets them off.
export const ARCANA = [
  { id: 'wind', name: 'Second Wind', kind: 'rite', group: 'heal',
    text: `Heal ${RULES.windBase}, plus 1 for each strand on the hex.` },
  { id: 'price', name: 'Blood Price', kind: 'rite', group: 'heal', needsHex: true,
    text: `Heal ${RULES.priceHeal}. The hex grows by ${RULES.priceGrow}.` },
  { id: 'bloom', name: 'Slow Bloom', kind: 'rite', group: 'heal',
    text: `Heal ${RULES.bloom} at the start of each of the next ${RULES.bloomRounds} rounds. Ends if a hex harms you.` },
  { id: 'phoenix', name: 'Phoenix Seal', kind: 'seal', group: 'guard',
    text: `When you would fall, stand back up with ${RULES.phoenix} life.` },
  { id: 'mirror', name: 'Mirror Skin', kind: 'seal', group: 'guard',
    text: 'When a hex harms you, half of it strikes the last weaver instead.' },
  { id: 'blight', name: 'Blight', kind: 'rite', group: 'antiheal', target: true,
    text: 'Choose a rival. They cannot heal by any means until the end of next round, and their Bloom withers.' },
  { id: 'thief', name: 'Stolen Grace', kind: 'seal', group: 'antiheal',
    text: 'When a hex would heal a rival, you take that healing and they get none.' },
  { id: 'cup', name: 'Poisoned Cup', kind: 'seal', group: 'antiheal',
    text: 'When a hex would heal a rival, it harms them for half as much instead.' },
  { id: 'bond', name: 'Blood Bond', kind: 'rite', group: 'trick', target: true,
    text: 'Choose a rival. This round, whatever life the hex takes from you it takes from them too.' },
  { id: 'hush', name: 'Hush', kind: 'rite', group: 'trick',
    text: "Break every rival's seal. Heal 2 for each one broken." },
];
export const WIND = 0, PRICE = 1, BLOOM = 2, PHOENIX = 3, MIRROR = 4, BLIGHT = 5, THIEF = 6, CUP = 7, BOND = 8, HUSH = 9;
for (let k = 0; k < ARCANA.length; k++) for (let c = 0; c < 2; c++) CARDS.push({ id: CARDS.length, arcana: k, name: ARCANA[k].name });
export const isSpell = id => CARDS[id].arcana === undefined;

export const RACES = [
  { id: 'emberkin', name: 'Emberkin', el: FIRE, life: 2,
    boon: 'You start with 2 more life, and your Fire cards have +2 power.', flaw: 'Water harms you for 1 more.' },
  { id: 'tidefolk', name: 'Tidefolk', el: WATER, life: -3,
    boon: 'You hold 6 cards.', flaw: 'You start with 3 less life, and Air harms you for 2 more.' },
  { id: 'stoneborn', name: 'Stoneborn', el: EARTH, life: -2,
    boon: 'Spells harm you for 1 less.', flaw: 'You start with 2 less life, and can never swap a card.' },
  { id: 'galewing', name: 'Galewing', el: AIR, life: -9,
    boon: 'Your Shift cards match any hex.', flaw: 'You start with 9 less life.' },
  { id: 'dawnsworn', name: 'Dawnsworn', el: LIGHT, life: 3,
    boon: `You start with 3 more life, and healing spells give you ${RULES.dawnHeal} more.`, flaw: 'Shadow harms you for 1 more.' },
  { id: 'umbral', name: 'Umbral', el: SHADOW, life: 0,
    boon: `Heal ${RULES.umbralHeal} when the hex lands harm and yours was the last strand.`, flaw: 'Healing spells heal you for half.' },
];
const EMBER = 0, TIDE = 1, STONE = 2, GALE = 3, DAWN = 4, UMBRAL = 5;

// --- randomness: seed is part of the state so games can be saved and replayed
export function rand(s) {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function shuffle(s, a) {
  for (let i = a.length - 1; i > 0; i--) { const j = (rand(s) * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const maxLife = (race, seats) => RULES.life[seats] + RACES[race].life;
export const handSize = p => RULES.hand + (p.race === TIDE ? 1 : 0) - p.chill;
export const sealOf = p => p.seal < 0 ? -1 : CARDS[p.seal].arcana;
export const powerOf = (p, card) => card.power + (p.race === EMBER && card.el === FIRE ? 2 : 0);

export function newGame(seats, seed, { ghosts = false } = {}) {
  const s = {
    v: 1, rng: seed | 0, round: 0, leader: 0, turn: 0, phase: 'open', passes: 0, spell: null,
    deck: [], discard: [], chain: [], winner: -1, ghosts, haunts: [],
    players: seats.map(x => ({
      name: x.name, race: x.race, human: !!x.human, max: maxLife(x.race, seats.length), life: maxLife(x.race, seats.length), hand: [], alive: true,
      omen: null, burn: 0, chill: 0, rooted: false, dazzled: false,
      chillNext: 0, rootNext: false, dazzleNext: false,
      used: false, seal: -1, bloom: 0, blight: 0, bond: -1,
    })),
  };
  s.deck = shuffle(s, CARDS.map(c => c.id));
  for (const p of s.players) refill(s, p);
  s.leader = (rand(s) * seats.length) | 0;
  startRound(s, []);
  return s;
}

export function refill(s, p) {
  while (p.hand.length < handSize(p)) {
    if (!s.deck.length) { if (!s.discard.length) break; s.deck = shuffle(s, s.discard); s.discard = []; }
    p.hand.push(s.deck.pop());
  }
}

// All healing goes through here so Blight and the life cap always apply.
function mend(s, i, n) {
  const p = s.players[i];
  if (p.blight || !p.alive) return 0;
  const was = p.life;
  p.life = Math.min(p.max, p.life + n);
  return p.life - was;
}

export function nextSeat(s, i, dir = 1) {
  const n = s.players.length;
  do i = (i + dir + n) % n; while (!s.players[i].alive);
  return i;
}
export const living = s => s.players.map((p, i) => i).filter(i => s.players[i].alive);
export const stormBonus = round => Math.max(0, round - RULES.stormRound + 1);

function startRound(s, ev) {
  s.round++; s.phase = 'open'; s.spell = null; s.passes = 0; s.chain = []; s.turn = s.leader;
  const order = [s.leader];
  for (let i = nextSeat(s, s.leader); i !== s.leader; i = nextSeat(s, i)) order.push(i);
  const els = shuffle(s, [0, 1, 2, 3, 4, 5]);
  order.forEach((i, k) => {
    const p = s.players[i];
    p.haunted = false;
    p.omen = { kind: k % 2 ? 'exposed' : 'warded', el: els[k] };
    p.used = false; p.bond = -1;
    p.rooted = p.rootNext; p.dazzled = p.dazzleNext; p.chill = Math.min(2, p.chillNext);
    p.rootNext = p.dazzleNext = false; p.chillNext = 0;
    if (p.burn) {
      const lost = Math.min(p.burn, p.life - 1);   // burn never finishes anyone
      p.life -= lost; p.burn = 0;
      if (lost) ev.push({ t: 'burn', p: i, n: lost });
    }
    if (p.bloom) { p.bloom--; const n = mend(s, i, RULES.bloom); if (n) ev.push({ t: 'bloom', p: i, n }); }
  });
  const lead = s.players[s.leader];
  // A leader must be able to open: a hand with no spell in it is replaced.
  while (!lead.hand.some(isSpell)) { s.discard.push(...lead.hand); lead.hand = []; refill(s, lead); }
  ev.push({ t: 'round', n: s.round, leader: s.leader });
  // Fallen players act first: each may flip one living player's omen.
  s.haunts = s.ghosts ? s.players.map((p, i) => i).filter(i => !s.players[i].alive) : [];
  if (s.haunts.length) { s.phase = 'haunt'; s.turn = s.haunts[0]; }
}

export function matches(s, i, cardId) {
  const c = CARDS[cardId];
  if (c.arcana !== undefined) return false;
  if (!s.spell) return true;
  return c.el === s.spell.el || c.form === s.spell.form || (c.form === SHIFT && s.players[i].race === GALE);
}

// What element relation a card has with the live hex: fuel, quench or neutral.
export function relation(spell, card) {
  return card.el === spell.el ? 'fuel' : ELEMENTS[spell.el].opposite === card.el ? 'quench' : 'neutral';
}

// Pure: the hex that would exist after player i plays this action.
export function weave(s, i, a) {
  const c = CARDS[a.card], pw = powerOf(s.players[i], c), k = c.form === SWELL ? 2 : 1, old = s.spell;
  let amt, heal, targets, brands;
  if (!old) {
    amt = pw * k + RULES.openBonus + stormBonus(s.round);
    heal = false; brands = []; targets = [c.form === INVERT ? i : nextSeat(s, i)];
  } else {
    const r = relation(old, c);
    amt = Math.max(0, old.amt + k * (r === 'fuel' ? pw : r === 'quench' ? -pw : RULES.neutralGain));
    heal = old.heal; targets = old.targets; brands = old.brands;
  }
  if (c.form === BOLT) targets = [a.target];
  else if (c.form === NOVA) targets = living(s).filter(x => x !== i);
  else if (c.form === SHIFT) targets = targets.map(x => nextSeat(s, x, a.dir)).sort((x, y) => x - y);
  else if (c.form === INVERT) heal = !heal;
  else if (c.form === BRAND) brands = [...brands, c.el];
  return { el: c.el, form: c.form, amt, heal, targets, brands, last: i, strands: (old ? old.strands : 0) + 1 };
}

// Pure: signed life change for player i if this hex landed now (before life caps).
export function impact(s, spell, i) {
  if (!spell.targets.includes(i) || spell.amt <= 0) return 0;
  const p = s.players[i], o = p.omen;
  if (o && o.kind === 'warded' && o.el === spell.el) return 0;
  let n = spell.amt + (o && o.kind === 'exposed' && o.el === spell.el ? RULES.exposed : 0);
  if (spell.heal) {
    if (p.race === DAWN) n += RULES.dawnHeal;
    if (p.race === UMBRAL) n = Math.floor(n / 2);
    return n;
  }
  if (p.race === EMBER && spell.el === WATER) n += 1;
  if (p.race === TIDE && spell.el === AIR) n += 2;
  if (p.race === DAWN && spell.el === SHADOW) n += 1;
  if (p.race === STONE) n -= 1;
  return -Math.max(0, n);
}

export function legalActions(s) {
  const i = s.turn, p = s.players[i], out = [], seen = new Set();
  if (s.phase === 'over') return out;
  if (s.phase === 'haunt') return [{ type: 'rest' }, ...living(s).filter(t => !s.players[t].haunted).map(target => ({ type: 'haunt', target }))];
  if (!p.used) for (const card of p.hand) {
    const k = CARDS[card].arcana;
    if (k === undefined || seen.has('a' + k)) continue;
    seen.add('a' + k);
    if (ARCANA[k].target) { for (const t of living(s)) if (t !== i) out.push({ type: 'arcana', card, target: t }); }
    else if (isLegal(s, { type: 'arcana', card })) out.push({ type: 'arcana', card });
  }
  for (const id of p.hand) {
    if (!matches(s, i, id)) continue;
    const c = CARDS[id], key = c.el * 100 + c.form * 10 + c.power;
    if (seen.has(key)) continue;
    seen.add(key);
    if (c.form === BOLT) for (const t of living(s)) out.push({ type: 'cast', card: id, target: t });
    else if (c.form === SHIFT) for (const dir of [1, -1]) out.push({ type: 'cast', card: id, dir });
    else out.push({ type: 'cast', card: id });
  }
  if (s.phase === 'weave') out.push({ type: 'pass' });
  return out;
}

export function isLegal(s, a) {
  if (s.phase === 'over') return false;
  if (a.type === 'rest') return s.phase === 'haunt';
  if (a.type === 'haunt') { const q = s.players[a.target]; return s.phase === 'haunt' && !!q?.alive && !q.haunted; }
  if (s.phase === 'haunt') return false;
  const p = s.players[s.turn], c = CARDS[a.card];
  if (a.type === 'pass') return s.phase === 'weave' && (a.swap === undefined || (p.race !== STONE && p.life > RULES.swapCost && p.hand.includes(a.swap)));
  if (a.type === 'arcana') {
    const k = c && ARCANA[c.arcana];
    if (!k || p.used || !p.hand.includes(a.card)) return false;
    if (k.kind === 'seal' && p.seal >= 0) return false;
    if (k.needsHex && !s.spell) return false;
    return !k.target || (a.target !== s.turn && !!s.players[a.target]?.alive);
  }
  if (!c || !p.hand.includes(a.card) || !matches(s, s.turn, a.card)) return false;
  if (c.form === BOLT) return Number.isInteger(a.target) && !!s.players[a.target]?.alive;
  if (c.form === SHIFT) return a.dir === 1 || a.dir === -1;
  return true;
}

// Mutates s, returns the list of things that happened (for animation and the log).
export function apply(s, a) {
  if (!isLegal(s, a)) throw new Error('Illegal action ' + JSON.stringify(a));
  const ev = [], i = s.turn, p = s.players[i];
  if (s.phase === 'haunt') {
    if (a.type === 'haunt') {
      const q = s.players[a.target];
      q.omen = { kind: q.omen.kind === 'warded' ? 'exposed' : 'warded', el: q.omen.el };
      q.haunted = true;
      ev.push({ t: 'haunt', p: i, target: a.target, kind: q.omen.kind, el: q.omen.el });
    }
    s.haunts.shift();
    if (s.haunts.length) s.turn = s.haunts[0]; else { s.phase = 'open'; s.turn = s.leader; }
    return ev;
  }
  if (a.type === 'arcana') { playArcana(s, i, a, ev); return ev; }   // your turn continues
  if (a.type === 'cast') {
    const c = CARDS[a.card], before = s.spell, rel = before ? relation(before, c) : 'open';
    s.spell = weave(s, i, a);
    p.hand.splice(p.hand.indexOf(a.card), 1);
    s.discard.push(a.card);
    s.chain.push({ card: a.card, by: i });
    s.phase = 'weave'; s.passes = 0;
    ev.push({ t: 'cast', p: i, card: a.card, rel, from: before ? before.amt : 0, to: s.spell.amt, dir: a.dir });
    refill(s, p);
    if (s.spell.amt === 0) {
      ev.push({ t: 'fizzle', p: i, n: mend(s, i, RULES.fizzleHeal) });
      endRound(s, ev);
      return ev;
    }
    if (s.spell.strands >= RULES.strands) { land(s, ev); return ev; }
  } else {
    s.passes++;
    if (a.swap !== undefined) { p.hand.splice(p.hand.indexOf(a.swap), 1); s.discard.push(a.swap); p.life -= RULES.swapCost; }
    refill(s, p);
    ev.push({ t: 'pass', p: i, swap: a.swap });
  }
  advance(s, ev);
  return ev;
}

function playArcana(s, i, a, ev) {
  const p = s.players[i], id = CARDS[a.card].arcana;
  p.hand.splice(p.hand.indexOf(a.card), 1);
  p.used = true;
  const e = { t: 'arcana', p: i, id, target: a.target, n: 0 };
  ev.push(e);
  if (ARCANA[id].kind === 'seal') { p.seal = a.card; return; }
  s.discard.push(a.card);
  if (id === WIND) e.n = mend(s, i, RULES.windBase + (s.spell ? s.spell.strands : 0));
  else if (id === PRICE) { e.n = mend(s, i, RULES.priceHeal); s.spell = { ...s.spell, amt: s.spell.amt + RULES.priceGrow }; }
  else if (id === BLOOM) p.bloom = RULES.bloomRounds;
  else if (id === BLIGHT) { s.players[a.target].blight = 2; s.players[a.target].bloom = 0; }
  else if (id === BOND) p.bond = a.target;
  else if (id === HUSH) {
    let broken = 0;
    s.players.forEach((q, j) => { if (j !== i && q.seal >= 0) { broken++; ev.push({ t: 'broken', p: j, id: sealOf(q) }); s.discard.push(q.seal); q.seal = -1; } });
    e.n = mend(s, i, broken * 2);
  }
}

function spendSeal(s, i, ev, victim) {
  const p = s.players[i], id = sealOf(p);
  s.discard.push(p.seal); p.seal = -1;
  ev.push({ t: 'seal', p: i, id, victim });
}

function advance(s, ev) {
  for (;;) {
    if (s.passes >= living(s).length - 1) { land(s, ev); return; }
    s.turn = nextSeat(s, s.turn);
    const p = s.players[s.turn];
    if (!p.rooted) return;
    p.rooted = false; s.passes++;
    ev.push({ t: 'rooted', p: s.turn });
  }
}

function land(s, ev) {
  const sp = s.spell, last = s.players[sp.last], alive = living(s);
  const change = s.players.map(() => 0), seals = [];
  // Seals answer in seat order, starting with the last weaver.
  const order = [sp.last];
  for (let i = nextSeat(s, sp.last); i !== sp.last; i = nextSeat(s, i)) order.push(i);
  const struck = sp.targets.map(i => ({ p: i, raw: impact(s, sp, i) }));
  if (sp.heal) {
    // The biggest healing draws the first seal. One seal answers one player's healing.
    for (const h of struck.slice().sort((x, y) => y.raw - x.raw)) {
      if (h.raw <= 0 || s.players[h.p].blight) continue;
      const i = order.find(j => j !== h.p && (sealOf(s.players[j]) === THIEF || sealOf(s.players[j]) === CUP));
      if (i === undefined) { change[h.p] += h.raw; s.players[h.p].burn = 0; continue; }
      const id = sealOf(s.players[i]);
      spendSeal(s, i, seals, h.p);
      if (id === THIEF) change[i] += h.raw; else change[h.p] -= h.raw >> 1;
    }
  } else {
    for (const h of struck) {
      if (h.raw >= 0) continue;
      let n = -h.raw;
      const p = s.players[h.p];
      if (sealOf(p) === MIRROR && n > 1) {
        const back = n >> 1;
        n -= back; spendSeal(s, h.p, seals, sp.last);
        if (sp.last !== h.p) change[sp.last] -= back;
      }
      change[h.p] -= n;
      if (p.bond >= 0) change[p.bond] -= n;
    }
  }
  const hits = [];
  for (const i of alive) {
    const p = s.players[i], before = p.life;
    if (change[i] > 0) mend(s, i, change[i]); else p.life += change[i];
    if (p.life < before) p.bloom = 0;
    if (sp.targets.includes(i) || change[i]) hits.push({ p: i, n: p.life - before });
  }
  ev.push({ t: 'land', spell: sp, hits }, ...seals);
  for (const i of alive) if (s.players[i].life <= 0 && sealOf(s.players[i]) === PHOENIX) {
    spendSeal(s, i, ev, i); s.players[i].life = RULES.phoenix;
  }
  if (!sp.heal) {
    const victims = struck.filter(h => h.raw < 0);
    for (const h of victims) for (const b of sp.brands) {
      const p = s.players[h.p];
      if (b === FIRE) p.burn += RULES.burn;
      else if (b === WATER) p.chillNext++;
      else if (b === EARTH) p.rootNext = true;
      else if (b === AIR) for (let k = 0; k < RULES.scatter && p.hand.length; k++) s.discard.push(p.hand.splice((rand(s) * p.hand.length) | 0, 1)[0]);
      else if (b === LIGHT) p.dazzleNext = true;
      ev.push({ t: 'brand', p: h.p, el: b });
    }
    let gain = victims.length * RULES.drain * sp.brands.filter(b => b === SHADOW).length;
    if (victims.length && last.race === UMBRAL) gain += RULES.umbralHeal;
    if (gain && last.life > 0) { const n = mend(s, sp.last, gain); if (n) ev.push({ t: 'gain', p: sp.last, n }); }
  }
  // If the hex would leave nobody standing, the last weaver clings on.
  if (alive.every(i => s.players[i].life <= 0)) { last.life = 1; ev.push({ t: 'cling', p: sp.last }); }
  for (const h of hits) {
    const p = s.players[h.p];
    if (p.life > 0) continue;
    p.life = 0; p.alive = false; p.omen = null; p.felledBy = sp.last;
    p.burn = p.bloom = p.blight = p.chillNext = 0; p.rootNext = p.dazzleNext = p.rooted = p.dazzled = false; p.bond = -1;
    s.discard.push(...p.hand); p.hand = [];
    if (p.seal >= 0) { s.discard.push(p.seal); p.seal = -1; }
    ev.push({ t: 'fall', p: h.p });
  }
  endRound(s, ev);
}

function endRound(s, ev) {
  const alive = living(s);
  if (alive.length === 1) { s.phase = 'over'; s.winner = alive[0]; ev.push({ t: 'win', p: alive[0] }); return; }
  for (const i of alive) { const p = s.players[i]; if (p.blight) p.blight--; }
  s.leader = nextSeat(s, s.leader);
  startRound(s, ev);
}
