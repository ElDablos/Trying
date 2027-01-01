// Balance simulator:  node hexwake/tools/sim.mjs [games] [level 0-2]
import * as E from '../src/main/assets/game/engine.js';
import { LEVELS } from '../src/main/assets/game/ai.js';
// optional 4th argument: rule overrides as JSON, 5th: player counts, e.g. '{"life":30}' 3,4
// "races": [life change for each race] works too
const { races: lives, ...over } = JSON.parse(process.argv[4] || '{}');
Object.assign(E.RULES, over); lives?.forEach((x, i) => { E.RACES[i].life = x; });
const counts = (process.argv[5] || '2,3,4,5').split(',').map(Number), offset = +process.argv[6] || 0;
const N = +process.argv[2] || 400, lv = +(process.argv[3] ?? 1);
const pick = E.shuffle;
const races = E.RACES.map(() => [0, 0]), pct = x => (100 * x).toFixed(1) + '%';
for (const n of counts) {
  let rounds = 0, strands = 0, landed = 0, fizz = 0, dmg = 0, final7 = 0, healed = 0, heals = 0, turns = 0, could = 0, casts = 0, forms = E.FORMS.map(() => 0), landR = 0, maxR = 0, firstOut = 0, lead = 0, selfhit = 0, swaps = 0, passes = 0, arc = E.ARCANA.map(() => 0), seal = E.ARCANA.map(() => 0), guards = 0, powers = 0, sparks = 0;
  for (let g = offset; g < offset + N; g++) {
    const r = { rng: g * 31337 + n }, ids = pick(r, [0, 1, 2, 3, 4, 5]);
    const s = E.newGame(ids.slice(0, n).map(x => ({ name: 'x', race: x })), g * 977 + n, { ghosts: !process.env.NO_GHOSTS, short: !!process.env.SHORT });
    let guard = 5000, out = 0;
    while (s.phase !== 'over') {
      if (!guard--) throw Error('no end');
      if (s.phase === 'weave') { turns++; if (E.legalActions(s).some(a => a.type === 'cast')) could++; }
      const opener = s.leader, rd = s.round;
      for (const e of E.apply(s, LEVELS[lv].move(s))) {
        if (e.t === 'cast') { casts++; forms[E.CARDS[e.card].form]++; }
        if (e.t === 'land') { landed++; strands += e.spell.strands; if (e.spell.strands === 7) final7++; if (e.spell.heal) heals++; if (e.spell.targets.includes(opener) && !e.spell.heal) lead++;
          for (const h of e.hits) h.n < 0 ? dmg -= h.n : healed += h.n; }
        if (e.t === 'pass') { passes++; if (e.swap !== undefined) swaps++; if (e.guard !== undefined) guards++; }
        if (e.t === 'power') powers++;
        if (e.t === 'spark') sparks++;
        if (e.t === 'arcana') arc[e.id]++;
        if (e.t === 'seal') seal[e.id]++;
        if (e.t === 'fizzle') fizz++;
        if (e.t === 'fall' && !out) { out = 1; firstOut += rd; }
      }
    }
    rounds += s.round; maxR = Math.max(maxR, s.round);
    s.players.forEach((p, i) => { races[p.race][1] += 1; races[p.race][0] += (i === s.winner ? n : 0); });
  }
  const R = landed + fizz;
  console.log(`${n}p rounds ${(rounds / N).toFixed(1)} (max ${maxR}, first out ${(firstOut / N).toFixed(1)}) strands ${(strands / landed).toFixed(1)} 7th ${pct(final7 / R)} fizzle ${pct(fizz / R)} heal ${pct(heals / R)} dmg/round ${(dmg / R).toFixed(1)} heal/round ${(healed / R).toFixed(1)} could-act ${pct(could / turns)} openerHit ${pct(lead / R)} casts/game ${(casts / N).toFixed(0)} passes that swap ${pct(swaps / passes)} guard ${pct(guards / passes)} powers/game ${(powers / N).toFixed(1)} sparks/game ${(sparks / N).toFixed(1)}\n   forms ${forms.map((x, i) => E.FORMS[i].name + ' ' + pct(x / casts)).join('  ')}\n   arcana per game ${E.ARCANA.map((x, i) => x.name + ' ' + (arc[i] / N).toFixed(2) + (x.kind === 'seal' ? '/' + (seal[i] / N).toFixed(2) + ' fired' : '')).join('  ')}`);
}
console.log('race strength (1.00 = fair): ' + E.RACES.map((r, i) => `${r.name} ${(races[i][0] / races[i][1]).toFixed(2)}`).join('  '));
console.log('RAW ' + JSON.stringify(races));
