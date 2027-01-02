// Run with: node --test pet/test/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
for (const f of ['data', 'sim', 'brain', 'talk', 'backup']) require(path.join(__dirname, '../src/main/assets/game/js', f + '.js'));
const T0 = new Date(2026, 5, 1, 9, 0).getTime();
const start = (seed = 1, mode) => { const S = SIM.newGame(T0, mode, seed); SIM.hatch(S, 'Test'); return S; };

// A stand-in player who checks in every `gap` minutes and looks after everything.
function live(S, days, gap, extra) {
  const log = []; const on = (e, a) => log.push([e, a, S.last]);
  for (let t = 0; t < days * 1440 && !S.pet.dead; t += gap) {
    SIM.advance(S, S.last + gap * SIM.MIN, on); const p = S.pet; if (p.dead) break; SIM.present(S);
    if (p.asleep) { SIM.setLight(S, false); continue; }
    while (p.poops.length) SIM.cleanMess(S, 0); while (p.sick) SIM.medicine(S); if (p.brat) SIM.scold(S);
    for (let i = 0; i < 6 && p.food < 85; i++) { const f = ['rice', 'apple', 'fish', 'corn'][i % 4]; S.inv[f] = 5; SIM.feed(S, f); }
    if (p.bladder > 30) SIM.toilet(S); if (p.clean < 75) { SIM.scrub(S, 100); SIM.rinse(S, 100); }
    while (p.fun < 85) SIM.play(S, 15, null); while (p.love < 85) { p.love += 5; }
    extra && extra(S);
  }
  return log;
}

test('a cared-for pet reaches every stage and dies of old age after three weeks or more', () => {
  const S = start(3), log = live(S, 60, 60, S => { S.pet.smart += 1; });
  assert.deepEqual(log.filter(l => l[0] === 'evolve').length, 4); assert.equal(S.pet.cause, 'age'); assert.equal(S.pet.species, 'hootle');
  const d = S.pet.age / SIM.DAY; assert.ok(d >= 24 && d <= 36, 'lived ' + d); assert.equal(log.filter(l => l[0] === 'ready').length, 1);
});
test('an abandoned pet survives a full day but not a week; gentle mode never kills', () => {
  for (let s = 1; s < 25; s++) {
    const S = start(s); live(S, 3, 60); SIM.advance(S, S.last + 26 * SIM.HOUR); assert.ok(!S.pet.dead, 'one day away killed it, seed ' + s);
    SIM.advance(S, S.last + 7 * SIM.DAY); assert.equal(S.pet.cause, 'neglect');
    const Q = start(s, 'gentle'); SIM.advance(Q, Q.last + 10 * SIM.DAY); assert.ok(!Q.pet.dead);
  }
});
test('checking in three or four times a day is enough to raise a happy adult', () => {
  let good = 0; for (let s = 1; s <= 20; s++) { const S = start(s); live(S, .1, 15); live(S, 6, 240, S => S.pet.charm++); assert.equal(S.pet.stage, 'adult'); if (S.pet.species === 'petalyn') good++; }
  assert.ok(good >= 14, good + '/20');
});
test('every adult form can be reached', () => {
  const got = new Set(); const run = (fn, days = 5.2) => { const S = start(7); live(S, days, 60, fn); got.add(S.pet.species); };
  for (const a of ['smart', 'fit', 'charm', 'wild']) { run(S => { S.pet[a] += 2; }); run(S => { S.pet[a] += 2; if (S.pet.stage === 'teen') S.pet.stageMiss = 4; }); }
  run(S => { S.pet.wild += 2; S.pet.stageMiss = 7; }); run(S => { S.pet.harvests = 12; }); run(S => { S.pet.nightTime = 900; S.pet.dayTime = 100; });
  run(S => { S.pet.smart = S.pet.fit = S.pet.charm = 50; S.pet.disc = 90; });
  const all = Object.keys(DATA.SPECIES).filter(k => DATA.SPECIES[k].stage === 'adult'); assert.deepEqual([...got].sort(), all.sort());
});
test('the forecast matches what really happens', () => {
  for (let s = 1; s < 15; s++) {
    const S = start(s); live(S, 1.3, 60); S.sitter = false; const f = SIM.forecast(S, 30), before = JSON.stringify(S); assert.equal(before, JSON.stringify(S));
    const real = []; SIM.advance(S, S.last + 30 * SIM.HOUR, (e, a) => real.push([e === 'need' ? 'need-' + a : e, S.last]));
    for (const n of f.out.filter(n => !/trip|garden/.test(n.key))) assert.ok(real.some(r => r[0] === n.key && r[1] === n.at), n.key);
    assert.ok(f.out.length > 0 && f.line.length > 30);
  }
});
test('time catches up the same way in one jump or many', () => {
  const A = start(5), B = start(5); SIM.advance(A, A.last + 9 * SIM.HOUR); for (let i = 0; i < 540; i++) SIM.advance(B, B.last + SIM.MIN); assert.equal(JSON.stringify(A), JSON.stringify(B));
});
test('turning the clock back does not break the save', () => { const S = start(); SIM.advance(S, S.last - SIM.DAY); assert.equal(SIM.advance(S, S.last + SIM.HOUR), 60); });
test('tricks are learned from praise', () => {
  let tries = []; for (let s = 1; s <= 40; s++) { const S = start(s); S.pet.stage = 'child'; S.pet.fun = 100; BRAIN.addCue(S, 'hop'); let n = 0; for (; n < 400; n++) { S.pet.energy = S.pet.fun = 100; const r = BRAIN.obey(S, 'hop'); if (r.trick && BRAIN.teach(S, 'hop', r.i, r.trick === 'jump') === 'mastered') break; } assert.equal(BRAIN.mastery(S, 'hop').trick, 'jump'); tries.push(n); }
  tries.sort((a, b) => a - b); assert.ok(tries[20] >= 5 && tries[20] <= 40, 'median tries ' + tries[20]);
});
test('Mind Reader learns a predictable player', () => { const S = start(); S.pet.smart = 60; let w = 0; for (let i = 0; i < 200; i++) { const you = i % 3, it = BRAIN.rpsGuess(S); if (i > 40 && it === (you + 1) % 3) w++; BRAIN.rpsLearn(S, you); } assert.ok(w > 110, w); });
test('friend codes survive a round trip and reject typos', () => {
  for (let s = 1; s < 60; s++) { const S = start(s); S.pet.name = 'Bean ' + s; const c = SIM.encodeFriend(S.pet), f = SIM.decodeFriend(c); assert.deepEqual(f.g, S.pet.g); assert.equal(f.name, S.pet.name); assert.equal(f.species, 'blip'); }
  const S = start(2), c = SIM.encodeFriend(S.pet); assert.equal(SIM.decodeFriend('ZZZ'), null); assert.equal(SIM.decodeFriend(c.slice(0, 4) + (c[4] === 'A' ? 'B' : 'A') + c.slice(5)), null); assert.equal(SIM.decodeFriend('💥'), null);
});
test('families: pairing makes an egg with inherited genes and the parent goes in the album', () => {
  const S = start(4); live(S, 6, 60); S.pet.bond = 80; const f = SIM.stranger(S); assert.ok(SIM.pair(S, f)); const a = S.pet.g, k = S.next.g; assert.ok(['coat', 'accent', 'pattern', 'eye'].filter(x => k[x] === a[x] || k[x] === f.g[x]).length >= 2);
  SIM.nextGeneration(S); assert.equal(S.album[0].how, 'retired'); assert.equal(S.egg.gen, 2); SIM.hatch(S, 'Two'); assert.equal(S.pet.gen, 2);
});
test('chat remembers names, facts and words', () => {
  const S = start(); S.pet.stage = 'adult'; BRAIN.chat(S, 'My name is Zoë'); assert.equal(S.owner, 'Zoë'); assert.match(BRAIN.chat(S, 'who am i?').text, /Zoë/);
  BRAIN.chat(S, 'I like rainy sundays'); assert.equal(S.pet.brain.facts.like, 'rainy sundays'); BRAIN.chat(S, 'spaceship'); BRAIN.chat(S, 'spaceship'); assert.equal(S.pet.brain.words.spaceship, 2);
  BRAIN.addCue(S, 'hop'); assert.equal(BRAIN.chat(S, 'hop please').cue, 'hop'); assert.ok(BRAIN.chat(S, '(((').text);
});
test('garden, trips and wishes', () => {
  const S = start(); assert.ok(SIM.plant(S, 0, 'carrot')); assert.equal(SIM.harvest(S, 0), null); SIM.water(S, 0); live(S, .3, 30); assert.equal(SIM.harvest(S, 0).n, 3);
  Object.assign(S.pet, { asleep: false, sick: 0, energy: 80, food: 80 }); assert.ok(SIM.startTrip(S, 'park')); assert.equal(SIM.endTrip(S), null); SIM.advance(S, S.last + 21 * SIM.MIN); assert.ok(SIM.endTrip(S).tale); SIM.newDay(S); assert.equal(S.daily.wishes.length, 3); assert.ok(SIM.gift(S)); assert.equal(SIM.gift(S), null);
});
test('ripeIn predicts harvest time, and pictures come from real memories', () => {
  const S = start(); assert.ok(SIM.plant(S, 0, 'carrot')); SIM.water(S, 0); const ms = SIM.ripeIn(S, 0); SIM.advance(S, S.last + ms + 5 * SIM.MIN); assert.ok(S.garden[0].grow >= 1); assert.ok(ms < 20 * SIM.HOUR);
  S.owner = 'Sam'; assert.ok(BRAIN.memories(S).some(m => m.text === 'Sam and me')); for (let i = 0; i < 20; i++) BRAIN.drawPicture(S); assert.equal(S.art.length, 12); assert.notEqual(S.art[0].text, S.art[1].text);
});
test('pacing: bond, character and coins cannot be rushed in one sitting', () => {
  const S = start(); S.pet.stage = 'child'; SIM.settle(S); const b = S.pet.bond; for (let i = 0; i < 5000; i++) { SIM.stroke(S); SIM.settle(S); } assert.ok(S.pet.bond <= b + 10 && S.pet.charm <= 12);
  SIM.advance(S, S.last + SIM.DAY); const c = S.pet.bond; for (let i = 0; i < 5000; i++) { SIM.stroke(S); SIM.settle(S); } assert.ok(S.pet.bond > c + 5, 'grows again the next day');
  SIM.newDay(S); const m = S.coins; for (let i = 0; i < 40; i++) SIM.earn(S, 30); assert.ok(S.coins - m <= 6 * 30 + 34 * 8);
});
test('a behaviour that is resting is never chosen, however much it was praised', () => {
  const S = start(); S.pet.stage = 'child'; S.pet.brain.habit.sing = 1.6; S.pet.fun = S.pet.love = S.pet.food = 95; const seen = new Set();
  for (let i = 0; i < 4000; i++) seen.add(BRAIN.decide(S, { room: 'living', last: '', fresh: k => k === 'sing' ? 0 : 1 }));
  assert.ok(!seen.has('sing')); assert.ok(seen.size > 12, 'plenty of other things to do');
});
test('cooking: every recipe is reachable, perfect timing doubles it, and nothing is conjured from an empty cupboard', () => {
  for (const [k, id] of Object.entries(DATA.RECIPES)) { const [a, b] = k.split('+'), S = start(); assert.equal([a, b].sort().join('+'), k); assert.ok(DATA.FOODS[a] && DATA.FOODS[b] && DATA.FOODS[id], k); S.inv = {}; assert.equal(SIM.cook(S, a, b, 3), null); S.inv = { [a]: 1, [b]: 1 }; const r = SIM.cook(S, b, a, 3); assert.equal(r.id, id); assert.deepEqual(S.inv, { [id]: 2 }); }
  const S = start(); S.inv = { milk: 1 }; assert.equal(SIM.cook(S, 'milk', 'milk', 3), null); S.inv = { milk: 2 }; assert.equal(SIM.cook(S, 'milk', 'milk', 3).id, 'mush');
});
test('special days give one present each, and postcards change the trip', () => {
  const S = start(), t = new Date(2026, 11, 31, 20).getTime(); assert.ok(SIM.occasion(S, t).hat); assert.equal(SIM.occasion(S, t), null); assert.equal(SIM.occasion(S, t + 6 * SIM.HOUR), null, 'New Year is one party over two days'); assert.equal(SIM.festival(new Date(2026, 4, 5).getTime()), null);
  Object.assign(S.pet, { stage: 'child', energy: 90, food: 90, asleep: false }); assert.ok(SIM.startTrip(S, 'park')); assert.equal(SIM.tripCard(S), null); S.last += 11 * SIM.MIN; assert.ok(SIM.tripCard(S)); assert.ok(SIM.answerCard(S, 0).text); assert.equal(SIM.answerCard(S, 1), null, 'only one answer'); S.last += 10 * SIM.MIN; assert.ok(SIM.endTrip(S).card.text);
  for (const k in DATA.TRIPS) for (const c of DATA.POSTCARDS[k]) for (const o of c.slice(1)) assert.ok(SIM.TRAITS.includes(o[1]) || DATA.TRAITS[o[1]], o[1]);
});
test('star map: pages need their goal and a day between them, and end with the lantern', () => {
  const S = start(); assert.equal(SIM.turnPage(S, T0), null); Object.assign(S.count, { meals: 9, harvest: 1, games: 9, trips: 1, tricks: 1 }); S.book = { pie: 1, tart: 1, salad: 1 }; Object.assign(S.pet, { bond: 90, stage: 'teen' });
  let t = T0, n = 0; while (SIM.turnPage(S, t)) { n++; assert.equal(SIM.turnPage(S, t + SIM.HOUR), null, 'one a day'); t += SIM.DAY; } assert.equal(n, DATA.STORY.length); assert.equal(S.use.yard, 'lantern'); assert.equal(SIM.chapter(S, t), null);
});
test('old saves gain the new furniture without losing anything', () => {
  const S = start(), O = JSON.parse(JSON.stringify(S)); for (const k in DATA.DECOR) { delete O.own[k]; delete O.use[k]; } delete O.story; assert.deepEqual(SIM.upgrade(O), S); O.use.corner = 'tank'; assert.equal(SIM.upgrade(O).use.corner, 'tank');
});
test('backup codes bring everything back, refuse rubbish, undo the preview clock and carry no markup', async () => {
  const S = start(5); live(S, 6, 180); const code = await BACKUP.pack(S), R = await BACKUP.unpack('my blipkin: ' + code.replace(/(.{60})/g, '$1\n')); S.skew = 0; assert.deepEqual(R.inv, S.inv); assert.equal(R.pet.age, S.pet.age); assert.equal(R.last, S.last); assert.ok(code.length < 40000, 'fits in a message: ' + code.length);
  for (const bad of ['', 'hello', 'BLIP1.', 'BLIP1.abcd', code.slice(0, 400), await BACKUP.pack({ v: 1 }), await BACKUP.pack({ ...S, pet: { ...S.pet, species: 'x' } })]) assert.equal(await BACKUP.unpack(bad), null);
  S.skew = 5 * SIM.DAY; S.pet.name = '<img src=x onerror=alert(1)>'; S.inv['"><b>'] = 1; const Q = await BACKUP.unpack(await BACKUP.pack(S)); assert.equal(Q.last, S.last - 5 * SIM.DAY); assert.equal(Q.skew, 0); assert.doesNotMatch(JSON.stringify(Q), /[<>]/);
});
test('memories: real events come back later, never twice in a week, and babies do not reminisce', () => {
  const S = start(); SIM.remember(S, 'a', 'star', 'we caught a star'); SIM.remember(S, 'a', 'star', 'again'); assert.equal(S.pet.past.length, 2); assert.equal(SIM.recall(S, T0 + SIM.HOUR), null, 'too soon');
  assert.equal(BRAIN.reminisce(S, T0 + 7 * SIM.DAY), null); S.pet.stage = 'adult'; const r = BRAIN.reminisce(S, T0 + 7 * SIM.DAY); assert.match(r.text, /star|name/); assert.equal(SIM.recall(S, T0 + 7 * SIM.DAY + SIM.HOUR), null, 'not all at once');
  assert.ok(SIM.recall(S, T0 + 8 * SIM.DAY)); assert.equal(SIM.recall(S, T0 + 9 * SIM.DAY), null, 'both told this week'); for (let i = 0; i < 99; i++) SIM.remember(S, 'x' + i, 'star', 'x'); assert.equal(S.pet.past.length, 40); assert.equal(S.pet.past[0].id, 'hatch');
});
test('character shows: strong traits bring their own habits, others never do them', () => {
  const S = start(), n = {}, run = v => { for (const k of SIM.TRAITS) S.pet.g[k] = v; for (let i = 0; i < 1500; i++) for (const room of ['living', 'kitchen', 'garden']) { const a = BRAIN.decide(S, { room, snack: true }); n[a] = (n[a] || 0) + 1; } }; Object.assign(S.pet, { stage: 'adult', clean: 90, food: 90, energy: 90 });
  run(50); for (const k of ['sweep', 'mud', 'flex', 'shy', 'sneak']) assert.ok(!n[k], k); run(90); for (const k of ['sweep', 'flex', 'sneak']) assert.ok(n[k] > 20, k); assert.ok(!n.shy && !n.mud); run(10); assert.ok(n.shy > 20 && n.mud > 20);
});
test('the housemate grows up, never starves, makes friends slowly and outlives a generation', () => {
  const S = start(3); assert.equal(SIM.moveIn(S, 0, 'Pea'), null, 'not while your pet is a baby'); Object.assign(S.pet, { stage: 'child', age: 2 * SIM.DAY, stageAge: 0 }); const [g] = SIM.doorstep(S); assert.equal(SIM.doorstep(S)[0], g); assert.ok(SIM.moveIn(S, 0, 'Pea')); assert.equal(SIM.moveIn(S, 1, 'Two'), null, 'one at a time');
  for (let i = 0; i < 40; i++) SIM.friendly(S, 2); assert.equal(S.mate.rel, 23, 'eight a day'); live(S, 10, 240); assert.equal(S.mate.stage, 'adult'); assert.ok(S.mate.food >= 5 && DATA.SPECIES[S.mate.species].stage === 'adult');
  S.mate.rel = 90; SIM.nextGeneration(S); assert.equal(S.mate.name, 'Pea'); assert.equal(S.mate.rel, 35); SIM.advance(S, S.last + SIM.DAY);
});
test('sharing can be taught, and greedy pets find it harder', () => {
  const S = start(3); Object.assign(S.pet, { stage: 'child', age: 2 * SIM.DAY }); SIM.moveIn(S, 0, 'Pea'); S.pet.g.greedy = 95; const a = SIM.shareOdds(S); S.pet.g.greedy = 5; const b = SIM.shareOdds(S); assert.ok(b > a + .3); S.pet.g.greedy = 95; for (let i = 0; i < 5; i++) SIM.taughtShare(S, false, false); assert.ok(SIM.shareOdds(S) > a + .3); for (let i = 0; i < 20; i++) SIM.taughtShare(S, true, false); assert.ok(SIM.shareOdds(S) < a);
  S.mate.food = 20; assert.equal(SIM.share(S, 0), true); assert.equal(S.mate.food, 55); S.inv = { apple: 1 }; assert.ok(SIM.feedMate(S, 'apple')); assert.ok(!S.inv.apple); assert.ok(!SIM.feedMate(S, 'apple'));
});
test('walks: cost a little, pay twice a day, and wild creatures are remembered', () => {
  const S = start(); assert.ok(!SIM.canWalk(S, 'park'), 'babies stay home'); Object.assign(S.pet, { stage: 'child', energy: 90, food: 90 }); assert.ok(SIM.canWalk(S, 'park')); assert.ok(!SIM.canWalk(S, 'ruins')); assert.deepEqual([1, 2, 3].map(() => SIM.beginWalk(S)), [true, true, false]); assert.equal(S.pet.energy, 60);
  assert.equal(SIM.meetWild(S, 'duck'), true); assert.equal(SIM.meetWild(S, 'duck'), false); for (const b of Object.keys(DATA.WILD).slice(1, 8)) SIM.meetWild(S, b); assert.ok(S.ach.wild); SIM.endWalk(S, 'park', true); assert.equal(S.count.trips, 1);
  for (const k in DATA.TRIPS) for (const dark of [true, false]) assert.ok(Object.values(DATA.WILD).filter(w => w[1] === k && (w[2] === 'any' || (w[2] === 'night') === dark)).length >= 2, k);
});
test('offline copy of the browser version lists every file it needs', () => {
  const fs = require('fs'), dir = __dirname + '/../src/main/assets/game/', sw = fs.readFileSync(dir + 'sw.js', 'utf8'), need = [...fs.readFileSync(dir + 'index.html', 'utf8').matchAll(/(?:script src|link rel="stylesheet" href)="([^"]+)"/g)].map(m => m[1]);
  assert.ok(need.length > 15); for (const f of need) assert.ok(sw.includes(`'${f}'`), f); for (const [, f] of sw.match(/FILES = \[(.*?)\]/)[1].matchAll(/'([^']+)'/g)) assert.ok(fs.existsSync(dir + f), f);
});
test('mischief: sometimes, never from babies, and a fair thumbs down makes it rarer', () => {
  const S = start(), p = S.pet, ctx = { room: 'living', fresh: () => 1 }, rate = () => { let n = 0; for (let i = 0; i < 4000; i++) n += BRAIN.decide(S, ctx) === 'naughty'; return n / 4000; };
  assert.equal(rate(), 0); Object.assign(p, { stage: 'child', disc: 20, energy: 80, food: 80, fun: 70, clean: 80, love: 80, bladder: 0 }); const wild = rate(); assert.ok(wild > .03 && wild < .3, wild);
  const love = p.love; for (let i = 0; i < 6; i++) { SIM.caught(S, false); BRAIN.reinforce(S, 'bad-scribble', false); BRAIN.reinforce(S, 'bad-rasp', false); } assert.ok(p.love > love - 8); assert.ok(rate() < wild / 3); const d = p.disc; SIM.caught(S, true); assert.ok(p.disc < d);
});
test('playdates: friendship grows slowly, favourites are found, one thank-you a day', () => {
  const S = start(), f = SIM.stranger(S); S.pet.stage = 'child'; SIM.addFriend(S, f); let up = 0; for (let i = 0; i < 10; i++) up += SIM.playdate(S, f, 1).up; assert.ok(up <= 22 && f.rel <= 22); assert.equal(SIM.relWord(f.rel), 'Friends');
  const k = SIM.favOf(f); assert.ok(DATA.FOODS[k]); S.inv[k] = 1; assert.ok(SIM.guestSnack(S, f, k).fav && f.favk && !S.inv[k]); assert.equal(SIM.guestSnack(S, f, k), null); assert.ok(SIM.guestGift(S, f, 9)); assert.equal(SIM.guestGift(S, f, 9), null);
});
test('first steps: only a brand new game is guided, never an old save', () => {
  assert.deepEqual(SIM.newGame(Date.now(), 'classic').first, {}); const old = SIM.newGame(Date.now(), 'classic'); delete old.first; const S = SIM.upgrade(old) || old; assert.equal(S.first, undefined);
});
test('an old pet waits three days for a goodbye, and what it leaves behind reaches the next one', () => {
  const S = start(4); Object.assign(S.pet, { stage: 'elder', species: 'mewsy', age: 40 * SIM.DAY, food: 90, love: 90, fun: 90, clean: 90 }); S.pet.brain.known = {}; const seen = [], on = e => seen.push(e);
  SIM.advance(S, S.last + SIM.HOUR, on); assert.ok(S.pet.ready && !S.pet.dead && seen.includes('ready'));
  live(S, 2, 60); assert.ok(!S.pet.dead, 'left before three days'); SIM.sayGoodbye(S, 'brave'); assert.equal(S.pet.cause, 'age'); assert.ok(S.ach.farewell);
  SIM.nextGeneration(S); assert.equal(S.album[0].how, 'age'); assert.ok(S.egg.g.brave >= 75); SIM.hatch(S, 'Next'); assert.ok(S.pet.past.some(m => m.id === 'heir' && /Test left me its courage/.test(m.x)));
});
test('house secrets live apart from the daily treasure count', () => {
  const S = start(5); S.found = { d: '2026-1-1', n: 2, fridge: 3 }; delete S.secrets; SIM.upgrade(S); assert.deepEqual(S.secrets, { fridge: 3 }); assert.deepEqual(S.found, { d: '2026-1-1', n: 2 });
});
test('clothes: one thing per place, ages fit, and an old hat finds its new place', () => {
  const S = start(6); assert.deepEqual(SIM.outfit(S), ['nappy']); S.use = { ...S.use, hat: 'party', face: 'glasses', neck: 'scarf', hands: 'gloves', body: 'tee', hold: 'cane' }; assert.deepEqual(SIM.outfit(S), ['tee', 'scarf', 'glasses', 'gloves', 'party']); assert.equal(SIM.wear(S, 'crown'), true); assert.ok(!SIM.outfit(S).includes('party')); assert.ok(S.ach.dressed);
  S.pet.stage = 'elder'; SIM.upgrade(S); assert.ok(SIM.outfit(S).includes('cane') && S.own.hat.includes('cane')); S.dye = { scarf: 'pink' }; assert.ok(SIM.outfit(S).includes('scarf:pink'));
  const O = start(7); for (const k of ['face', 'neck', 'body', 'hands', 'hold']) delete O.use[k]; delete O.pet.dressed; O.pet.stage = 'child'; O.use.hat = 'scarf'; O.own.hat = ['scarf']; for (const k of ['tub', 'fridge']) { delete O.own[k]; delete O.use[k]; } SIM.upgrade(O); assert.equal(O.use.hat, null); assert.equal(O.use.neck, 'scarf'); assert.equal(O.use.tub, 'white'); assert.deepEqual(O.own.fridge, ['mint']);
});
test('every room can be changed and every piece has a price, a name and somewhere to go', () => {
  const S = start(8); for (const l of Object.values(DATA.ROOMSET)) for (const k of l) { const b = k.split('_')[0]; assert.ok(DATA.SETNAME[b]); assert.ok(b === 'wall' || b === 'floor' || DATA.DECOR[b], k); assert.ok(Array.isArray(S.own[b]), k); } for (const [k, h] of Object.entries(DATA.HATS)) { assert.ok(DATA.SLOTS[h[2] || 'head'], k); assert.ok(h[1] >= 0); } for (const k in DATA.DYE) assert.ok(DATA.HATS[k], k);
});
test('village: three errands a day, friendship has a daily limit, presents come once, and nothing can be bought and sold for profit', () => {
  const S = start(9); S.pet.stage = 'teen'; S.pet.species = 'lulu'; const kinds = new Set();
  for (let d = 0; d < 40; d++) { S.last += SIM.DAY; S.inv = {}; const T = SIM.town(S); assert.equal(T.jobs.length, 3); assert.equal(new Set(T.jobs.map(j => j.w)).size, 3); for (const j of T.jobs) { kinds.add(j.k); assert.ok(DATA.TOWN[j.w] && j.w !== 'luna' && !(j.k === 'parcel' && j.w === 'posy')); assert.ok(!SIM.jobDone(S, j) || j.k === 'dress'); if (j.k === 'bring') S.inv[j.f] = j.n; j.have = 1; S.use.hat = 'party'; S.use.face = 'glasses'; S.use.neck = 'scarf'; if (!j.done) assert.ok(SIM.jobDone(S, j).c > 0); assert.equal(SIM.jobDone(S, j), null); } }
  assert.equal(kinds.size, 4); assert.ok(S.ach.errands); const r = S.town.rel.luna || 0; for (let i = 0; i < 9; i++) SIM.befriend(S, 'luna', 9); assert.equal(S.town.rel.luna - r, 22); S.last += SIM.DAY; const b = SIM.befriend(S, 'luna', 22); assert.equal(b.perk, 'wizard');
  S.inv = { star: 2 }; assert.equal(SIM.giveTo(S, 'luna', 'star').fav, true); assert.equal(SIM.giveTo(S, 'luna', 'star'), null);
  for (const k in DATA.CROPS) assert.ok(Math.floor(DATA.FOODS[k].price * .9) < DATA.FOODS[k].price); assert.ok(!DATA.CROPS[SIM.offer(S, 'crumb').k]); while (!SIM.marketDay(S.last)) S.last += SIM.DAY; SIM.town(S); S.inv = { cake: 1, corn: 20 }; assert.equal(SIM.sell(S, 'cake'), 0); let n = 0; while (SIM.sell(S, 'corn')) n++; assert.equal(n, 12);
  for (const id in DATA.TOWN) { const t = DATA.TOWN[id]; assert.ok(DATA.HATS[t.perk] && DATA.SPECIES[t.sp]); for (const w of t.wear) assert.ok(DATA.HATS[w.split(':')[0]], w); for (const f of t.likes) assert.ok(DATA.FOODS[f]); }
});
test('village jobs pay once a day, one bauble a day, and everybody is out on New Year\'s Eve', () => {
  const S = start(4); S.last = new Date(2026, 11, 20, 12).getTime(); const c = S.coins, a = SIM.shift(S, 'tock', 3); assert.equal(a.c, 22); assert.ok(S.coins >= c + 22); assert.equal(SIM.shift(S, 'tock', 3).c, undefined); assert.equal(SIM.shift(S, 'crumb', 3).food, 'cake');
  for (let i = 0; i < 8; i++) { S.last = new Date(2026, 11, 20 + i, 12).getTime(); assert.ok(SIM.treeTime(S)); assert.equal(SIM.treeTime(S), null); } assert.equal(S.town.baub.length, 8); assert.ok(S.ach.bauble); S.last = new Date(2027, 0, 2, 12).getTime(); SIM.treeTime(S); assert.equal(S.town.baub.length, 9); S.last = new Date(2027, 11, 5, 12).getTime(); SIM.treeTime(S); assert.equal(S.town.baub.length, 1);
  for (const id in DATA.TOWN) { assert.ok(SIM.about(id, new Date(2026, 11, 31, 23).getTime()), id); assert.ok(SIM.about(id, new Date(2027, 0, 1, 1).getTime()), id); } assert.ok(!SIM.about('crumb', new Date(2027, 0, 1, 4).getTime()));
});
test('neighbours visit when they know you, once a day, and every recipe and crop is real', () => {
  const S = start(6); S.last = new Date(2027, 5, 9, 12).getTime(); assert.equal(SIM.mayCall(S), null); SIM.town(S); assert.equal(SIM.invite(S, 'bruno'), false); S.town.rel.bruno = 45; assert.ok(SIM.invite(S, 'bruno')); assert.equal(SIM.invite(S, 'bruno'), false); assert.equal(SIM.mayCall(S), 'bruno');
  const f = SIM.caller(S, 'bruno'), r = S.town.rel.bruno; assert.equal(SIM.mayCall(S), null); S.inv.fish = 1; assert.equal(SIM.guestSnack(S, f, 'fish').fav, true); assert.ok(S.town.rel.bruno > r); assert.ok(SIM.guestGift(S, f, 9)); assert.equal(SIM.guestGift(S, SIM.caller(S, 'bruno'), 9), null); assert.ok(!S.friends.some(q => q.town));
  let came = 0; for (let i = 0; i < 40; i++) { S.last += SIM.DAY; if (SIM.mayCall(S) === 'bruno') came++; } assert.ok(came > 12 && came < 36, 'came ' + came);
  for (const [k, d] of Object.entries(DATA.RECIPES)) { const p = k.split('+'); assert.deepEqual([...p].sort(), p, k); for (const q of p) assert.ok(DATA.FOODS[q] && !DATA.FOODS[q].dish, k); assert.ok(DATA.FOODS[d], d); } for (const k in DATA.FOODS) if (DATA.FOODS[k].dish && k !== 'mush') assert.ok(Object.values(DATA.RECIPES).includes(k), k + ' can be cooked'); for (const c in DATA.CROPS) assert.ok(DATA.FOODS[c]);
});
test('a neighbour who is like family gives one keepsake, once, and it is theirs', () => {
  const S = start(6); S.last = new Date(2027, 5, 9, 12).getTime(); SIM.town(S); let got = [];
  for (let i = 0; i < 9; i++) { S.last += SIM.DAY; SIM.town(S); const r = SIM.befriend(S, 'tock', 22); if (r.keep) got.push(r.keep); } assert.deepEqual(got, ['cog']); assert.equal(S.keep.cog, 1);
  for (const id of Object.keys(DATA.TOWN).filter(k => !DATA.TOWN[k].market)) assert.equal(Object.values(DATA.KEEPSAKES).filter(k => k[2] === id).length, 1, id);
});
test('it learns from plain sentences, answers, corrects itself, asks and forgets', () => {
  const S = start(); S.pet.stage = 'adult'; const say = t => BRAIN.chat(S, t).text, T = () => TALK.book(S.pet.brain);
  say('My dog is called Rex.'); assert.equal(T().dog.v, 'Rex'); assert.match(say('What is my dog called?'), /Rex/); assert.match(say('who is Rex?'), /your dog/); assert.match(say('My dog is called Max'), /Rex.*Max/); assert.match(say('what is my dog called'), /Max/);
  say('Paris is a very big city'); assert.match(say('What is Paris?'), /big city/); assert.match(say('What is a zorble?'), /zorble/); assert.ok(S.pet.brain.ask); say('It is a kind of hat'); assert.match(say('what is a zorble?'), /kind of hat/);
  say('I have a cat'); say('Biscuit'); assert.match(say('do you remember my cat'), /Biscuit/); say('forget my cat'); assert.ok(!T().cat);
  assert.notEqual(BRAIN.chat(S, 'I feel bad today').act, 'scold'); assert.equal(S.pet.brain.facts.mood.f, 'low'); S.last += 6 * SIM.HOUR; assert.match(BRAIN.hello(S, 6), /better/); assert.doesNotMatch(BRAIN.hello(S, 6), /better/);
  say('my birthday is 12 March'); assert.deepEqual(S.pet.brain.facts.bday, [3, 12]); S.last = new Date(2027, 2, 12, 9).getTime(); assert.match(BRAIN.hello(S, 1), /birthday/i);
  assert.match(say('what is 7 + 5?'), /12|13/); assert.match(say('I hate spiders'), /spiders/i); assert.match(say('what do i hate'), /spiders/i); say('my favourite colour is green'); assert.match(say('what is my favourite colour?'), /green/i);
  // the older replies still work
  assert.match(say('who are you?'), /Test/); assert.equal(BRAIN.chat(S, 'bad pet').act, 'scold'); assert.equal(BRAIN.chat(S, 'i love you').act, 'love'); assert.equal(BRAIN.chat(S, 'good night').act, 'bed'); assert.ok(say('tell me a story')); assert.match(say('how old are you'), /days/); assert.equal(BRAIN.chat(S, 'good boy').act, 'praise');
  assert.match(say('My name is Ann'), /Ann/); assert.equal(S.owner, 'Ann'); assert.ok(!T().name); assert.match(say('i want to die'), /trust/);
  for (let i = 0; i < 80; i++) say(`thing${i} is number ${i}`); assert.ok(Object.keys(T()).length <= 60);
  const K = start(3); assert.ok(BRAIN.chat(K, 'my dog is called Rex').text.length < 12); assert.equal(TALK.book(K.pet.brain).dog.v, 'Rex'); K.pet.stage = 'child'; assert.match(BRAIN.chat(K, 'who is rex').text, /dog/);
  const W = start(4); W.pet.stage = 'adult'; const q = []; for (let i = 0; i < 60; i++) { const a = TALK.wonder(W); if (a) { q.push(a); W.pet.brain.ask = null; } } assert.equal(q.length, 3); assert.equal(new Set(q).size, 3);
});

test('talk: good news stays good, facts work backwards, plans are asked about, odd words are safe', () => {
  const S = start(); S.pet.stage = 'adult'; const say = t => BRAIN.chat(S, t).text;
  say('Rex is my dog'); assert.match(say('what is my dog called?'), /Rex/); say('My sisters name is Ann'); assert.match(say('who is Ann?'), /sister/);
  assert.match(say("I'm not tired"), /good/i); assert.equal(S.pet.brain.facts.mood ?? null, null);
  assert.match(say('I have a job interview tomorrow'), /interview/); S.last += 21 * 36e5; assert.match(TALK.greet(S), /interview/); assert.equal(S.pet.brain.facts.event, null);
  for (const w of ['my hat is constructor', 'constructor is my toString', 'who is __proto__', 'forget constructor']) assert.doesNotMatch(say(w), /native|undefined/);
});

test('stars: paid once, fifteen in all', () => {
  const S = start(), c = S.coins; assert.equal(SIM.star(S, 'catch', 0, 60), 2); assert.equal(S.coins, c + 30); assert.equal(SIM.star(S, 'catch', 60, 60), 0); assert.equal(SIM.star(S, 'catch', 60, 500), 1);
  for (const k in DATA.STARS) { assert.ok(DATA.STARS[k][0] < DATA.STARS[k][1] && DATA.STARS[k][1] < DATA.STARS[k][2]); S.best[k] = 999; } assert.equal(SIM.allStars(S), 15);
});

test('the housemate: wishes, lessons, chores, naps and borrowed hats', () => {
  const S = start(12); S.pet.stage = 'child'; S.pet.age = 2 * SIM.DAY; SIM.doorstep(S); const m = SIM.moveIn(S, 0, 'Pea'); assert.ok(DATA.WANTS[SIM.mateDay(S).want]); assert.notEqual(SIM.mateDay(S).want, 'trick', 'too little');
  const c = S.coins, w = m.today.want; assert.equal(SIM.mateJoy(S, w, 1).want, true); assert.equal(S.coins, c + 12); assert.equal(SIM.mateJoy(S, w, 1).want, false); for (let i = 0; i < 50; i++) SIM.mateJoy(S, 'fetch', 2); assert.ok(m.you <= 10, 'days, not minutes'); m.you = 19.5; m.today.n = 0; assert.equal(SIM.mateJoy(S, 'fetch', 2).gift, 30);
  assert.equal(SIM.mateTeach(S, 'roll'), 'no'); assert.equal(SIM.mateHelp(S), null); m.stage = 'child'; assert.equal(SIM.mateTeach(S, 'roll'), 'try'); assert.equal(SIM.mateTeach(S, 'roll'), 'try'); assert.equal(SIM.mateTeach(S, 'roll'), 'tired'); m.today = null; assert.equal(SIM.mateTeach(S, 'roll'), 'learned'); assert.deepEqual(SIM.mateKnows(S), ['roll']);
  assert.ok(SIM.mateHelp(S).text.includes('coins')); assert.equal(SIM.mateHelp(S), null, 'once a day'); m.stage = 'adult'; m.today = null; S.pet.poops = [.1, .5]; assert.match(SIM.mateHelp(S).text, /cleaned/); assert.equal(S.pet.poops.length, 0);
  assert.equal(SIM.mateWear(S), null); m.wear = { hat: 'party', face: 'gone' }; assert.deepEqual(SIM.mateWear(S), ['party']); S.pet.asleep = false; m.stage = 'adult'; assert.equal(SIM.mateNaps(S), false); S.pet.asleep = true; S.light = false; assert.equal(SIM.mateNaps(S), true);
  m.today = { k: 'x', want: 'nonsense' }; assert.ok(SIM.mateDay(S).want !== 'nonsense'); m.stage = 'baby'; assert.equal(SIM.mateNext(m).stage, 'child'); assert.equal(S.use.nest, 'basket');
});

test('version.json matches the game files and the app version', () => {
  const fs = require('node:fs'), dir = path.join(__dirname, '../src/main/assets/game'), v = JSON.parse(fs.readFileSync(path.join(dir, 'version.json'), 'utf8')), g = fs.readFileSync(path.join(__dirname, '../build.gradle.kts'), 'utf8'), K = fs.readFileSync(path.join(__dirname, '../src/main/java/com/eldablos/blipkin/MainActivity.kt'), 'utf8');
  const why = 'run node pet/tools/stamp.mjs'; assert.deepEqual(DATA.VERSION, [v.name, v.code], why); assert.ok(g.includes(`versionCode = ${v.code}\n`) && g.includes(`"${v.name}"`), why); assert.ok(K.includes(`SHELL = ${v.shell}\n`));
  for (const [f, h] of Object.entries(v.files)) assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex'), h, f + ': ' + why); for (const f of fs.readdirSync(path.join(dir, 'js'))) assert.ok(v.files['js/' + f], f);
});

test('a calling takes one step a day, ends on a stage, and then the neighbours ask', () => {
  for (const k of Object.keys(DATA.CALLS)) {
    const S = start(5); let day = T0; const p = S.pet, K = DATA.CALLS[k], next = () => { day += SIM.DAY; S.last = day; }, parts = () => { const o = K.parts.map(q => Object.keys(q[1])); return k === 'cook' || k === 'dance' ? o[0].slice(0, 3) : o.map(x => x[0]); }, w = l => ({ k, l, p: parts(), ...(k === 'music' ? { t: [0, 1, 2, 3, 4, 3, 2, 1] } : {}) });
    assert.equal(SIM.callNext(S, day), null); p.stage = 'adult'; p.stageAge = SIM.HOUR; assert.equal(SIM.callNext(S, day), null); p.stageAge = 3 * SIM.HOUR; assert.equal(SIM.callNext(S, day), 'pick'); assert.equal(new Set(SIM.callIdeas(S)).size, 5);
    SIM.callPick(S, k); for (const want of ['make', 'doubt', 'make', 'make', 'show']) {
      assert.equal(SIM.callNext(S, day), want); if (want === 'make') { const x = SIM.callWork(S, w(SIM.callLevel(p.call)), day); assert.ok(x.n && !/undefined/.test(x.n), x.n); } else if (want === 'doubt') SIM.callDoubt(S, K.doubt[1][0], day); else { const c = S.coins; SIM.callShow(S, 9, day); assert.ok(S.coins > c); assert.equal(SIM.callShow(S, 9, day), 0); }
      assert.equal(SIM.callNext(S, day), null, 'one a day'); next(); if (want === 'doubt') { day += 9 * SIM.DAY; S.last = day; }
    }
    assert.deepEqual(p.call.works.map(x => x.l), [0, 1, 2]); let who = '';
    for (let i = 0; i < 20; i++) { assert.equal(SIM.callNext(S, day), 'ask'); const o = SIM.callOrder(S, day); assert.equal(SIM.callOrder(S, day), o); assert.notEqual(o.who, who); who = o.who; assert.ok(!/undefined/.test(SIM.orderText(o, k))); const x = w(2); if (k === 'cook' || k === 'dance') x.p = [o.v, ...x.p.filter(q => q !== o.v)].slice(0, 3); else x.p[o.i] = o.v; assert.ok(SIM.orderDone(S, x, day).hit); assert.equal(SIM.callNext(S, day), null); next(); }
    assert.ok(p.call.works.length <= 15 && p.call.works.filter(x => !x.who).length === 3); assert.ok(S.ach.calling && S.ach.orders); SIM.upgrade(JSON.parse(JSON.stringify(S)));
    SIM.sayGoodbye(S, 'brave'); SIM.nextGeneration(S); assert.equal(S.album[0].call, k);
  }
});

test('firsts come one a day, and yesterday\'s are answered', () => {
  for (const hit of [0, 3]) {
    const S = start(9); let day = T0; const p = S.pet, n = () => SIM.firstNext(S, day), done = (k, x) => { assert.equal(n(), k); const r = SIM.firstDone(S, k, day, x); assert.equal(SIM.firstDone(S, k, day, x), 0); return r; }, next = () => { day += SIM.DAY; S.last = day; };
    p.asleep = false; p.stageAge = 30 * SIM.HOUR; assert.equal(n(), null, 'babies have none'); p.stage = 'child'; p.stageAge = SIM.HOUR; assert.equal(n(), null); p.stageAge = 4 * SIM.HOUR;
    done('tooth'); SIM.toothTo(S, 'bed', day); p.stageAge = 20 * SIM.HOUR; assert.equal(n(), null); next(); const c = S.coins; done('mouse'); assert.equal(S.coins, c + 15); done('bike'); p.bike = 'red'; assert.equal(n(), null);
    p.stage = 'teen'; p.stageAge = 30 * SIM.HOUR; assert.equal(n(), null); next(); const x = SIM.crush(S); assert.equal(SIM.crush(S), x); assert.notEqual(x.name, p.name); done('letter', hit); assert.equal(n(), null); next();
    const f = S.friends.length; done('reply'); assert.equal(S.friends.length, f + 1); assert.equal(S.friends[0].name, x.name); assert.ok(S.friends[0].rel >= 15); done('toast', ['', '', 'brave', 5, 'honest about toast']); assert.ok(S.ach.firsts); next(); assert.equal(n(), null); p.stage = 'adult'; assert.equal(n(), null); SIM.upgrade(JSON.parse(JSON.stringify(S)));
  }
});

test('weight: cake makes it round, never absurd, and proper care brings it back', () => {
  const S = start(3), p = S.pet; p.stage = 'adult'; p.weight = 42; for (let i = 0; i < 60; i++) { S.inv.cake = 2; p.food = 20; SIM.feed(S, 'cake'); }
  assert.ok(SIM.heft(p) > 1.5 && SIM.heft(p) <= 1.9); assert.equal(SIM.fat(p), 1); assert.ok(SIM.sweets(p) >= 4);
  live(S, 8, 180, () => SIM.play(S, 15, 'fit', 1)); assert.ok(SIM.heft(p) < 1.3, 'back in about a week: ' + SIM.heft(p)); assert.ok(SIM.heft(p) > .85);
  p.food = 0; const w = p.weight; for (let i = 0; i < 600; i++) { p.food = 0; p.asleep = false; p.energy = 90; SIM.advance(S, S.last + SIM.MIN); } assert.ok(p.weight < w);
});
test('it learns to manage alone: toilet, light and fridge', () => {
  const S = start(4), p = S.pet; for (let i = 0; i < 9; i++) { p.bladder = 50; SIM.toilet(S); } assert.ok(!SIM.can(p, 'toilet'), 'not as a baby'); p.stage = 'child'; SIM.learn(S); assert.ok(SIM.can(p, 'toilet') && p.news.includes('toilet'));
  p.poops = []; p.asleep = false; p.bladder = 70; p.energy = 90; let went = 0; SIM.advance(S, S.last + 2 * SIM.MIN, (e, a) => e === 'self' && a === 'toilet' && went++); assert.equal(went, 1); assert.equal(p.poops.length, 0);
  for (let d = 0; d < 5; d++) { const t = new Date(S.last); t.setDate(t.getDate() + 1); t.setHours(19, 30, 0, 0); S.last = t.getTime(); Object.assign(p, { asleep: false, energy: 90, food: 90, fun: 90, love: 90, clean: 90 }); assert.equal(SIM.tuckIn(S), 'ok', 'early bedtime is allowed'); SIM.tuckIn(S); } assert.ok(SIM.can(p, 'light'));
  S.light = true; p.asleep = false; p.awakeUntil = 0; const t = new Date(S.last); t.setHours(23, 30, 0, 0); S.last = t.getTime(); SIM.advance(S, S.last + 3 * SIM.MIN); assert.ok(p.asleep && !S.light);
  Object.assign(p, { stage: 'teen', disc: 70, asleep: false, energy: 90 }); const n = new Date(S.last); n.setDate(n.getDate() + 1); n.setHours(12, 0, 0, 0); S.last = n.getTime(); S.inv = { rice: 3, cake: 9 }; p.food = 10; let ate = ''; const on = (e, a) => { if (e === 'self' && a.startsWith('snack:')) ate = a.slice(6); }; SIM.advance(S, S.last + 2 * SIM.MIN, on); assert.equal(ate, 'rice'); assert.equal(S.inv.rice, 2); ate = ''; p.food = 10; SIM.advance(S, S.last + 2 * SIM.MIN, on); assert.equal(ate, '', 'once a day');
});
test('illnesses: every age has its own, each has a cause, a cure that exists and something to read', () => {
  for (const [k, I] of Object.entries(DATA.ILLS)) { assert.ok(I.name && I.look && I.help && I.say, k); assert.ok(DATA.CURES[I.cure], k); assert.ok(I.ages.length, k); } for (const a of DATA.STAGES.filter(s => s !== 'egg')) assert.ok(Object.values(DATA.ILLS).filter(I => I.ages.includes(a)).length >= (a === 'baby' ? 2 : 12), a);
  const seen = {}; for (const stage of ['child', 'teen', 'adult', 'elder']) for (let s = 1; s < 60; s++) { const S = start(s), p = S.pet; p.stage = stage; for (let i = 0; i < 9000 && !p.sick; i++) { Object.assign(p, { food: 80, energy: 80, fun: 80, love: 80, clean: 80, bladder: 0, asleep: false, health: 100, stageAge: 0 }); SIM.advance(S, S.last + SIM.MIN); } if (p.sick) { assert.ok(DATA.ILLS[p.ill].ages.includes(stage), p.ill); (seen[stage] ||= new Set()).add(p.ill); } }
  for (const a in seen) assert.ok(seen[a].size >= 4, a + [...seen[a]]); assert.ok(seen.child.has('pox') && !seen.adult.has('pox') && seen.elder.has('creaks'));
});
test('the right cure works, the wrong one does no harm, medicine helps a little with everything', () => {
  const S = start(2), p = S.pet; p.stage = 'child'; SIM.fallIll(S, 'knee'); const h = p.health; for (const how of Object.keys(DATA.CURES)) if (how !== 'plaster' && how !== 'medicine') assert.equal(SIM.treat(S, how), 'wrong'); assert.equal(p.health, h); assert.equal(p.sick, 1); assert.equal(SIM.medicine(S), 'weak'); assert.equal(SIM.treat(S, 'plaster'), 'cured'); assert.equal(p.hist.knee, 1); assert.equal(S.med.knee, 1);
  for (const k in DATA.ILLS) { SIM.fallIll(S, k); let n = 0; while (p.sick && n++ < 9) SIM.medicine(S); assert.equal(p.sick, 0, k); }
  assert.ok(!SIM.risks(S).l.some(q => q[0] === 'pox'), 'only once'); assert.equal(SIM.medicine(S), 'nope');
  SIM.fallIll(S, 'blue'); p.sick = 1; for (let i = 0; i < 20; i++) SIM.stroke(S); assert.equal(p.sick, 0); SIM.fallIll(S, 'zits'); SIM.scrub(S, 50); SIM.rinse(S, 50); assert.equal(p.sick, 0); SIM.fallIll(S, 'nits'); for (let i = 0; i < 30; i++) SIM.brush(S, 1); assert.equal(p.sick, 0);
  SIM.fallIll(S, 'growing'); p.asleep = false; assert.equal(SIM.tuckIn(S), 'ok'); p.energy = 10; SIM.advance(S, S.last + 100 * SIM.MIN); assert.equal(p.sick, 0);
});
test('small aches pass alone and never endanger it', () => { const S = start(6), p = S.pet; p.stage = 'adult'; SIM.fallIll(S, 'head'); for (let i = 0; i < 1700 && p.sick; i++) { Object.assign(p, { food: 80, energy: 80, fun: 80, love: 80, clean: 80, bladder: 0, asleep: false }); SIM.advance(S, S.last + SIM.MIN); } assert.equal(p.sick, 0); assert.ok(p.health > 70); });
test('food allergies: found out by feeding, always the same food, never a favourite', () => { let n = 0; for (let s = 1; s < 80; s++) { const S = start(s), p = S.pet, a = SIM.allergy(p); if (!a) continue; n++; assert.equal(SIM.allergy(p), a); assert.ok(SIM.foodLove(p, a) < .5); p.stage = 'adult'; p.disc = 100; for (let i = 0; i < 12 && !p.sick; i++) { S.inv[a] = 2; p.food = 20; SIM.feed(S, a); } assert.equal(p.ill, 'rash'); assert.ok(p.allergyKnown); } assert.ok(n > 20 && n < 75); });
test('sleep: a good bedtime makes a good morning', () => { const S = start(1), p = S.pet; p.cosy = 3; p.lit = 0; p.bedAt = { food: 80, mood: 80 }; assert.equal(SIM.sleepScore(p), 100); Object.assign(p, { cosy: 0, lit: 400, bedAt: { food: 5, mood: 10 } }); assert.ok(SIM.sleepScore(p) < 30); });
test('gentle mode: a neighbour takes it in, it is wary afterwards, and it forgives', () => {
  const S = start(5, 'gentle'), p = S.pet; let got = 0; SIM.advance(S, S.last + 6 * SIM.DAY, e => e === 'refuge' && got++); assert.equal(got, 1); assert.equal(S.sitter, 'crumb'); assert.ok(!p.dead && p.health > 50 && p.food > 50); assert.equal(p.wary, 3); S.sitter = false; live(S, 5, 120); assert.ok(!p.wary, 'forgiven: ' + p.wary); assert.ok(p.past.some(m => m.id === 'madeup'));
});
test('workouts: three a day, and they help', () => { const S = start(1), p = S.pet; p.stage = 'adult'; p.weight = 70; const w = p.weight; for (let i = 0; i < 3; i++) assert.equal(SIM.workout(S, 1), i + 1); assert.equal(SIM.workout(S, 1), 0); assert.ok(p.weight < w - 5 && p.weight > 42); });

test('every button in the tray does something, and every symptom is something it can act out', () => {
  const fs = require('node:fs'), rd = f => fs.readFileSync(require('node:path').join(__dirname, '../src/main/assets/game/js', f), 'utf8'), u = rd('ui.js'), tray = u.slice(u.indexOf('const TRAY = {'), u.indexOf('const listening =')), keys = new Set([...u.matchAll(/\bact\('([a-z]+)/g)].map(m => m[1]));
  assert.ok(keys.size > 25); for (const k of keys) assert.ok(new RegExp(`[\\s{,]${k}(:|\\b[,(])`).test(tray), `nothing behind the ${k} button`);
  const a = rd('actor.js'); for (const [k, I] of Object.entries(DATA.ILLS)) assert.ok(new RegExp(`[\\s{,]${I.act}:`).test(a), k + ' ' + I.act);
});

test('growing: it gets taller until it is grown, and remembers how it got here', () => {
  const S = start(4), p = S.pet; let last = 0; for (const st of ['baby', 'child', 'teen', 'adult']) { p.stage = st; p.stageAge = 0; const a = SIM.tall(p); p.stageAge = 1e12; const b = SIM.tall(p); assert.ok(a > last && b >= a, st); last = b; } p.stage = 'elder'; assert.ok(SIM.tall(p) < last);
  const T = start(8), q = T.pet; q.charm = 9; q.smart = 2; assert.equal(SIM.temper(q).top, 'charm'); live(T, 9, 60); assert.deepEqual(q.line.map(l => l.st), ['baby', 'child', 'teen', 'adult']); assert.equal(q.line[3].k, q.species);
});

test('stories: one day at a time, a rest between them, none twice, every ending can be reached', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '../src/main/assets/game/js/sagas.js'), 'utf8'), a = src.indexOf('DATA.SAGAS = {'), b = src.indexOf('\n  };', a); DATA.SAGAS = new Function('return ' + src.slice(a + 13, b + 4))(); const all = Object.keys(DATA.SAGAS), ks = all.filter(k => !DATA.SAGAS[k].ages); assert.ok(ks.length >= 8); for (const a of ['child', 'teen']) assert.ok(all.filter(k => DATA.SAGAS[k].ages?.includes(a)).length >= 4, a);
  for (const k of all) { const s = DATA.SAGAS[k], best = s.days.reduce((n, d) => n + Math.max(...d.c.map(c => c[2])), 0), low = s.days.reduce((n, d) => n + Math.min(...d.c.map(c => c[2])), 0); assert.ok(best >= s.end[0][0], k + ' best ' + best); assert.ok(s.end.length < 3 || low < s.end[s.end.length - 2][0], k + ' low ' + low); assert.equal(s.end[s.end.length - 1][0], 0); assert.ok(DATA.FOODS[s.gift[0]], k); assert.equal(s.days.filter(d => d.tap).length === 1, true, k); }
  const S = start(3), p = S.pet; p.stage = 'baby'; let t = +new Date(2027, 5, 1, 12); assert.equal(SIM.sagaNext(S, t), null); p.stage = 'child'; p.stageAge = 7 * SIM.HOUR; for (let i = 0; i < 3; i++) { const d = SIM.sagaNext(S, t); assert.ok(d && d.i === i && DATA.SAGAS[d.k].ages[0] === 'child'); SIM.sagaPick(S, d.k, i, 2, t); assert.equal(SIM.sagaNext(S, t + SIM.HOUR), null); t += 4.5 * SIM.HOUR; if (i === 1) t = +new Date(2027, 5, 2, 9); } assert.ok(!p.saga && p.sagas.length === 1); t += 5 * SIM.DAY; p.stage = 'adult'; p.stageAge = 30 * SIM.HOUR; const seen = []; let days = 0;
  while (seen.length < ks.length && days++ < 90) { const d = SIM.sagaNext(S, t); if (d) { if (d.i === 0) { assert.ok(!seen.includes(d.k)); seen.push(d.k); } SIM.sagaPick(S, d.k, d.i, 2, t); assert.equal(SIM.sagaNext(S, t + SIM.HOUR), null, 'once a day'); } t += SIM.DAY; } assert.equal(seen.length, ks.length); for (let i = 0; i < 6 && p.saga; i++) { SIM.sagaPick(S, p.saga.k, p.saga.n, 2, t); t += SIM.DAY; } assert.equal(Object.keys(S.tales).length, ks.length + 1); assert.ok(S.ach.tales); assert.equal(SIM.sagaNext(S, t + 5 * SIM.DAY), null);
});

test('evenings: after an ordinary day there is still energy left to play', () => {
  const S = start(5), p = S.pet; SIM.settle(S); p.stage = 'adult'; p.stageAge = 0; const d = new Date(S.last); d.setHours(8, 0, 0, 0); S.last = d.getTime(); p.asleep = false; for (const k of ['food', 'energy', 'clean', 'fun', 'love']) p[k] = 100; p.g.energy = 50;
  for (let h = 8; h < 19; h++) { SIM.advance(S, S.last + SIM.HOUR); p.food = p.fun = 90; } assert.ok(!p.asleep && p.energy > 50, 'energy ' + p.energy);
});
test('bond: quick at first, slower when you are close, and the handshake is theirs alone', () => {
  const S = start(2), p = S.pet; p.stage = 'child'; p.bond = 85; p.today = null; SIM.settle(S); p.bond = 100; SIM.settle(S); assert.equal(p.bond, 88);
  assert.ok(SIM.canShake(S)); assert.equal(SIM.newShake(S, 'hhhh'), false); assert.equal(SIM.newShake(S, 'hxt'), false); assert.equal(SIM.doShake(S), null); assert.ok(SIM.newShake(S, 'hthf'));
  assert.equal(SIM.doShake(S).first, true); const love = p.love; const r = SIM.doShake(S); assert.equal(r.first, false); assert.equal(r.n, 2); assert.ok(p.love <= love + 1); SIM.advance(S, S.last + SIM.DAY); assert.equal(SIM.doShake(S).first, true);
  p.bond = 30; assert.equal(SIM.canShake(S), false);
});
