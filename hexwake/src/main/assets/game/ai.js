// Bot players. They only use public information: hidden hands are guessed, never read.
import { faceUp, PLAGUE, DOLL, GOODS, DEBT, GLASS, MASS, SECOND, EYE, MOONLESS, allies, rivals as against, finalStrand, BANISH, BECKON, CAROUSEL, CROWN, QUICK, SNARE, LEECH, BREATH, ECHO, FATES, GOAT, RAIN, SILENCE, THORNS, TITHE, TOLL, VEIL, WIDDER, WILD, sides, unveil, ARCANA, AIR, BELL, BLIGHT, BLOOM, BOND, CARDS, CUP, HUSH, MIRROR, PHOENIX, PRICE, RULES, SHADOW, THIEF, UNRAVEL, WATER, WIND, apply, empower, guardValue, shieldsOf, impact, legalActions, isSpell, living, matches, powerOf, rand, relation, sealOf, shuffle, weave, swapBlocked } from './engine.js';

// How good is it for `me` if this hex landed right now?
function worth(s, sp, me) {
  let v = 0, bite = 0;
  const foes = living(s).length - 1;
  for (const i of sp.targets) {
    const p = s.players[i];
    let n = impact(s, sp, i);
    if (n > 0) n = p.blight ? 0 : n;
    let w = n;
    if (n < 0) {
      if (i !== me) bite -= n;
      if (p.life + n <= 0) w -= 10;
      if (!sp.heal) w -= 1.3 * sp.brands.length;
    }
    v += i === me ? w * 1.15 : allies(s, i, me) ? w * 0.5 : -w * (foes === 1 ? 1 : 0.5);
  }
  if (!sp.heal && sp.last === me && sp.form === LEECH && !s.players[me].blight) v += bite >> 1;
  if (!sp.heal && sp.last === me) v += 1.5 * sp.brands.filter(b => b === SHADOW).length;
  return v;
}

// Rule-of-thumb value of playing an arcana now, after subtracting what it is worth kept.
function arcanaWorth(s, a, me) {
  const p = s.players[me], sp = s.spell, room = p.blight ? 0 : 99;   // healing has no ceiling
  const danger = sp && !sp.heal ? -impact(s, sp, me) : 0;
  switch (CARDS[a.card].arcana) {
    case WIND: return Math.min(room, RULES.windBase + (sp ? sp.strands : 0)) - 4;
    case PRICE: return Math.min(room, RULES.priceHeal) - 4 - (danger ? RULES.priceGrow : 0);
    case BLOOM: return Math.min(room, 6) - 4;
    case PHOENIX: return p.life < p.max / 2 ? 4 : 0.5;
    case MIRROR: return danger > 3 ? 2 : 0;
    case BLIGHT: { const q = s.players[a.target]; return (sp && sp.heal && impact(s, sp, a.target) > 4 ? 3 : -1) + (q.bloom > 1 ? 3 : 0) + (q.life < 12 ? 1 : 0); }
    case THIEF: case CUP: return sp && sp.heal && !sp.targets.includes(me) ? 3 : 0.4;
    case BOND: return (danger > 5 ? danger * 0.3 : -2) + (s.players[a.target].life <= danger ? 3 : 0);
    case UNRAVEL: return sp.brands.length * 1.5 + (danger && sp.strands >= 5 ? 2 : 0) - 1;
    case BELL: return sp.strands < 5 && worth(s, sp, me) > 3 ? 2 : -1;
    case TITHE: return Math.min(room, RULES.tithe) + 0.5;
    case RAIN: return Math.min(room, RULES.rain) + p.burn + p.chill + p.blight * 2 + (p.dazzled ? 0.5 : 0) - 3;
    case VEIL: return worth(s, unveil(s, me), me) - worth(s, sp, me) - 3 - RULES.veil;
    case THORNS: return danger > 3 ? 2 : 0.5;
    case BREATH: return p.life < p.max / 2 ? 2 : 0;
    case WIDDER: return -0.2;
    case FATES: {
      if (!sp) return -1;
      const q = s.players[a.target], t = { ...s, players: s.players.map((x, i) => i === me ? { ...x, omen: q.omen } : i === a.target ? { ...x, omen: p.omen } : x) };
      return worth(t, sp, me) - worth(s, sp, me) - 2;
    }
    case ECHO: return 1;
    case GOAT: return worth(s, { ...sp, targets: [...sp.targets, a.target] }, me) - worth(s, sp, me) - 2;
    case SILENCE: return 0.3;
    case WILD: return p.hand.some(id => matches(s, me, id)) ? -1 : 2.5;
    case SNARE: return 0.9;
    case BANISH: case BECKON: return 0.3;   // the deeper bots work out when it helps
    case CAROUSEL: return 0.5;
    case PLAGUE: return 0.9;
    case DOLL: return 0.6 + Math.min(s.players[a.target].hand.length, 6) * 0.1;   // the more cards, the more plans it spoils
    case QUICK: return p.hand.filter(id => matches(s, me, id)).length > 1 ? 1.5 : -1;
    case CROWN: return 1;
    case TOLL: return sp.strands < 5 ? 1.5 : 0;
    case HUSH: return Math.min(room, RULES.hush) - 3 + 3.5 * s.players.filter((q, i) => against(s, i, me) && q.seal >= 0).length;
  }
  return 0;
}

// The same for a hidden card. It only works once, so it has to be worth a lot.
function secretWorth(s, me, base) {
  const p = s.players[me], sp = s.spell, danger = sp ? -impact(s, sp, me) : 0;
  switch (p.secret) {
    case GOODS: return p.hand.length > 5 ? .5 : 2;
    case DEBT: return p.life < p.max * .4 || danger >= p.life ? (p.max - p.life) / 3 : 0;
    case GLASS: return worth(s, { ...sp, targets: [sp.last] }, me) - base - 11;
    case MASS: return worth(s, { ...sp, amt: sp.amt * 2 }, me) - base - 7;
    case SECOND: return sp && p.life < p.max * .7 ? 2 : 0;
    case EYE: return 2;
    case MOONLESS: return danger - 11;
  }
  return 0;
}

function powerWorth(s, a, me, base) {
  const p = s.players[me], danger = -impact(s, s.spell, me);
  if (p.race === 2) return danger > 6 ? danger - 4 : -2;
  if (p.race === 5) return p.hand.some(id => matches(s, me, id)) && base < 2 ? 2 : -1;
  return worth(s, empower(s, me, a), me) - base - 5;
}

// Ghosts hold a grudge half the time, and otherwise drag down whoever is ahead.
function ghostMove(s) {
  const open = living(s).filter(i => !s.players[i].haunted), killer = s.players[s.turn].felledBy;
  if (!open.length) return { type: 'rest' };
  const lead = open.reduce((a, b) => s.players[b].life > s.players[a].life ? b : a);
  const target = open.includes(killer) && rand(s) < 0.5 ? killer : lead;
  if (s.players[target].omen.kind === 'warded') return { type: 'haunt', target };
  // Already exposed, so flipping would help them: shield the weakest instead.
  const weak = open.filter(i => s.players[i].omen.kind === 'exposed' && i !== target).sort((a, b) => s.players[a].life - s.players[b].life)[0];
  return weak === undefined ? { type: 'rest' } : { type: 'haunt', target: weak };
}

// One-look policy: also what the strong bot assumes everybody else will do.
// What a shield's element is worth on top of its number.
const shieldWorth = (s, me, c) => shieldsOf(c).reduce((n, el) => n + [2, 2, 0, 1.5, (s.players[me].omen?.kind === 'exposed' && s.players[me].omen.el === s.spell.el ? RULES.exposed : 0) + s.spell.brands.length, 3][el], 0);
export function quickMove(s, noise = 1) {
  if (s.phase === 'haunt') return ghostMove(s);
  const me = s.turn, base = s.spell ? worth(s, s.spell, me) : -99;
  const thrift = 0.5;   // cards refill, so spending one costs little
  let best = null, top = -Infinity, rite = null, riteTop = 0.8;
  for (const a of legalActions(s)) {
    let v;
    if (a.type === 'arcana') {
      if (a.target !== undefined && allies(s, a.target, me)) continue;
      v = arcanaWorth(s, a, me) + (rand(s) - 0.5) * 2 * noise;
      if (v > riteTop) { riteTop = v; rite = a; }
      continue;
    }
    if (a.type === 'secret') { v = secretWorth(s, me, base); if (v > riteTop) { riteTop = v; rite = a; } continue; }
    if (a.type === 'power') {
      v = powerWorth(s, a, me, base) + (rand(s) - 0.5) * noise;
      if (v > riteTop) { riteTop = v; rite = a; }
      continue;
    }
    if (a.type === 'pass' && a.guard !== undefined) {
      const hurt = Math.max(0, -impact(s, s.spell, me)), c = a.guard;
      v = base + Math.min(hurt, guardValue(s.players[me], c)) * 0.9 - 0.9 + shieldWorth(s, me, c) - (isSpell(c) ? matches(s, me, c) ? 0.6 : 0 : 1.2);
    } else if (a.type === 'pass') v = base + 0.3;
    else {
      const sp = weave(s, me, a);
      const sparkle = s.spell && relation(s.spell, CARDS[a.card]) === 'fuel' ? ([WATER, AIR, SHADOW].includes(sides(s.spell, CARDS[a.card])[0]) ? 1 : 0.5) : 0;
      v = sparkle + (sp.amt ? worth(s, sp, me) * (sp.strands >= finalStrand(s) || s.players[me].nightfall ? 1 : 0.8) - thrift : 0.5);
    }
    v += (rand(s) - 0.5) * 2 * noise;
    if (v > top) { top = v; best = a; }
  }
  best = rite || best;
  return best.type === 'pass' && best.guard === undefined && stuck(s) ? swapMove(s) || best : best;
}

// Swapping costs life, so only do it with a hand that can't answer and life to spare.
const stuck = s => { const p = s.players[s.turn]; return p.life > p.max / 2 && !p.hand.some(id => matches(s, s.turn, id)) && rand(s) < 0.5; };

// Throw back the least useful card. The turn goes on with the new one.
function swapMove(s) {
  if (swapBlocked(s)) return null;
  const p = s.players[s.turn];
  let swap, low = Infinity;
  for (const id of p.hand) {
    const c = CARDS[id];
    const v = !isSpell(id) ? (c.arcana === HUSH ? 2 : 5) : powerOf(p, c) + (matches(s, s.turn, id) ? 3 : 0);
    if (v < low) { low = v; swap = id; }
  }
  return swap === undefined ? null : { type: 'swap', card: swap };
}

function copy(s) {
  return { ...s, deck: s.deck.slice(), discard: s.discard.slice(), ash: (s.ash || []).slice(), chain: s.chain.slice(), haunts: [...s.haunts], players: s.players.map(p => ({ ...p, hand: p.hand.slice() })) };
}

// Deal the unseen cards at random to opponents, respecting what is public.
function imagine(s, me, seed) {
  const g = copy(s); g.rng = seed | 0;
  const pool = g.deck, rivals = g.players.filter((p, i) => i !== me), hidden = g.players.filter((p, i) => i !== me && !faceUp(g, i));
  for (const p of hidden) pool.push(...p.hand);
  for (const p of rivals) if (p.seal >= 0) pool.push(p.seal);
  shuffle(g, pool);
  for (const p of rivals) if (p.seal >= 0) p.seal = pool.splice(pool.findIndex(x => !isSpell(x) && ARCANA[CARDS[x].arcana].kind === 'seal'), 1)[0];
  for (const p of hidden) p.hand = pool.splice(0, p.hand.length);
  return g;
}

function score(s, start, me) {
  let v = 0, foes = 0, foeV = 0;
  s.players.forEach((p, i) => {
    const b = start.players[i];
    if (!b.alive) return;
    let d = p.life - b.life - p.burn - (p.rootNext || p.rooted ? 1.2 : 0) - (p.dazzleNext ? 0.6 : 0)
      + 0.6 * (p.hand.length - b.hand.length) - (p.chillNext - b.chillNext) - (p.alive ? 0 : 12)
      - (p.spent && !b.spent ? 3 : 0) + 2.5 * ((p.seal >= 0) - (b.seal >= 0))
      + 1.7 * (p.bloom - b.bloom) - 1.5 * (p.blight - b.blight);
    if (p.life < 6) d -= (6 - p.life) * 0.4;
    if (i === me) v += d; else if (allies(s, i, me)) v += d * 0.5; else { foeV += d; foes++; }
  });
  return v - 0.75 * foeV / Math.max(1, foes) * (foes > 1 ? 1.2 : 1);
}

// Plays each option out many times against imagined hands and keeps the best average.
// With `closer`, the four most promising options then get that many more games each.
export function deepMove(s, samples = 40, closer = 0) {
  if (s.phase === 'haunt') return ghostMove(copy(s));
  const me = s.turn;
  // Only the two best guards are worth thinking about.
  const all = legalActions(s), good = g => guardValue(s.players[me], g) + shieldWorth(s, me, g), guards = all.filter(a => a.guard !== undefined).sort((a, b) => good(b.guard) - good(a.guard)).slice(0, 2);
  const acts = [...all.filter(a => a.guard === undefined), ...guards];
  if (s.phase === 'weave') { const w = swapMove(s); if (w) acts.push(w); }
  if (acts.length === 1) return acts[0];
  if (acts.length > 14) samples = Math.ceil(samples * 14 / acts.length);
  const sums = acts.map(() => 0), seed = (rand({ rng: s.rng ^ 0x5bd1e995 }) * 2 ** 31) | 0;
  let open = acts.map((_, j) => j);
  for (let k = 0; k < samples + closer; k++) {
    if (k === samples) open = open.sort((x, y) => sums[y] - sums[x]).slice(0, 4);
    const base = imagine(s, me, seed + k * 7919);
    for (const j of open) {
      const a = acts[j], g = copy(base), r = g.round;
      apply(g, a);
      let guard = 60;
      while (g.phase !== 'over' && g.round === r && guard--) apply(g, quickMove(g, 0.8));
      sums[j] += score(g, s, me);
    }
  }
  return acts[open.reduce((x, y) => sums[y] > sums[x] ? y : x)];
}

export const LEVELS = [
  { id: 'apprentice', name: 'Apprentice', text: 'Makes honest mistakes', move: s => quickMove(copy(s), 5) },
  { id: 'adept', name: 'Adept', text: 'Thinks about your reply', move: s => deepMove(s, 10) },
  { id: 'archmage', name: 'Archmage', text: 'Reads several strands ahead', move: s => deepMove(s, 30, 120) },
];
