// Bot players. They only use public information: hidden hands are guessed, never read.
import { ARCANA, BLIGHT, BLOOM, BOND, CARDS, CUP, HUSH, MIRROR, PHOENIX, PRICE, RULES, SHADOW, THIEF, WIND, apply, impact, legalActions, isSpell, living, matches, powerOf, rand, sealOf, shuffle, weave } from './engine.js';

// How good is it for `me` if this hex landed right now?
function worth(s, sp, me) {
  let v = 0;
  const foes = living(s).length - 1;
  for (const i of sp.targets) {
    const p = s.players[i];
    let n = impact(s, sp, i);
    if (n > 0) n = p.blight ? 0 : Math.min(n, maxGain(p));
    let w = n;
    if (n < 0) {
      if (p.life + n <= 0) w -= 10;
      if (!sp.heal) w -= 1.3 * sp.brands.length;
    }
    v += i === me ? w * 1.15 : -w * (foes === 1 ? 1 : 0.5);
  }
  if (!sp.heal && sp.last === me) v += 1.5 * sp.brands.filter(b => b === SHADOW).length;
  return v;
}
const maxGain = p => p.max - p.life;

// Rule-of-thumb value of playing an arcana now, after subtracting what it is worth kept.
function arcanaWorth(s, a, me) {
  const p = s.players[me], sp = s.spell, room = p.blight ? 0 : maxGain(p);
  const danger = sp && !sp.heal ? -impact(s, sp, me) : 0;
  switch (CARDS[a.card].arcana) {
    case WIND: return Math.min(room, RULES.windBase + (sp ? sp.strands : 0)) - 4;
    case PRICE: return Math.min(room, RULES.priceHeal) - 4 - (danger ? RULES.priceGrow : 0);
    case BLOOM: return Math.min(room, 6) - 4;
    case PHOENIX: return p.life < 14 ? 4 : -1;
    case MIRROR: return danger > 3 ? 2 : 0;
    case BLIGHT: { const q = s.players[a.target]; return (sp && sp.heal && impact(s, sp, a.target) > 4 ? 3 : -1) + (q.bloom > 1 ? 3 : 0) + (q.life < 12 ? 1 : 0); }
    case THIEF: case CUP: return sp && sp.heal && !sp.targets.includes(me) ? 3 : 0.4;
    case BOND: return (danger > 5 ? danger * 0.3 : -2) + (s.players[a.target].life <= danger ? 3 : 0);
    case HUSH: return s.players.filter((q, i) => i !== me && q.seal >= 0).length * 2 - 2.5;
  }
  return 0;
}

// One-look policy: also what the strong bot assumes everybody else will do.
export function quickMove(s, noise = 1) {
  const me = s.turn, base = s.spell ? worth(s, s.spell, me) : -99;
  const thrift = 0.5;   // cards refill, so spending one costs little
  let best = null, top = -Infinity, rite = null, riteTop = 0.8;
  for (const a of legalActions(s)) {
    let v;
    if (a.type === 'arcana') {
      v = arcanaWorth(s, a, me) + (rand(s) - 0.5) * 2 * noise;
      if (v > riteTop) { riteTop = v; rite = a; }
      continue;
    }
    if (a.type === 'pass') v = base + 0.3;
    else {
      const sp = weave(s, me, a);
      v = sp.amt ? worth(s, sp, me) * (sp.strands >= RULES.strands ? 1 : 0.8) - thrift : 0.5;
    }
    v += (rand(s) - 0.5) * 2 * noise;
    if (v > top) { top = v; best = a; }
  }
  best = rite || best;
  return best.type === 'pass' && stuck(s) ? swapMove(s) : best;
}

// Swapping costs life, so only do it with a hand that can't answer and life to spare.
const stuck = s => { const p = s.players[s.turn]; return p.life > 12 && !p.hand.some(id => matches(s, s.turn, id)) && rand(s) < 0.35; };

// Pass and throw back the least useful card.
function swapMove(s) {
  const p = s.players[s.turn];
  if (p.race === 2 || p.life <= RULES.swapCost) return { type: 'pass' };
  let swap, low = Infinity;
  for (const id of p.hand) {
    const c = CARDS[id];
    const v = !isSpell(id) ? (c.arcana === HUSH ? 2 : 5) : powerOf(p, c) + (matches(s, s.turn, id) ? 3 : 0);
    if (v < low) { low = v; swap = id; }
  }
  return { type: 'pass', swap };
}

function copy(s) {
  return { ...s, deck: s.deck.slice(), discard: s.discard.slice(), chain: [], players: s.players.map(p => ({ ...p, hand: p.hand.slice() })) };
}

// Deal the unseen cards at random to opponents, respecting what is public.
function imagine(s, me, seed) {
  const g = copy(s); g.rng = seed | 0;
  const pool = g.deck, rivals = g.players.filter((p, i) => i !== me), hidden = rivals.filter(p => !p.dazzled);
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
      + 2.5 * ((p.seal >= 0) - (b.seal >= 0))
      + 1.7 * (p.bloom - b.bloom) - 1.5 * (p.blight - b.blight);
    if (p.life < 6) d -= (6 - p.life) * 0.4;
    if (i === me) v += d; else { foeV += d; foes++; }
  });
  return v - 0.75 * foeV / Math.max(1, foes) * (foes > 1 ? 1.2 : 1);
}

// Plays each option out many times against imagined hands and keeps the best average.
export function deepMove(s, samples = 40) {
  const me = s.turn, acts = legalActions(s);
  if (s.phase === 'weave') { const w = swapMove(s); if (w.swap !== undefined) acts.push(w); }
  if (acts.length === 1) return acts[0];
  if (acts.length > 14) samples = Math.ceil(samples * 14 / acts.length);
  const sums = acts.map(() => 0), seed = (rand({ rng: s.rng ^ 0x5bd1e995 }) * 2 ** 31) | 0;
  for (let k = 0; k < samples; k++) {
    const base = imagine(s, me, seed + k * 7919);
    acts.forEach((a, j) => {
      const g = copy(base), r = g.round;
      apply(g, a);
      let guard = 60;
      while (g.phase !== 'over' && g.round === r && guard--) apply(g, quickMove(g, 0.8));
      sums[j] += score(g, s, me);
    });
  }
  return acts[sums.indexOf(Math.max(...sums))];
}

export const LEVELS = [
  { id: 'apprentice', name: 'Apprentice', text: 'Makes honest mistakes', move: s => quickMove(copy(s), 5) },
  { id: 'adept', name: 'Adept', text: 'Plays the obvious line well', move: s => quickMove(copy(s), 0.8) },
  { id: 'archmage', name: 'Archmage', text: 'Reads several strands ahead', move: s => deepMove(s, 40) },
];
