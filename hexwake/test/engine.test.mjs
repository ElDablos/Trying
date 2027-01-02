// Run with: node --test hexwake/test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import * as E from '../src/main/assets/game/engine.js';
import { LEVELS, quickMove } from '../src/main/assets/game/ai.js';
import * as F from '../src/main/assets/game/feats.js';
import { cardImage } from '../src/main/assets/game/art.js';

const card = (el, form, high = 0) => (el * 6 + form) * 2 + high;
const arc = k => 72 + k * 2;
// Neutral table: Umbral players are avoided so racial effects stay out of the way unless wanted.
function table(n = 4, races = [0, 0, 0, 0, 0]) {
  const s = E.newGame(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, race: races[i] })), 5);
  s.leader = s.turn = 0;
  s.players.forEach(p => { p.omen = { kind: 'warded', el: -1 }; p.life = 25; p.max = 29; });
  return s;
}
const give = (s, i, ...ids) => { s.players[i].hand = ids; };
const hex = (s, o) => { s.phase = 'weave'; s.spell = { el: 1, form: 3, amt: 6, heal: false, targets: [1], brands: [], last: 0, strands: 1, ...o }; };
const find = (ev, t) => ev.filter(e => e.t === t);
const passAll = s => { const r = s.round; let ev = []; while (s.round === r && s.phase !== 'over') ev = ev.concat(E.apply(s, { type: 'pass' })); return ev; };

test('the deck is 158 cards and every common pairing appears twice', () => {
  assert.equal(E.CARDS.length, 158);
  assert.equal(E.CARDS.filter(c => E.isSpell(c.id)).length, 114);
  assert.deepEqual([...new Set(E.CARDS.slice(0, 72).map(c => c.power))].sort(), [1, 2, 3, 4, 5]);
});

test('no two cards share a picture or, among spells, a name', () => {
  const pics = E.CARDS.map(c => cardImage(c.id)), names = E.CARDS.filter(c => E.isSpell(c.id)).map(c => c.name);
  assert.equal(new Set(pics).size, 158); assert.equal(new Set(names).size, 114);
  const bytes = pics.map(p => readFileSync(new URL('../src/main/assets/game/' + p, import.meta.url)).toString('base64')); assert.equal(new Set(bytes).size, 158);
});

test('spells match on element or form only', () => {
  const s = table(); hex(s, { el: 1, form: 3 });
  assert.ok(E.matches(s, 1, card(1, 0)));
  assert.ok(E.matches(s, 1, card(2, 3)));
  assert.ok(!E.matches(s, 1, card(2, 0)));
  assert.ok(!E.matches(s, 1, card(2, E.SHIFT)));
  s.players[1].race = 3;
  assert.ok(E.matches(s, 1, card(2, E.SHIFT)), 'Galewing shifts match anything');
});

test('fuel adds, quench subtracts, other elements add 1, swell doubles', () => {
  const s = table(4, [1, 1, 1, 1]);
  const to = (el, form) => E.weave(s, 1, { card: card(el, form), target: 0, dir: 1 }).amt;
  hex(s, { el: 0, form: 0, amt: 10 });
  assert.equal(to(0, 1), 10 + E.CARDS[card(0, 1)].power + 2, 'fire flares for 2 more');
  assert.equal(to(1, 0), 10 - E.CARDS[card(1, 0)].power);
  assert.equal(to(2, 0), 11);
  assert.equal(to(0, 3), 10 + 2 * E.CARDS[card(0, 3)].power + 2);
});

test('nova spares the caster and shift moves the safe seat', () => {
  const s = table(); hex(s, { form: E.NOVA });
  assert.deepEqual(E.weave(s, 2, { card: card(1, E.NOVA) }).targets, [0, 1, 3]);
  s.spell.targets = [0, 1, 3];
  assert.deepEqual(E.weave(s, 3, { card: card(1, E.SHIFT), dir: 1 }).targets, [0, 1, 2]);
});

test('the hex lands once everyone else passes, and not before', () => {
  const s = table(); hex(s, {}); s.turn = 1;
  assert.equal(find(E.apply(s, { type: 'pass' }), 'land').length, 0);
  assert.equal(find(E.apply(s, { type: 'pass' }), 'land').length, 0);
  assert.equal(find(E.apply(s, { type: 'pass' }), 'land').length, 1);
  assert.equal(s.players[1].life, 25 - 7, 'Emberkin takes 1 more from Water');
  assert.equal(s.leader, 1);
});

test('the 7th strand lands at once', () => {
  const s = table(); hex(s, { strands: 6 }); s.turn = 1; give(s, 1, card(1, E.NOVA));
  assert.equal(find(E.apply(s, { type: 'cast', card: card(1, E.NOVA) }), 'land').length, 1);
});

test('quenching to zero fizzles and heals the quencher', () => {
  const s = table(); hex(s, { el: 1, form: 0, amt: 1 }); s.turn = 1; give(s, 1, card(0, 0));
  const ev = E.apply(s, { type: 'cast', card: card(0, 0), target: 2 });
  assert.equal(find(ev, 'fizzle').length, 1);
  assert.equal(s.players[1].life, 28);
});

test('omens block or add to harm and healing alike', () => {
  const s = table(4, [1, 1, 1, 1]), sp = { el: 0, amt: 6, heal: false, targets: [1] };
  s.players[1].omen = { kind: 'warded', el: 0 };
  assert.equal(E.impact(s, sp, 1), 0);
  assert.equal(E.impact(s, { ...sp, heal: true }, 1), 0);
  s.players[1].omen = { kind: 'exposed', el: 0 };
  assert.equal(E.impact(s, sp, 1), -10);
  assert.equal(E.impact(s, { ...sp, heal: true }, 1), 10);
});

test('hands refill to 5 at the end of a turn, and chill lowers that for a round', () => {
  const s = table(); hex(s, { el: 1, brands: [E.WATER] }); s.turn = 1; give(s, 1, card(2, 2), card(2, 1));
  E.apply(s, { type: 'pass' });
  assert.equal(s.players[1].hand.length, 5);
  passAll(s);
  assert.equal(E.handSize(s.players[1]), 4);
  E.apply(s, { type: 'cast', card: s.players[1].hand.find(E.isSpell), target: 2, dir: 1 });
  assert.equal(s.players[1].hand.length, 4);
});

test('swapping costs 2 life, shows the card, always gives a new one, and the turn goes on', () => {
  const s = table(); hex(s, {}); s.turn = 2; const p = s.players[2], id = p.hand[0], n = p.hand.length, life = p.life;
  const ev = E.apply(s, { type: 'swap', card: id });
  assert.deepEqual(ev, [{ t: 'swap', p: 2, card: id, got: p.hand.at(-1), n: 2 }]);
  assert.equal(p.life, life - 2); assert.equal(p.hand.length, n); assert.ok(!p.hand.includes(id) && s.discard.includes(id));
  assert.equal(s.turn, 2); assert.equal(p.passed, 0);
  assert.equal(E.swapBlocked(s), 'used'); assert.ok(!E.isLegal(s, { type: 'swap', card: p.hand[0] }), 'once a round');
  assert.ok(E.isLegal(s, { type: 'pass' }));
  // a hand with extra cards gets its card too, and an empty deck never gives the same card back
  p.swapped = false; p.hand.push(s.deck.pop(), s.deck.pop()); s.discard = s.deck.splice(0); const more = p.hand.length, out = p.hand[1];
  E.apply(s, { type: 'swap', card: out }); assert.equal(p.hand.length, more); assert.ok(!p.hand.includes(out));
  s.turn = 3; s.players[3].life = 2; assert.equal(E.swapBlocked(s), 'weak');
  s.players[3].life = 25; s.players[3].race = 2; assert.equal(E.swapBlocked(s), 'stone');
});

test('healing that Blight would stop, and Blight on top of Blight, cannot be wasted', () => {
  const s = E.newGame([{ name: 'a', race: 0 }, { name: 'b', race: 1 }], 3), p = s.players[s.turn], q = s.players[1 - s.turn], card = a => E.CARDS.find(c => c.arcana === a).id;
  for (const a of [E.WIND, E.HUSH, E.TITHE, E.BLIGHT]) { p.hand.push(card(a)); assert.equal(E.blocked(s, card(a)), ''); }
  p.blight = q.blight = 2; for (const a of [E.WIND, E.HUSH]) assert.equal(E.blocked(s, card(a)), 'blight'); assert.equal(E.blocked(s, card(E.BLIGHT)), 'ill');
  assert.ok(!E.isLegal(s, { type: 'arcana', card: card(E.BLIGHT), target: 1 - s.turn })); q.bloom = 2; assert.ok(E.isLegal(s, { type: 'arcana', card: card(E.BLIGHT), target: 1 - s.turn }));
  q.seal = card(E.PHOENIX); assert.equal(E.blocked(s, card(E.HUSH)), ''); q.life = 1; assert.equal(E.blocked(s, card(E.TITHE)), 'poor');
});

test('whoever opens can never swap away their last spell and be stuck', () => {
  for (let g = 0; g < 60; g++) { const s = E.newGame([{ name: 'a', race: 0 }, { name: 'b', race: 1 }, { name: 'c', race: 3 }], g); s.turn = s.leader; const p = s.players[s.turn], arcana = s.deck.filter(c => !E.isSpell(c)).slice(0, 4), mine = p.hand.find(E.isSpell);
    s.deck = [...s.deck.filter(c => !arcana.includes(c)), ...p.hand.filter(c => c !== mine)]; p.hand = [mine, ...arcana]; const extra = s.deck.findIndex(c => !E.isSpell(c)); s.deck.push(...s.deck.splice(extra, 1));
    E.apply(s, { type: 'swap', card: mine }); assert.ok(p.hand.some(E.isSpell)); assert.equal(p.hand.length, 5); assert.ok(E.legalActions(s).length); }
});

test('in the campaign whoever passed may answer a hex that was changed by an arcana or a power', () => {
  const s = E.newFight(1, { name: 'x', race: 1 }, 4); s.players.forEach(p => { p.omen = null; p.seal = -1; }); const goat = E.CARDS.find(c => c.arcana === E.GOAT).id;
  s.phase = 'weave'; s.spell = { el: 0, form: E.NOVA, amt: 9, heal: false, targets: [1], brands: [], last: 1, strands: 1 }; s.chain = [{ card: 0, by: 1 }]; s.turn = 1; s.players[0].passed = 3; s.players[1].used = false; s.players[1].hand.push(goat);
  E.apply(s, { type: 'arcana', card: goat, target: 0 }); assert.deepEqual(s.spell.targets, [0, 1]); assert.equal(s.players[0].passed, 0); while (s.turn && s.phase === 'weave') E.apply(s, { type: 'pass' }); assert.equal(s.turn, 0, 'you are asked again'); assert.equal(s.phase, 'weave');
});

test('a swap comes back every round, and can be made before opening', () => {
  const s = E.newGame([{ name: 'a', race: 0 }, { name: 'b', race: 1 }], 5), i = s.turn;
  assert.equal(s.phase, 'open'); E.apply(s, { type: 'swap', card: s.players[i].hand[0] }); assert.equal(s.phase, 'open'); assert.equal(s.turn, i);
  const r = s.round; let k = 0; while (s.round === r && k++ < 200) E.apply(s, E.legalActions(s).find(a => a.type === 'cast') || { type: 'pass' });
  assert.ok(!s.players[i].swapped);
});

test('one arcana a round, and the turn continues after it', () => {
  const s = table(); hex(s, { strands: 4 }); s.turn = 1; give(s, 1, arc(E.WIND), arc(E.BLOOM));
  E.apply(s, { type: 'arcana', card: arc(E.WIND) });
  assert.equal(s.players[1].life, 32);
  assert.equal(s.turn, 1);
  assert.ok(!E.isLegal(s, { type: 'arcana', card: arc(E.BLOOM) }));
});

test('Stolen Grace takes the healing and Poisoned Cup turns it to harm', () => {
  for (const [k, thief, target] of [[E.THIEF, 31, 25], [E.CUP, 25, 22]]) {
    const s = table(); hex(s, { heal: true, targets: [1] }); s.turn = 1; s.players[3].seal = arc(k);
    passAll(s);
    assert.equal(s.players[3].life, thief); assert.equal(s.players[1].life, target); assert.equal(s.players[3].seal, -1);
  }
});

test('Blight stops healing from every source', () => {
  const s = table(); hex(s, { heal: true, targets: [1] }); s.turn = 0; s.spell.last = 3; give(s, 0, arc(E.BLIGHT));
  s.players[1].bloom = 3;
  E.apply(s, { type: 'arcana', card: arc(E.BLIGHT), target: 1 });
  passAll(s);
  assert.equal(s.players[1].life, 25); assert.equal(s.players[1].bloom, 0); assert.equal(s.players[1].blight, 1);
});

test('Mirror Skin splits harm with the last weaver, and Blood Bond shares the rest', () => {
  const s = table(4, [1, 1, 1, 1]); hex(s, { el: 0, amt: 9 }); s.turn = 1;
  s.players[1].seal = arc(E.MIRROR); s.players[1].bond = 2;
  passAll(s);
  assert.deepEqual(s.players.map(p => p.life), [21, 20, 20, 25]);
});

test('Phoenix Seal saves its owner', () => {
  const s = table(); hex(s, { amt: 60 }); s.turn = 1; s.players[1].seal = arc(E.PHOENIX);
  passAll(s);
  assert.equal(s.players[1].life, 5); assert.ok(s.players[1].alive);
});

test('someone always survives a hex that would fell everybody', () => {
  const s = table(2); hex(s, { amt: 60, targets: [0, 1] }); s.turn = 1;
  E.apply(s, { type: 'pass' });
  assert.equal(s.winner, 0); assert.equal(s.players[0].life, 1);
});

test('a rooted player misses one reply', () => {
  const s = table(); hex(s, { targets: [3] }); s.turn = 1; s.players[2].rooted = true;
  assert.equal(find(E.apply(s, { type: 'pass' }), 'rooted').length, 1);
  assert.equal(s.turn, 3);
});

test('a guard softens the blow, is not replaced, and lasts one round', () => {
  const s = table(4, [1, 1, 1, 1]); hex(s, { el: 0, amt: 9 }); s.turn = 1; give(s, 1, card(2, 0, 1), card(2, 1), card(2, 2), card(3, 3), card(3, 4));
  const g = Math.ceil(E.CARDS[card(2, 0, 1)].power / 2) + E.RULES.shieldEarth;
  E.apply(s, { type: 'pass', guard: card(2, 0, 1) });
  assert.equal(s.players[1].guard, g); assert.equal(E.impact(s, s.spell, 1), g - 9); assert.equal(s.players[1].hand.length, 5, 'Tidefolk hold 6, less the guard');
  passAll(s);
  assert.equal(s.players[1].life, 25 - 9 + g); assert.equal(s.players[1].guard, 0);
});

test('a guard keeps you in the round: once the hex changes you may answer again, a plain pass does not', () => {
  const at = guard => { const s = table(4, [1, 1, 1, 1]); s.players.forEach(p => { p.life = 40; }); hex(s, { el: 1, form: 0, last: 0, amt: 9, targets: [1] }); s.turn = 1; give(s, 1, card(2, 0), card(1, 1), card(1, 2)); give(s, 2, card(1, 1), card(1, 2)); E.apply(s, guard ? { type: 'pass', guard: card(2, 0) } : { type: 'pass' }); return s; };
  const g = at(true), held = g.players[1].guard; assert.equal(g.players[1].passed, 3); assert.ok(!E.toAnswer(g).includes(1), 'not asked again about the same hex');
  E.apply(g, E.legalActions(g).find(a => a.type === 'cast')); assert.ok(E.toAnswer(g).includes(1)); assert.equal(g.players[1].guard, held, 'the shield stays up'); assert.ok(!(g.turn = 1, E.canGuard(g)), 'but only one guard a round');
  const p = at(false); assert.equal(p.players[1].passed, 1); E.apply(p, E.legalActions(p).find(a => a.type === 'cast')); assert.ok(!E.toAnswer(p).includes(1));
});

test('you can guard only against a hex that would hurt you', () => {
  const at = o => { const s = table(4, [1, 1, 1, 1]); hex(s, { el: 0, amt: 9, targets: [1], ...o }); s.turn = 1; give(s, 1, card(2, 0)); return s; };
  const may = s => E.canGuard(s) && E.isLegal(s, { type: 'pass', guard: card(2, 0) }) && E.legalActions(s).some(a => a.guard !== undefined);
  const not = s => !E.canGuard(s) && !E.isLegal(s, { type: 'pass', guard: card(2, 0) }) && !E.legalActions(s).some(a => a.guard !== undefined);
  assert.ok(may(at({}))); assert.ok(not(at({ targets: [2] }))); assert.ok(not(at({ heal: true }))); assert.ok(not(at({ form: E.PIERCE })));
  const s = at({}); s.players[1].guarded = true; assert.ok(not(s)); const w = at({}); w.players[1].guard = 20; assert.ok(not(w), 'nothing left to stop');
});

test('each element gives its shield an effect of its own', () => {
  const at = (id, o = {}, omen) => { const s = table(4, [1, 1, 1, 1]); s.players.forEach(p => { p.life = 20; }); hex(s, { el: 1, last: 0, amt: 9, targets: [1], ...o }); s.turn = 1; if (omen) s.players[1].omen = omen; give(s, 1, id, card(0, 1), card(0, 2)); const ev = E.apply(s, { type: 'pass', guard: id }); return [s, ev]; };
  const half = id => Math.ceil(E.CARDS[id].power / 2), R = E.RULES;
  let [s] = at(card(0, 0)); assert.equal(s.players[0].life, 20); passAll(s); assert.equal(s.players[0].life, 20 - R.shieldFire); assert.equal(s.players[1].life, 20 - 9 + half(card(0, 0)));
  [s] = at(card(1, 0)); assert.equal(s.players[1].life, 20 + R.shieldWater);
  [s] = at(card(2, 0)); assert.equal(s.players[1].guard, half(card(2, 0)) + R.shieldEarth);
  const held = el => at(card(el, 0))[0].players[1].hand.length; assert.equal(held(3), held(2) + 1, 'Air draws at once');
  [s] = at(card(4, 0), { brands: [2, 0] }, { kind: 'exposed', el: 1 }); assert.equal(E.impact(s, s.spell, 1), half(card(4, 0)) - 9); passAll(s); assert.ok(!s.players[1].rooted && !s.players[1].burn);
  [s] = at(card(5, 0)); assert.deepEqual([s.players[0].life, s.players[1].life], [20 - R.shieldShadow, 20 + R.shieldShadow]);
  const arc = E.CARDS.findIndex(c => c.arcana !== undefined); [s] = at(arc); assert.equal(s.players[1].guard, R.arcanaGuard);
});

test('sparks fire only when the element matches', () => {
  const cast = (el, form, race = 1) => { const s = table(4, [race, race, race, race]); hex(s, { el, form: 5, amt: 9, targets: [3], brands: [0] }); s.turn = 1; s.players[0].life = s.players[1].life = 20; give(s, 1, card(el, E.NOVA)); return [s, E.apply(s, { type: 'cast', card: card(el, E.NOVA) })]; };
  assert.equal(cast(1, 1)[0].players[1].life, 22);
  assert.equal(cast(2, 1)[0].players[1].guard, 2);
  assert.ok(cast(3, 1)[0].players[0].hand.length < 6);
  assert.deepEqual(cast(4, 1)[0].spell.brands, []);
  const [d] = cast(5, 1); assert.equal(d.players[0].life, 19); assert.equal(d.players[1].life, 21);
  const s = table(); hex(s, { el: 1, form: E.NOVA }); s.turn = 1; give(s, 1, card(2, E.NOVA));
  assert.equal(find(E.apply(s, { type: 'cast', card: card(2, E.NOVA) }), 'spark').length, 0);
});

test('race powers wake at half life, work once, and do what they say', () => {
  const use = (race, a = {}, o = {}) => { const s = table(4, [0, race, 0, 0]); hex(s, { el: 2, amt: 6, targets: [1], ...o }); s.turn = 1;
    assert.ok(!E.isLegal(s, { type: 'power', ...a }), 'asleep above half'); s.players[1].life = 10; E.apply(s, { type: 'power', ...a });
    assert.equal(s.turn, 1); assert.ok(!E.isLegal(s, { type: 'power', ...a }), 'once a game'); return s; };
  let s = use(0); assert.equal(s.spell.el, 0); assert.equal(s.spell.amt, 11);
  s = use(1); assert.deepEqual(s.spell.targets, [0, 2, 3]);
  s = use(2); assert.equal(E.impact(s, s.spell, 1), 0);
  s = use(3, { target: 3 }); assert.deepEqual(s.spell.targets, [3]);
  s = use(4, {}, { brands: [0] }); assert.ok(s.spell.heal); assert.deepEqual(s.spell.brands, []);
  s = use(5); give(s, 1, card(2, E.NOVA)); assert.equal(find(E.apply(s, { type: 'cast', card: card(2, E.NOVA) }), 'land').length, 1);
});

test('ghosts with nobody left to haunt are skipped', () => {
  const s = table(5); for (const i of [2, 3, 4]) { s.players[i].alive = false; s.players[i].life = 0; }
  s.phase = 'haunt'; s.haunts = [2, 3, 4]; s.turn = 2; s.leader = 0; s.players.forEach(p => { p.haunted = false; });
  E.apply(s, { type: 'haunt', target: 0 }); assert.equal(s.turn, 3);
  E.apply(s, { type: 'haunt', target: 1 }); assert.equal(s.phase, 'open'); assert.equal(s.turn, 0);
});

test('a pass lasts for the round, a missed turn only until the hex changes', () => {
  const s = table(4, [1, 1, 1, 1]), seen = () => s.players.map(p => p.passed).join('');
  hex(s, { el: 0, form: E.NOVA }); s.turn = 1;
  E.apply(s, { type: 'pass' }); assert.equal(seen(), '0100');
  s.players[3].rooted = true; give(s, 2, card(2, E.NOVA)); E.apply(s, { type: 'cast', card: card(2, E.NOVA) });
  assert.equal(seen(), '0102', 'still out, and the rooted player misses this turn');
  assert.equal(s.turn, 0); give(s, 0, card(3, E.NOVA)); E.apply(s, { type: 'cast', card: card(3, E.NOVA) });
  assert.equal(seen(), '0100', 'the rooted player is back'); assert.equal(s.turn, 2, 'whoever passed is not asked again');
  E.apply(s, { type: 'pass' }); E.apply(s, { type: 'pass' }); assert.equal(seen(), '0000', 'a new round starts clean');
});

test('in the campaign a pass only lasts until the hex changes, for both sides', () => {
  const s = E.newFight(E.ABBESS, { name: 'x', race: 1 }, 4), seen = () => s.players.map(p => p.passed).join(''); s.players.forEach(p => { p.seal = -1; });
  hex(s, { el: 0, form: E.NOVA, last: 1, targets: [0] }); s.turn = 0; s.dir = 1;
  E.apply(s, { type: 'pass' }); assert.equal(seen(), '300'); assert.equal(s.turn, 2, 'the servant is asked');
  give(s, 2, card(2, E.NOVA)); E.apply(s, { type: 'cast', card: card(2, E.NOVA) }); assert.equal(seen(), '000'); assert.equal(s.turn, 0, 'you may answer the new hex');
  give(s, 0, card(3, E.NOVA)); E.apply(s, { type: 'pass' }); const r = s.round; E.apply(s, { type: 'pass' }); assert.equal(s.round, r + 1, 'it lands once everybody has let it be');
});

test('Unravel and Doom Bell move the countdown', () => {
  const s = table(); hex(s, { strands: 5, brands: [0] }); s.chain = Array.from({ length: 5 }, () => ({ card: 0, by: 0 })); s.turn = 1; give(s, 1, arc(E.UNRAVEL));
  E.apply(s, { type: 'arcana', card: arc(E.UNRAVEL) });
  assert.equal(s.spell.strands, 3); assert.equal(s.chain.length, 3); assert.deepEqual(s.spell.brands, []);
  s.players[1].used = false; give(s, 1, arc(E.BELL)); s.spell.strands = 5; E.apply(s, { type: 'arcana', card: arc(E.BELL) });
  assert.equal(s.spell.strands, 6); assert.equal(s.chain.length, 6);
});

test('ghosts flip one omen each before the round opens', () => {
  const s = table(); s.ghosts = true; hex(s, { amt: 60 }); s.turn = 1;
  passAll(s);
  assert.ok(!s.players[1].alive); assert.equal(s.phase, 'haunt'); assert.equal(s.turn, 1);
  assert.ok(!E.isLegal(s, { type: 'pass' }));
  const was = { ...s.players[2].omen }, leader = s.leader;
  E.apply(s, { type: 'haunt', target: 2 });
  assert.notEqual(s.players[2].omen.kind, was.kind); assert.equal(s.players[2].omen.el, was.el);
  assert.equal(s.phase, 'open'); assert.equal(s.turn, leader);
});

const DUEL = E.CARDS.filter(c => E.fits(c, 2)).length;
test('full games always finish with every card accounted for', () => {
  for (let g = 0; g < 600; g++) {
    const n = 2 + g % 4, s = E.newGame(Array.from({ length: n }, (_, i) => ({ name: '' + i, race: (g + i) % 6 })), g, { ghosts: g % 3 > 0 });
    let guard = 3000;
    while (s.phase !== 'over') {
      assert.ok(guard--, 'game never ended');
      E.apply(s, LEVELS[g % 10 ? 0 : 1].move(s));
      const all = [...(s.out || []), ...s.deck, ...s.discard, ...s.ash, ...s.players.flatMap(p => [...p.hand, ...(p.seal >= 0 ? [p.seal] : [])])];
      assert.equal(new Set(all).size, n > 2 ? 158 : DUEL); assert.equal(all.length, n > 2 ? 158 : DUEL);
      if (E.living(s).length < 3 && s.phase !== 'over') assert.ok(!all.some(id => !s.out?.includes(id) && !E.fits(E.CARDS[id], 2)), 'cards about seats are gone once two are left');
      for (const p of s.players) assert.ok(p.life >= 0 && p.alive === p.life > 0);
    }
  }
});

test('the strong bot never changes the game it is thinking about, or cheats', () => {
  const s = table(); const before = JSON.stringify(s);
  const a = LEVELS[2].move(s);
  assert.equal(JSON.stringify(s), before);
  assert.ok(E.isLegal(s, a));
});

test('the rulebook quotes the real numbers', () => {
  const md = readFileSync(new URL('../src/main/assets/game/rules.md', import.meta.url), 'utf8');
  for (const [n, life] of Object.entries(E.RULES.life)) assert.match(md, new RegExp(`\\| ${n} \\| ${life} \\|`));
  assert.ok(md.includes(`plus ${E.RULES.openBonus}`) && md.includes(`costs **${E.RULES.swapCost} life**`));
  assert.ok(md.includes(`does ${E.RULES.exposed} more`) && md.includes(`From round ${E.RULES.stormRound}`));
  for (const x of [...E.EVENTS, ...E.BOSSES, ...E.CHARMS, ...E.ARCANA, ...E.RACES, ...E.FORMS, ...E.BRANDS, ...E.SPARKS, ...E.POWERS]) assert.ok(md.includes(`| ${x.name} |`), x.name);
});

// ---- rare forms, twins and relics
const rare = (el, form) => 126 + el * 5 + form - 6, twin = k => 114 + k, relic = k => k < 30 ? 84 + k : 126 + k;
const weave = (s, i, id, x = {}) => E.weave(s, i, { card: id, target: 0, dir: 1, ...x });

test('card ids are where the tests and lessons expect them', () => {
  E.CARDS.forEach((c, i) => assert.equal(c.id, i));
  for (const k of E.ARCANA.keys()) assert.equal(E.CARDS[k < 12 ? arc(k) : relic(k)].arcana, k);
  for (let k = 0; k < 12; k++) { const c = E.CARDS[twin(k)]; assert.equal(c.twin, k); assert.notEqual(E.ELEMENTS[c.el].opposite, c.el2); }
  for (let el = 0; el < 6; el++) for (let f = 6; f < 11; f++) { const c = E.CARDS[rare(el, f)]; assert.deepEqual([c.el, c.form], [el, f]); }
});

test('Chain spreads to neighbours, never to the caster', () => {
  const s = table(5); hex(s, { targets: [2] });
  assert.deepEqual(weave(s, 0, rare(1, E.CHAIN)).targets, [1, 2, 3]);
  assert.deepEqual(weave(s, 1, rare(1, E.CHAIN)).targets, [2, 3]);
  s.spell.targets = [1]; assert.deepEqual(weave(s, 1, rare(1, E.CHAIN)).targets, [0, 1, 2], 'a target stays a target');
  s.players[3].alive = false; s.spell.targets = [2]; assert.deepEqual(weave(s, 0, rare(1, E.CHAIN)).targets, [1, 2, 4], 'skips the fallen');
});

test('Pierce ignores wards and guards until the hex changes', () => {
  const s = table(4, [1, 1, 1, 1]); hex(s, { form: E.PIERCE });
  s.players[1].omen = { kind: 'warded', el: 1 }; s.players[1].guard = 4;
  assert.equal(E.impact(s, s.spell, 1), -6);
  assert.equal(E.impact(s, { ...s.spell, form: E.NOVA }, 1), 0);
  assert.equal(E.impact(s, { ...s.spell, heal: true }, 1) || 0, 0, 'a ward still blocks healing');
});

test('Leech heals the last weaver for half the harm, with no ceiling', () => {
  for (const [amt, got] of [[6, 3], [40, 20]]) {
    const s = table(4, [1, 1, 1, 1]); hex(s, { form: E.LEECH, amt, targets: [1], last: 0 }); s.turn = 1;
    s.players[0].life = 10; s.players[0].max = 25; s.players[1].life = 60;
    passAll(s); assert.equal(s.players[0].life, 10 + got);
  }
});

test('Verdict aims at the healthiest rival, or all who tie', () => {
  const s = table(); hex(s); s.players[0].life = 30; s.players[2].life = 27;
  assert.deepEqual(weave(s, 0, rare(1, E.JUDGE)).targets, [2]);
  s.players[3].life = 27; assert.deepEqual(weave(s, 0, rare(1, E.JUDGE)).targets, [2, 3]);
});

test('a twin matches either element and leaves the other', () => {
  const s = table(4, [1, 1, 1, 1]), steam = twin(0);   // Fire and Earth, power 3
  hex(s, { el: 2, form: 3, amt: 6 }); assert.ok(E.matches(s, 1, steam));
  let h = weave(s, 1, steam); assert.deepEqual([h.el, h.amt], [0, 9]);
  hex(s, { el: 0, form: 3, amt: 6 }); h = weave(s, 1, steam); assert.deepEqual([h.el, h.amt], [2, 11], 'fuel plus Flare');
  hex(s, { el: 4, form: 3 }); assert.ok(!E.matches(s, 1, steam));
  hex(s, { el: 4, form: E.PIERCE, amt: 6 }); h = weave(s, 1, steam); assert.deepEqual([h.el, h.amt], [0, 7]);
  hex(s, { el: 0, form: 3 }); assert.deepEqual(weave(s, 1, twin(3)).brands, [0, 5], 'a twin Brand ties both');
});

test('relics do what they say', () => {
  const play = (k, set = () => {}, x = {}) => { const s = table(4, [1, 1, 1, 1]); s.players.forEach(p => { p.max = 30; }); hex(s, { last: 0, targets: [1] }); s.turn = 1; give(s, 1, relic(k), card(1, 0)); set(s); const ev = E.apply(s, { type: 'arcana', card: relic(k), ...x }); return [s, ev]; };
  let [s, ev] = play(E.TITHE, s => { s.players[3].life = 28; s.players[1].life = 10; });
  assert.deepEqual([s.players[3].life, s.players[1].life, ev[0].target], [25, 13, 3]);
  [s] = play(E.RAIN, s => Object.assign(s.players[1], { life: 10, burn: 4, blight: 2, rooted: true })); assert.deepEqual([s.players[1].life, s.players[1].burn, s.players[1].blight, s.players[1].rooted], [13, 0, 0, false]);
  [s] = play(E.VEIL); assert.deepEqual([s.spell.targets, s.players[1].life], [[0], 20]);
  [s] = play(E.VEIL, s => { s.spell.targets = [1, 2]; }); assert.deepEqual(s.spell.targets, [2]);
  assert.throws(() => play(E.VEIL, s => { s.spell.targets = [2]; }), /Illegal/);
  assert.throws(() => play(E.VEIL, s => { s.players[1].life = E.RULES.veil; }), /Illegal/);
  [s] = play(E.WIDDER); E.apply(s, { type: 'pass' }); assert.equal(s.turn, 3, 'skips the weaver'); passAll(s); assert.equal(s.dir, 1, 'back to normal next round');
  [s] = play(E.FATES, s => { s.players[2].omen = { kind: 'exposed', el: 3 }; }, { target: 2 }); assert.equal(s.players[1].omen.kind, 'exposed'); assert.equal(s.players[2].omen.kind, 'warded');
  [s] = play(E.GOAT, undefined, { target: 3 }); assert.deepEqual(s.spell.targets, [1, 3]);
  assert.throws(() => play(E.GOAT, s => { s.spell.targets = [1, 3]; }, { target: 3 }), /Illegal/);
  [s] = play(E.SILENCE, s => give(s, 2, arc(E.WIND))); s.turn = 2; assert.ok(!E.isLegal(s, { type: 'arcana', card: arc(E.WIND) }));
  [s] = play(E.WILD); assert.equal(s.players[1].hand.length, E.handSize(s.players[1]) + 1);
  [s] = play(E.TOLL); s.turn = 2; s.players[2].life = 2; E.apply(s, { type: 'pass' }); assert.equal(s.players[2].life, 1); s.turn = 1; E.apply(s, { type: 'pass' }); assert.equal(s.players[1].life, 25, 'its owner passes for free');
  [s] = play(E.ECHO, s => { s.chain = [{ card: card(1, 3), by: 0 }]; s.discard = [card(1, 3)]; }); assert.ok(s.players[1].hand.includes(card(1, 3))); assert.ok(!s.discard.includes(card(1, 3)));
  assert.throws(() => play(E.ECHO, s => { s.discard = []; }), /Illegal/);
});

test('Coat of Thorns and Last Breath answer the last weaver', () => {
  const s = table(4, [1, 1, 1, 1]); hex(s, { last: 0, targets: [1], amt: 9 }); s.turn = 1; s.players[1].seal = relic(E.THORNS);
  passAll(s); assert.deepEqual([s.players[1].life, s.players[0].life, s.players[1].seal], [19, 22, -1]);
  const q = table(4, [1, 1, 1, 1]); hex(q, { last: 0, targets: [1], amt: 9 }); q.turn = 1; q.players[1].life = 5; q.players[1].seal = relic(E.BREATH); q.players[0].life = 7;
  const ev = passAll(q); assert.deepEqual([q.players[0].alive, q.players[1].alive], [false, false]); assert.equal(find(ev, 'fall').length, 2);
});

test('healing stacks without a limit', () => {
  const s = table(4, [1, 1, 1, 1]); hex(s, { heal: true, amt: 900, targets: [1], last: 0 }); s.turn = 1;
  passAll(s); assert.equal(s.players[1].life, 925);
});

// ---- moving players around
const act = (s, k, x = {}) => { give(s, s.turn, relic(k), card(1, 0), card(1, 3)); return E.apply(s, { type: 'arcana', card: relic(k), ...x }); };
const line = s => { const a = [s.turn]; for (let i = E.nextSeat(s, s.turn, s.dir); i !== s.turn; i = E.nextSeat(s, i, s.dir)) a.push(i); return a; };

test('Trade swaps seats and the danger', () => {
  const s = table(5, [1, 1, 1, 1, 1]); hex(s, { targets: [1, 2], last: 0 }); s.turn = 1; give(s, 1, rare(1, E.TRADE));
  E.apply(s, { type: 'cast', card: rare(1, E.TRADE), target: 3 });
  assert.deepEqual(s.ring, [0, 3, 2, 1, 4]); assert.deepEqual(s.spell.targets, [2, 3]); assert.equal(s.turn, 4, 'play goes on from the new seat');
  assert.ok(!E.isLegal(s, { type: 'cast', card: rare(1, E.TRADE), target: 4 }));
  const o = table(4); give(o, 0, rare(1, E.TRADE)); E.apply(o, { type: 'cast', card: rare(1, E.TRADE), target: 1 });
  assert.deepEqual([o.spell.targets, o.turn], [[2], 2], 'an opening Trade aims at the new neighbour');
});

test('Banish, Beckon and Carousel reseat rivals in both directions', () => {
  for (const dir of [1, -1]) {
    const on = () => { const s = table(5); hex(s, { last: 4 }); s.turn = 0; s.dir = dir; return s; };
    let s = on(); act(s, E.BANISH, { target: 2 }); assert.equal(line(s).at(-1), 2);
    s = on(); act(s, E.BECKON, { target: 2 }); assert.equal(line(s)[1], 2);
    s = on(); assert.throws(() => act(s, E.BECKON, { target: line(s)[1] }), /Illegal/);
    s = on(); const was = line(s); act(s, E.CAROUSEL); assert.notDeepEqual(line(s), was); assert.deepEqual(line(s).sort(), [0, 1, 2, 3, 4]);
  }
  const s = table(2); hex(s); for (const k of [E.CAROUSEL, E.WIDDER]) { give(s, 0, relic(k)); assert.ok(!E.isLegal(s, { type: 'arcana', card: relic(k) })); }
});

test('however seats move, everyone answers a hex exactly once', () => {
  for (const k of [E.WIDDER, E.BANISH, E.BECKON, E.CAROUSEL]) for (let t = 1; t < 5; t++) {
    const s = table(5, [1, 1, 1, 1, 1]); hex(s, { last: 0, targets: [3] }); s.turn = 1; E.apply(s, { type: 'pass' });
    const asked = [1], r = s.round; give(s, 2, relic(k)); const a = { type: 'arcana', card: relic(k), ...(E.ARCANA[k].target ? { target: t } : {}) };
    if (!E.isLegal(s, a)) continue;
    E.apply(s, a); while (s.round === r) { asked.push(s.turn); E.apply(s, { type: 'pass' }); }
    assert.deepEqual(asked.sort(), [1, 2, 3, 4], E.ARCANA[k].name);
  }
});

test('Plague Doctor and Cursed Doll give rivals a new hand', () => {
  for (const k of [E.PLAGUE, E.DOLL]) {
    const s = table(4, [1, 0, 3, 4]); hex(s, { last: 1, targets: [0] }); s.turn = 0; const card = E.CARDS.find(c => c.arcana === k).id;
    for (const q of [s.deck, ...s.players.map(p => p.hand)]) if (q.includes(card)) q.splice(q.indexOf(card), 1);
    s.players[0].hand.push(card); s.players[2].hand.pop(); const was = s.players.map(p => p.hand.slice());
    E.apply(s, { type: 'arcana', card, ...(k === E.DOLL ? { target: 2 } : {}) });
    s.players.forEach((p, i) => { const hit = k === E.PLAGUE ? i > 0 : i === 2;
      if (i === 0) assert.deepEqual(p.hand, was[0].filter(c => c !== card), 'your own hand stays');
      else if (hit) { assert.equal(p.hand.length, was[i].length, 'as many cards as before'); assert.ok(!p.hand.some(c => was[i].includes(c))); assert.ok(was[i].every(c => s.discard.includes(c))); }
      else assert.deepEqual(p.hand, was[i]); });
    assert.equal(s.turn, 0, 'the turn goes on');
  }
  assert.ok(!E.fits(E.CARDS.find(c => c.arcana === E.PLAGUE), 2) && E.fits(E.CARDS.find(c => c.arcana === E.DOLL), 2), 'a duel needs only one of them');
});

test('Snare, Quickening and Stolen Crown', () => {
  let s = table(4, [1, 1, 1, 1]); hex(s, { last: 3 }); s.turn = 0; act(s, E.SNARE, { target: 1 }); E.apply(s, { type: 'pass' });
  assert.deepEqual([s.turn, s.players[1].passed], [2, 2]);
  s = table(4, [1, 1, 1, 1]); hex(s, { last: 3 }); s.turn = 0; act(s, E.QUICK);
  E.apply(s, { type: 'cast', card: card(1, 3) }); assert.equal(s.turn, 0, 'plays again');
  const r = s.round; E.apply(s, { type: 'pass' }); assert.deepEqual([s.turn, E.toAnswer(s).length], [1, 3], 'leaving your own hex alone is not a pass');
  for (let k = 0; k < 3; k++) { assert.equal(s.round, r); E.apply(s, { type: 'pass' }); } assert.equal(s.round, r + 1);
  s = table(4, [1, 1, 1, 1]); hex(s, { last: 3 }); s.turn = 2; act(s, E.CROWN); passAll(s); assert.equal(s.leader, 2); assert.equal(s.crown, -1);
});

test('a short game starts with less life and an earlier storm', () => {
  const seats = [0, 1, 2, 3].map(r => ({ name: 'x', race: r })), a = E.newGame(seats, 5), b = E.newGame(seats, 5, { short: true });
  a.players.forEach((p, i) => assert.equal(b.players[i].max, Math.round(p.max * E.RULES.short.life)));
  assert.equal(E.stormBonus(a), 0);
  assert.equal(E.stormBonus({ ...b, round: 2 }), E.stormBonus({ ...a, round: 2 + E.RULES.short.storm }));
});

const seats5 = [0, 1, 2, 3, 4].map(r => ({ name: 'x', race: r }));
const untilEvent = id => { for (let g = 0; g < 400; g++) { const s = E.newGame(seats5, g, { events: true }); while (s.phase !== 'over' && s.event !== id) E.apply(s, quickMove(s, 2)); if (s.event === id) return s; } throw Error('never came'); };

test('darkness falls on full games after every five rounds, and never finishes anyone', () => {
  const R = E.RULES, mk = (n, o = {}) => E.newGame(Array.from({ length: n }, (_, i) => ({ name: 'x' + i, race: 4 })), 5, { events: false, ...o });
  for (const n of [2, 3, 4, 5]) {
    const s = mk(n); assert.equal(E.darkness({ ...s, round: R.darkEvery }), 0); assert.equal(E.darkness({ ...s, round: R.darkEvery + 1 }), 1); assert.equal(E.darkness({ ...s, round: 2 * R.darkEvery + 1 }), 2);
    const sp = { el: 1, form: E.BOLT, amt: 9, heal: false, targets: [0], brands: [], last: 1, strands: 1 }, far = { ...s, round: 2 * R.darkEvery + 1 }; s.players[0].omen = null;
    assert.equal(E.impact(far, sp, 0), E.impact(s, sp, 0) - 2 * R.darkHarm); assert.equal(E.impact(far, { ...sp, heal: true }, 0), E.impact(s, { ...sp, heal: true }, 0), 'healing stays');
    // The fifth round ends without harm, and the sixth starts in the dark.
    s.round = R.darkEvery; s.phase = 'weave'; s.turn = s.leader = 0; s.players.forEach((p, i) => { p.passed = i > 1 ? 1 : 0; p.life = 30; p.seal = -1; p.burn = p.bloom = 0; }); s.players[n - 1].life = 2; s.spell = { ...sp, amt: 0 }; s.chain = [{ card: 0, by: 1 }];
    const e = E.apply(s, { type: 'pass' }).find(x => x.t === 'dark'); assert.deepEqual([e.step, e.n, e.fresh], [1, n * R.darkBite, true]); assert.equal(s.players[0].life, 30 - n); assert.equal(s.players[n - 1].life, 1); assert.ok(s.players.every(p => p.alive));
  }
  assert.equal(E.darkness({ ...mk(3, { short: true }), round: 20 }), 0); assert.equal(E.darkness({ ...E.newFight(0, { name: 'x', race: 0 }, 1), round: 20 }), 0);
  const md = f => readFileSync(new URL('../src/main/assets/game/' + f, import.meta.url), 'utf8');
  assert.ok(md('rules.md').includes(`after every ${R.darkEvery} rounds`) && md('rules.md').includes(`**${R.darkHarm} harder**`)); assert.ok(md('rules.lt.md').includes(`po kas ${R.darkEvery} raundų`) && md('rules.lt.md').includes(`**${R.darkHarm} stipresnis**`));
});

test('round events come every third round and are announced one round ahead', () => {
  const s = E.newGame(seats5, 8, { events: true }); let told = -1, round = 0;
  while (s.phase !== 'over') {
    if (s.round !== round) { round = s.round; assert.equal(s.event >= 0, round % E.RULES.eventEvery === 0); assert.equal(s.coming >= 0, (round + 1) % E.RULES.eventEvery === 0); if (s.event >= 0) assert.equal(s.event, told); told = s.coming; }
    E.apply(s, quickMove(s, 1));
  }
  assert.ok(round > 5);
  const off = E.newGame(seats5, 8); while (off.phase !== 'over') { assert.equal(off.event, -1); E.apply(off, quickMove(off, 1)); }
});

test('what each event does', () => {
  let s = untilEvent(E.ILL); assert.ok(E.living(s).every(i => s.players[i].omen.kind === 'exposed'));
  s = untilEvent(E.OPEN); assert.ok(E.living(s).every(i => E.faceUp(s, i)));
  { const i = s.leader; s.players[i].dazzled = false; assert.ok(E.faceUp(s, i), 'nothing washes the event off'); }
  s = untilEvent(E.STILL); assert.ok(!E.legalActions(s).some(a => a.type === 'arcana'));
  s = untilEvent(E.FUSE); assert.equal(E.finalStrand(s), E.RULES.fuse);
  s = untilEvent(E.UPSIDE); { const a = E.legalActions(s).find(a => a.type === 'cast' && E.CARDS[a.card].form !== E.INVERT); assert.equal(E.weave(s, s.turn, a).heal, true); }
  const t = table(4, [1, 1, 1, 1]), sp = { el: 0, form: E.NOVA, amt: 6, heal: false, targets: [1], brands: [], last: 0, strands: 1 };
  assert.equal(E.impact({ ...t, event: E.MOON }, sp, 1), E.impact(t, sp, 1) - E.RULES.moon);
  assert.equal(E.impact({ ...t, event: E.SPRING }, { ...sp, heal: true }, 1), 2 * E.impact(t, { ...sp, heal: true }, 1));
});

test('bosses keep their rules and charms work', () => {
  const at = (k, charm = -1) => E.newFight(k, { name: 'You', race: 1, charm }, 11), me = s => s.players[0], boss = s => s.players[1];
  let s = at(E.WIDOW); assert.equal(s.players.length, 2); { const c = boss(s).hand.find(E.isSpell); assert.ok(E.weave(s, 1, { card: c, target: 0, dir: 1 }).brands.includes(0)); }
  s = at(E.DROWNER); assert.equal(E.handSize(me(s)), E.handSize(boss(s)) - 1); assert.ok(!s.players[2].drowned, 'only you are drowning');
  assert.equal(boss(at(E.GARGOYLE)).guard, E.RULES.bossGuard);
  s = at(E.MOTHER); assert.deepEqual([me(s).omen.kind, boss(s).omen.kind], ['exposed', 'warded']);
  assert.ok(at(E.LAST).event >= 0);
  assert.equal(E.handSize(me(at(0, 1))), E.handSize(me(at(0))) + 1);
  assert.equal(me(at(0, 2)).guard, E.RULES.charmGuard); assert.equal(E.wakesAt(me(at(0, 3))), Math.floor(me(at(0)).max * .75));
  assert.equal(me(at(0, 4)).life, me(at(0)).life + E.RULES.charmHeal); assert.equal(me(at(E.MOTHER, 5)).omen.kind, 'warded'); assert.equal(me(at(0, 6)).life, me(at(0)).life + E.RULES.charmLife);
});

test('a fight ends when you or the boss falls, and the last boss rises once', () => {
  const end = (k, hit, seed = 3) => { const s = E.newFight(k, { name: 'You', race: 1 }, seed); s.phase = 'weave'; for (const i of hit) s.players[i].life = 1; s.players.forEach(p => { p.omen = { kind: 'warded', el: 5 }; p.hand = []; p.guard = 0; });
    s.spell = { el: 0, form: E.NOVA, amt: 30, heal: false, targets: hit, brands: [], last: hit.includes(0) ? 1 : 0, strands: 1 }; s.turn = hit.includes(0) ? 0 : 1; let g = 9; const r = s.round; while (s.phase !== 'over' && s.round === r && g--) E.apply(s, { type: 'pass' }); return s; };
  let s = end(E.CROWS, [1]); assert.deepEqual([s.phase, s.winner], ['over', 0], 'the servants still stand');
  s = end(E.CROWS, [0]); assert.deepEqual([s.phase, s.winner], ['over', 1]);
  s = end(E.LAST, [1]); assert.equal(s.phase, 'open'); assert.ok(s.players[1].alive && s.players[1].risen);
  for (let k = 0; k < 7; k++) for (let g = 0; g < 6; g++) { const f = E.newFight(k, { name: 'x', race: g, charm: g }, g * 31 + k); let n = 4000; while (f.phase !== 'over') { assert.ok(n--); E.apply(f, quickMove(f, 1)); } assert.ok(f.winner < 2); }
});

// ---- everything has to make sense where it turns up
test('cards about seats stay out of duels and the campaign', () => {
  const ids = s => [...s.deck, ...s.discard, ...s.players.flatMap(p => p.hand)].map(id => E.CARDS[id]);
  const seats = c => [E.SHIFT, E.CHAIN, E.TRADE].includes(c.form) || [E.WIDDER, E.BANISH, E.BECKON, E.CAROUSEL].includes(c.arcana);
  for (let k = 0; k < 7; k++) assert.ok(!ids(E.newFight(k, { name: 'x', race: 3 }, k)).some(seats), E.BOSSES[k].name);
  assert.ok(!ids(table(2)).some(c => seats(c) || c.form === E.JUDGE || c.arcana === E.SNARE)); assert.equal(ids(table(3)).filter(seats).length, 31);
  const s = E.newFight(0, { name: 'x', race: 3 }, 1); hex(s, { el: 0, form: E.SWELL }); assert.ok(E.matches(s, 0, card(2, E.BOLT)), 'Galewing uses Bolts where there are no Shifts');
  const t = table(3, [3, 0, 0]); hex(t, { el: 0, form: E.SWELL }); assert.ok(!E.matches(t, 0, card(2, E.BOLT)) && E.matches(t, 0, card(2, E.SHIFT)));
});

test('an arcana that would do nothing cannot be played, and every refusal has a reason', () => {
  const look = s => JSON.stringify([s.spell, s.ring, s.dir, s.silence, s.toll, s.crown >= 0 ? s.crown : E.nextSeat(s, s.leader), s.players.map(p => [p.life, p.omen, p.seal, p.guard, p.bond, p.blight, p.bloom, p.haste, p.rooted, p.hand])]);
  const why = new Set();
  for (let g = 0; g < 90; g++) {
    const s = g % 3 ? E.newGame(Array.from({ length: 2 + g % 4 }, (_, i) => ({ name: 'x', race: (g + i) % 6 })), g, { events: true }) : E.newFight(g % 7, { name: 'x', race: g % 6 }, g);
    while (s.phase !== 'over') {
      if (s.phase !== 'haunt') for (const id of s.players[s.turn].hand) if (!E.isSpell(id)) why.add(E.blocked(s, id));
      for (const a of E.legalActions(s)) if (a.type === 'arcana' && a.target === undefined) { const q = structuredClone(s); q.players[q.turn].blight = 0; q.players[q.turn].hand.splice(q.players[q.turn].hand.indexOf(a.card), 1); const was = look(q); q.players[q.turn].hand.push(a.card); E.apply(q, a); assert.notEqual(look(q), was, E.CARDS[a.card].name); }
      E.apply(s, quickMove(s, 2));
    }
  }
  const ui = readFileSync(new URL('../src/main/assets/game/ui.js', import.meta.url), 'utf8'), reasons = ui.slice(ui.indexOf('function whyNot('), ui.indexOf('function preview('));
  for (const w of why) if (w) assert.match(reasons, new RegExp(`\\b${w}: T\\(`), w);
  assert.ok(why.size > 10);
});

test('a boss and the servants never work against each other', () => {
  const at = () => { const s = E.newFight(E.ABBESS, { name: 'x', race: 1 }, 4); s.players.forEach(p => { p.omen = { kind: 'warded', el: -1 }; p.life = 30; p.seal = -1; p.guard = 0; p.hand = []; }); hex(s, { last: 0, targets: [1] }); return s; };
  let s = at(); assert.deepEqual(E.weave(s, 2, { card: card(1, E.NOVA) }).targets, [0]); assert.deepEqual(E.weave(s, 0, { card: card(1, E.NOVA) }).targets, [1, 2]);
  s.spell = null; for (const i of [1, 2]) assert.deepEqual(E.weave(s, i, { card: card(1, E.SWELL) }).targets, [0], 'an opening is never aimed at a friend');
  s = at(); s.turn = 2; give(s, 2, relic(E.TITHE), arc(E.BLIGHT)); assert.ok(!E.isLegal(s, { type: 'arcana', card: arc(E.BLIGHT), target: 1 }));
  s.players[1].life = 60; E.apply(s, { type: 'arcana', card: relic(E.TITHE) }); assert.equal(s.players[1].life, 60); assert.equal(s.players[0].life, 27);
  s = at(); s.players[1].seal = arc(E.MIRROR); s.players[0].seal = arc(E.THIEF); s.turn = 2; give(s, 2, arc(E.HUSH)); E.apply(s, { type: 'arcana', card: arc(E.HUSH) }); assert.deepEqual([s.players[1].seal, s.players[0].seal], [arc(E.MIRROR), -1]); assert.equal(s.players[2].life, 34);
  s = at(); s.spell.heal = true; s.players[2].seal = arc(E.THIEF); s.turn = 1; passAll(s); assert.ok(s.players[1].life > 30 && s.players[2].seal >= 0, 'no stealing from the boss');
});

test('the Crow King takes a card each new round, and only one of two can cling on', () => {
  const s = E.newFight(E.CROWS, { name: 'x', race: 1 }, 9); hex(s, { last: 1, targets: [2], amt: 1 }); s.turn = 0; const n = s.players[0].hand.length, ev = passAll(s);
  const e = find(ev, 'steal'); assert.equal(e.length, 1); assert.equal(s.players[0].hand.length, n - 1); assert.ok(s.discard.includes(e[0].card));
  for (const [last, winner] of [[0, 0], [1, 1], [2, 1]]) { const q = E.newFight(E.ABBESS, { name: 'x', race: 1 }, 9); q.players.forEach(p => { p.omen = { kind: 'warded', el: -1 }; p.life = 3; p.seal = -1; }); q.players[2].life = 99; hex(q, { last, targets: [0, 1], amt: 20 }); q.turn = last ? 0 : 1; passAll(q); assert.deepEqual([q.phase, q.winner], ['over', winner]); }
});

test('on an Upside-Down Night the opener heals, and an opening Invert harms the next rival', () => {
  const s = table(4); s.event = E.UPSIDE; const open = f => E.weave(s, 0, { card: card(1, f) });
  assert.deepEqual([open(E.SWELL).heal, open(E.SWELL).targets, open(E.INVERT).heal, open(E.INVERT).targets], [true, [0], false, [1]]);
});

test('achievements: pictures exist, and clever bots earn all but the patient ones', () => {
  const art = f => existsSync(new URL(`../src/main/assets/game/art/${f.pic}.webp`, import.meta.url));
  for (const f of F.FEATS) assert.ok(art(f), f.pic); assert.equal(new Set(F.FEATS.map(f => f.id)).size, F.FEATS.length);
  const book = {}; let n = 0;
  for (let g = 0; g < 1400; g++) {
    const k = g % 7, s = g % 2 ? E.newFight(k, { name: 'x', race: (g / 7 | 0) % 6, charm: g % 4 > 1 ? -1 : (g >> 3) % 7, vows: E.VOWS.map(v => g % 3 ? v.cost.length : 0), secret: g % 8 - 1, night: 1 + (g >> 5) % 5 }, g) : E.newGame(Array.from({ length: 2 + (g >> 1) % 4 }, (_, i) => ({ name: 'x', race: ((g >> 1) + i) % 6 })), g, { events: true }), run = {};
    while (s.phase !== 'over') { const before = structuredClone(s), a = quickMove(s, .5), ev = E.apply(s, a); F.record(book, F.watch(run, before, a, ev, s, 0, { wins: n + 1, level: 2, lost: g % 4, fights: g })); }
    if (!s.boss && s.winner === 0) n++;
  }
  const open = F.FEATS.filter(f => !book.done[f.id]).map(f => f.id); assert.ok(open.every(id => ['plain', 'wall', 'quench', 'purist', 'swift', 'mortal', 'night5', 'signed', 'souls', 'sworn', 'hidden'].includes(id)), open.join());
  assert.deepEqual(F.record(book, ['first']), [], 'never twice');
});

test('every sound the game asks for is there', () => {
  const src = f => readFileSync(new URL('../src/main/assets/game/' + f, import.meta.url), 'utf8'), audio = src('audio.js'), ui = src('ui.js');
  const names = n => [...n.matchAll(/'([a-z]+-?\d?)'/g)].map(m => m[1]);
  const effects = names(audio.match(/const EFFECTS = \[(.*?)\]/)[1]), layers = names(audio.match(/const FILE = .*/)[0]);
  const music = [...audio.match(/const LOOP = \{[^]*?\};/)[0].matchAll(/(\w+): \d/g)].map(m => m[1]).filter(x => x !== 'boss6');
  for (const n of [...effects, ...layers, ...music, 'start', 'win', 'lose']) assert.ok(existsSync(new URL(`../src/main/assets/game/sound/${n}.ogg`, import.meta.url)), n);
  for (const m of ui.matchAll(/sfx\('([a-z]+)'/g)) assert.ok(effects.includes(m[1]), m[1]);
  assert.equal(music.length, 10);
});

// ---- getting stronger
const duel = (k, me = {}) => { const s = E.newFight(k, { name: 'x', race: 4, ...me }, 5); s.players.forEach(p => { p.omen = { kind: 'warded', el: -1 }; p.seal = -1; p.guard = 0; }); return s; };
test('vows make you stronger, and never the boss weaker', () => {
  const plain = E.newFight(0, { name: 'x', race: 4 }, 5), full = E.newFight(0, { name: 'x', race: 4, vows: E.VOWS.map(v => v.cost.length), charm: 1, charm2: 2 }, 5), me = s => s.players[0];
  assert.equal(me(full).max - me(plain).max, 25); assert.equal(E.handSize(me(full)) - E.handSize(me(plain)), 2); assert.equal(me(full).guard, 6);
  assert.deepEqual([full.players[1].life, E.handSize(full.players[1]), full.players[1].guard], [plain.players[1].life, E.handSize(plain.players[1]), plain.players[1].guard]);
  const opens = s => { s.spell = null; s.event = -1; return E.weave(s, 0, { card: card(1, E.NOVA) }).amt; }; assert.equal(opens(full) - opens(plain), 3);
  assert.equal(me(E.newFight(0, { name: 'x', race: 4, charm: 1, charm2: 2 }, 5)).charm2, -1, 'two charms need the vow');
  for (const [n, life] of [[0, 0], [2, 12]]) { const s = duel(0, { vows: [0, 0, 0, 0, n, 0, 0] }); me(s).life = 3; hex(s, { last: 1, targets: [0], amt: 30 }); s.turn = 0; passAll(s); assert.equal(me(s).life, life); if (n) { me(s).life = 3; me(s).guard = me(s).burn = 0; hex(s, { last: 1, targets: [0], amt: 30 }); s.turn = 0; passAll(s); assert.equal(s.winner, 1, 'only once'); } }
});
test('souls: only winning pays, and harder wins pay more', () => {
  for (let k = 0; k < 7; k++) for (let n = 1; n < 6; n++) { const w = E.souls(k, n); assert.equal(E.souls(k, n, true), 2 * w); if (k) assert.ok(w > E.souls(k - 1, n)); if (n > 1) assert.ok(w > E.souls(k, n - 1)); }
  const s = duel(E.LAST), b = s.players[1]; assert.equal(E.wornDown(s), 0); b.life = 0; assert.ok(Math.abs(E.wornDown(s) - 2 / 3) < .01); b.risen = true; b.life = 0; assert.equal(E.wornDown(s), 1); b.life = 999; assert.equal(E.wornDown(s), 0);
});
test('every night is harder than the one before', () => {
  assert.ok(E.BOSSES.every((b, k) => E.newFight(k, { name: 'x', race: 4, night: 2 }, 5).players.length > 2), 'nobody is alone on Night II');
  const look = n => { const s = E.newFight(1, { name: 'x', race: 4, night: n }, 5), b = s.players[1]; return [b.max, b.guard, E.handSize(b), E.powerOf(b, E.CARDS[0])]; };
  const all = [1, 2, 3, 4, 5].map(look); for (let n = 1; n < 5; n++) assert.ok(all[n].every((x, i) => x >= all[n - 1][i]) && all[n].some((x, i) => x > all[n - 1][i]), 'night ' + (n + 1));
});
test('each hidden card does what it says, once', () => {
  const at = (k, o = {}) => { const s = duel(0, { secret: k }); hex(s, { last: 1, targets: [0], amt: 9, ...o }); s.turn = 0; s.players[0].used = false; return s; }, go = s => E.apply(s, { type: 'secret' }), me = s => s.players[0];
  let s = at(E.GOODS), n = me(s).hand.length; go(s); assert.equal(me(s).hand.length, n + 3); assert.ok(!E.isLegal(s, { type: 'secret' })); assert.ok(me(s).used); passAll(s); assert.ok(!E.legalActions(s).some(a => a.type === 'secret'), 'once in a fight');
  s = at(E.DEBT); assert.equal(E.secretBlocked(s), 'whole'); me(s).life -= 30; n = me(s).life; go(s); assert.equal(me(s).life, n + 10);
  s = at(E.GLASS); n = me(s).life; go(s); assert.deepEqual([s.spell.targets, me(s).life], [[1], n - 4]);
  s = at(E.MASS); go(s); assert.equal(s.spell.amt, 18);
  s = at(E.SECOND); me(s).spent = true; go(s); assert.ok(E.awake(me(s))); E.apply(s, { type: 'power' }); assert.ok(!E.awake(me(s)));
  s = at(E.EYE); go(s); assert.ok(E.faceUp(s, 1)); passAll(s); assert.ok(E.faceUp(s, 1) && !E.faceUp(s, 0));
  s = at(E.MOONLESS); n = [s.round, me(s).life]; go(s); assert.deepEqual([s.round, me(s).life, s.leader], [n[0] + 1, n[1], 0]);
  s = duel(0, { secret: E.MASS }); s.turn = 0; assert.equal(E.secretBlocked(s), 'hex'); assert.ok(!E.newGame([{ name: 'a', race: 0 }, { name: 'b', race: 1 }], 1).players.some(p => p.secret >= 0));
});
test('every riddle can be solved', () => {
  const found = new Set();
  for (let g = 0; g < 900 && found.size < 7; g++) { const s = E.newFight(g % 6, { name: 'x', race: g % 6, vows: [5, 3, 3, 3, 3, 0, 1] }, g), run = {}; while (s.phase !== 'over') { const b = structuredClone(s), a = quickMove(s, .5), ev = E.apply(s, a); for (const k of F.discover(run, b, a, ev, s, 0, { lost: g })) found.add(k); } }
  assert.deepEqual([...found].sort(), [0, 1, 2, 3, 4, 5, 6]);
});

test('a card used as a guard is destroyed, and comes back only when nothing else is left to draw', () => {
  let s = null;
  for (let g = 0; !s; g++) { const t = E.newGame([{ name: 'a', race: 2 }, { name: 'b', race: 2 }], g); for (let k = 0; k < 40 && t.phase !== 'over' && !E.canGuard(t); k++) E.apply(t, E.legalActions(t)[0]); if (t.phase === 'weave' && E.canGuard(t)) s = t; }
  const me = s.turn, id = s.players[me].hand[0]; delete s.ash;   // a game saved by an older version has no ashes
  E.apply(s, { type: 'pass', guard: id });
  assert.deepEqual(s.ash, [id]); assert.ok(!s.discard.includes(id) && !s.deck.includes(id));
  const p = s.players[me]; p.guarded = false; s.discard = [s.deck.pop()]; s.deck = []; p.hand.length = E.handSize(p) - 1;
  E.refill(s, p); assert.deepEqual(s.ash, [id], 'the discards come first'); assert.ok(!p.hand.includes(id));
  s.deck = []; s.discard = []; p.hand.pop(); E.refill(s, p); assert.ok(p.hand.includes(id)); assert.deepEqual(s.ash, []);
});

test('a custom game follows the rules the table has set', () => {
  const seats = [0, 1, 2, 3].map(r => ({ name: 'P' + r, race: r, human: false }));
  const s = E.newGame(seats, 5, { house: { life: 80, hand: 7, openBonus: 6, strands: 4, swapCost: 0, stormRound: 2, darkEvery: 2, darkHarm: 9, eventEvery: 1, arcana: false, powers: false } });
  assert.deepEqual(s.players.map(p => p.life), seats.map(x => 80 + E.RACES[x.race].life));
  assert.ok(s.players.every(p => p.hand.length === E.handSize(p) && p.hand.length >= 7 && !E.awake({ ...p, life: 1 })));
  assert.ok([...s.deck, ...s.players.flatMap(p => p.hand)].every(E.isSpell));
  assert.ok(s.coming >= 0 && E.stormBonus({ ...s, round: 2 }) === 1 && E.stormBonus({ ...s, round: 1 }) === 0);
  assert.ok(E.darkness({ ...s, round: 3 }) === 1 && E.surge({ ...s, event: -1, round: 3 }) === 9 && E.finalStrand({ ...s, event: -1 }) === 4);
});

test('custom rules that make no sense are put right, and a standard game has none', () => {
  const plain = E.usualHouse(4);
  for (const x of [null, 7, {}, { life: 'x', hand: NaN, storm: 1 }]) assert.deepEqual(E.tidyHouse(x, 4), plain);
  const h = E.tidyHouse({ life: 1e9, hand: -3, strands: 5.4, stormRound: 0, darkEvery: 0 }, 4);
  assert.deepEqual([h.life, h.hand, h.strands, h.stormRound], [150, 3, 5, 0]); assert.ok(h.darkEvery > 0, 'one of the two always stays');
  const seats = [0, 1, 2].map(r => ({ name: 'P' + r, race: r })), a = E.newGame(seats, 9, { events: true }), b = E.newGame(seats, 9, { house: {} });
  assert.equal(a.house, undefined); delete b.house; assert.deepEqual(a, b, 'a custom game with nothing changed is the standard game');
});

test('games with any custom rules come to an end', () => {
  let r = 77; const rnd = n => (r = (r * 1103515245 + 12345) & 0x7fffffff) % n;
  for (let g = 0; g < 150; g++) {
    const house = { arcana: rnd(3) > 0, powers: rnd(3) > 0 }; for (const h of E.HOUSE) { const v = h.min + rnd((h.max - h.min) / h.step + 1 + (h.never ? 1 : 0)) * h.step; house[h.k] = v > h.max ? 0 : v; }
    const s = E.newGame(Array.from({ length: 2 + rnd(4) }, (_, i) => ({ name: 'P' + i, race: i })), g, { house, ghosts: rnd(2) > 0 });
    let moves = 0; while (s.phase !== 'over' && moves++ < 9000) { const a = quickMove(s); assert.ok(E.isLegal(s, a)); E.apply(s, a); }
    assert.equal(s.phase, 'over', JSON.stringify(house));
  }
});
