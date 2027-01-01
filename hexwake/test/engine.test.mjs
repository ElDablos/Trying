// Run with: node --test hexwake/test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from '../src/main/assets/game/engine.js';
import { LEVELS } from '../src/main/assets/game/ai.js';

const card = (el, form, high = 0) => (el * 6 + form) * 2 + high;
const arc = k => 72 + k * 2;
// Neutral table: Umbral players are avoided so racial effects stay out of the way unless wanted.
function table(n = 4, races = [0, 0, 0, 0, 0]) {
  const s = E.newGame(Array.from({ length: n }, (_, i) => ({ name: 'P' + i, race: races[i] })), 5);
  s.leader = s.turn = 0;
  s.players.forEach(p => { p.omen = { kind: 'warded', el: -1 }; p.life = 25; });
  return s;
}
const give = (s, i, ...ids) => { s.players[i].hand = ids; };
const hex = (s, o) => { s.phase = 'weave'; s.spell = { el: 1, form: 3, amt: 6, heal: false, targets: [1], brands: [], last: 0, strands: 1, ...o }; };
const find = (ev, t) => ev.filter(e => e.t === t);
const passAll = s => { const r = s.round; let ev = []; while (s.round === r && s.phase !== 'over') ev = ev.concat(E.apply(s, { type: 'pass' })); return ev; };

test('the deck is 96 cards and every spell pairing appears twice', () => {
  assert.equal(E.CARDS.length, 96);
  assert.equal(E.CARDS.filter(c => E.isSpell(c.id)).length, 72);
  assert.deepEqual([...new Set(E.CARDS.slice(0, 72).map(c => c.power))].sort(), [1, 2, 3, 4, 5]);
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

test('swapping costs 2 life, shows the card, and is refused when it would kill', () => {
  const s = table(); hex(s, {}); s.turn = 2;
  const id = s.players[2].hand[0], [e] = E.apply(s, { type: 'pass', swap: id });
  assert.equal(e.swap, id);
  assert.equal(s.players[2].life, 23);
  assert.equal(s.players[2].hand.length, 5);
  s.players[3].life = 2;
  assert.ok(!E.isLegal(s, { type: 'pass', swap: s.players[3].hand[0] }));
  s.players[3].life = 25; s.players[3].race = 2;
  assert.ok(!E.isLegal(s, { type: 'pass', swap: s.players[3].hand[0] }), 'Stoneborn cannot swap');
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
  const g = Math.ceil(E.CARDS[card(2, 0, 1)].power / 2);
  E.apply(s, { type: 'pass', guard: card(2, 0, 1) });
  assert.equal(s.players[1].guard, g); assert.equal(E.impact(s, s.spell, 1), g - 9); assert.equal(s.players[1].hand.length, 5, 'Tidefolk hold 6, less the guard');
  passAll(s);
  assert.equal(s.players[1].life, 25 - 9 + g); assert.equal(s.players[1].guard, 0);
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

test('a pass is remembered, and goes stale when the hex changes', () => {
  const s = table(4, [1, 1, 1, 1]), seen = () => s.players.map(p => p.passed).join('');
  hex(s, { el: 0, form: E.NOVA }); s.turn = 1;
  E.apply(s, { type: 'pass' }); assert.equal(seen(), '0100');
  s.players[3].rooted = true; give(s, 2, card(2, E.NOVA)); E.apply(s, { type: 'cast', card: card(2, E.NOVA) });
  assert.equal(seen(), '0201', 'the old pass is stale, the rooted player counts as passing now');
  assert.equal(s.turn, 0); E.apply(s, { type: 'pass' }); assert.equal(seen(), '1201');
  E.apply(s, { type: 'pass' }); assert.equal(seen(), '0000', 'a new round starts clean');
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

test('full games always finish with all 96 cards accounted for', () => {
  for (let g = 0; g < 600; g++) {
    const n = 2 + g % 4, s = E.newGame(Array.from({ length: n }, (_, i) => ({ name: '' + i, race: (g + i) % 6 })), g, { ghosts: g % 3 > 0 });
    let guard = 3000;
    while (s.phase !== 'over') {
      assert.ok(guard--, 'game never ended');
      E.apply(s, LEVELS[g % 10 ? 0 : 1].move(s));
      const all = [...s.deck, ...s.discard, ...s.players.flatMap(p => [...p.hand, ...(p.seal >= 0 ? [p.seal] : [])])];
      assert.equal(new Set(all).size, 96); assert.equal(all.length, 96);
      for (const p of s.players) assert.ok(p.life >= 0 && p.life <= p.max && p.alive === p.life > 0);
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
  for (const x of [...E.ARCANA, ...E.RACES, ...E.FORMS, ...E.BRANDS, ...E.SPARKS, ...E.POWERS]) assert.ok(md.includes(`| ${x.name} |`), x.name);
});
