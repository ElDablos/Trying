// The pet's mind: what it decides to do, how it learns words and tricks, and what it says.
(() => {
  const { clamp } = SIM, R = Math.random, any = a => globalThis.VOICE ? VOICE.pick(a) : a[Math.floor(R() * a.length)];
  const T = DATA.TRICKS, N = T.length;
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9à-ÿ' ]/g, ' ').replace(/\s+/g, ' ').trim();

  // ---- tricks: each cue word holds one weight per trick. Praise and scolding adjust them. ----
  const softmax = w => { const e = w.map(v => Math.exp(v)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
  function distance(a, b) { const d = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
  function addCue(S, word) {
    const B = S.pet.brain; word = norm(word).slice(0, 14); if (!word || B.cues[word] || Object.keys(B.cues).length >= 8) return null;
    // Every pet has its own hunches, and a new word borrows from words that sound alike.
    const w = T.map((t, i) => (SIM.hash01(S.pet.g.id + t + word) - .5) * 1.2);
    for (const k in B.cues) { const sim = 1 - distance(k, word) / Math.max(k.length, word.length); if (sim > .55) B.cues[k].forEach((v, i) => w[i] += v * sim * .6); }
    B.cues[word] = w; return word;
  }
  function obey(S, word) {
    const p = S.pet, w = p.brain.cues[word]; if (!w) return null;
    const focus = .55 + p.disc / 250 + p.bond / 300 + (p.fun > 30 ? .1 : -.15) - (p.energy < 20 ? .3 : 0) - (p.brat ? .7 : 0);
    if (R() > focus) return { trick: null };
    let r = R(); const pr = softmax(w); let i = 0; while (i < N - 1 && (r -= pr[i]) > 0) i++;
    return { trick: T[i], i, conf: pr[i] };
  }
  function teach(S, word, i, good) {
    const p = S.pet, w = p.brain.cues[word]; if (!w) return 0;
    const before = mastery(S, word), lr = (.42 + p.smart / 160 + p.g.curious / 250) * (SIM.mood(p) > 40 ? 1 : .6);
    if (good) { w[i] += lr; w.forEach((v, j) => { if (j !== i) w[j] = v - lr * .16; }); } else w[i] -= lr * 1.1;
    w.forEach((v, j) => w[j] = clamp(v, -5, 5));
    p.smart += good ? .7 : .35; p.disc = clamp(p.disc + .4); p.bond = clamp(p.bond + (good ? .4 : 0)); p.fun = clamp(p.fun + (good ? 3 : -2)); p.energy = clamp(p.energy - .6);
    const after = mastery(S, word);
    if (good) SIM.wish(S, 'trick');
    if (after.p >= .9 && !(p.brain.mastered ||= {})[word]) { p.brain.mastered[word] = after.trick; S.count.tricks++; SIM.note(S, 'trick', `When you say "${word}", I ${DATA.TRICK_NAMES[after.trick].toLowerCase()}. I am a genius.`); SIM.remember(S, 'trick' + after.trick, 'train', `you taught me "${word}"`); SIM.award(S, 'trick1'); if (new Set(Object.values(p.brain.mastered)).size >= 5) SIM.award(S, 'trick5'); return 'mastered'; }
    return after.p > before.p ? 'up' : 'down';
  }
  function mastery(S, word) { const pr = softmax(S.pet.brain.cues[word]), m = Math.max(...pr); return { p: m, trick: T[pr.indexOf(m)] }; }

  // ---- inner life: dreams and drawings are made from things that really happened ----
  function memories(S) {
    const p = S.pet, B = p.brain, o = [{ k: 'you', text: S.owner ? `${S.owner} and me` : 'My human and me' }, { k: 'home', text: 'Our house' }];
    for (const f in B.known) if (B.known[f] > .3) o.push({ k: 'food', f, text: `${DATA.FOODS[f].name}. The best one` });
    for (const f of S.friends.slice(0, 3)) o.push({ k: 'friend', g: f.g, sp: f.species, text: `My friend ${f.name}` });
    if (S.album[0]) o.push({ k: 'friend', g: S.album[0].g, sp: S.album[0].species, text: `${S.album[0].name}, who lived here before me` });
    if (p.diary.some(d => d.kind === 'trip')) o.push({ k: 'trip', text: 'My big adventure' }); if (S.count.harvest) o.push({ k: 'food', f: 'carrot', text: 'Our garden' });
    const w = SIM.weather(S.last).sky; if (w === 'rain' || w === 'snow') o.push({ k: w, text: w === 'rain' ? 'A very wet day' : 'SNOW' }); if (p.g.brave > 60 || p.stage === 'teen') o.push({ k: 'king', text: 'Me, as a king' }); return o;
  }
  const dream = S => any(memories(S));
  function drawPicture(S) { const last = (S.art ||= [])[0], m = memories(S).filter(o => !last || o.text !== last.text), d = { ...any(m), t: S.last, by: S.pet.name, me: S.pet.g, sp0: S.pet.species, st: S.pet.stage, seed: R() * 1e6 | 0 }; S.art.unshift(d); S.art.length = Math.min(12, S.art.length); SIM.note(S, 'art', `Drew a picture: "${d.text}".`); return d; }

  const kid = p => p.stage === 'baby' || p.stage === 'child';
  // ---- free will: score every behaviour, then choose with some randomness ----
  function decide(S, ctx) {
    const p = S.pet, g = p.g, m = SIM.mood(p), low = n => Math.max(0, 40 - p[n]) / 40, B = p.brain, U = {};
    U.idle = .9 + (100 - g.energy) / 200; U.walk = .9 + g.energy / 90; U.sit = .5 + (100 - g.energy) / 140 + low('energy');
    U.look = g.curious / 90; U.stretch = .25; U.dance = m > 65 ? .3 + g.energy / 180 : 0; U.sing = m > 60 ? .2 + g.brave / 260 : 0;
    U.spin = m > 72 ? .15 + g.energy / 300 : 0; U.jump = m > 60 ? .2 + g.energy / 250 : 0;
    U.near = g.cuddly / 110 + low('love') * 2; U.beg = low('food') * 3; U.bored = low('fun') * 2.4; U.yawn = low('energy') * 2.6 + (ctx.night ? 1 : 0);
    U.squirm = p.bladder > 68 ? (p.bladder - 60) / 10 : 0; U.scratch = low('clean') * 2.2; U.sulk = m < 30 ? 1.6 : 0; U.tantrum = p.brat ? 7 : 0; if (p.sick) { const a = DATA.ILLS[p.ill]?.act || 'shiver'; U[a] = (U[a] || 0) + (SIM.mild(p) ? 2.4 : 5); }
    U.toy = ctx.room === 'living' ? low('fun') + g.energy / 160 : 0; U.window = ctx.room !== 'garden' && ctx.rain ? g.curious / 100 : 0;
    U.draw = ctx.room === 'living' && p.stage !== 'baby' && m > 45 && S.last - (S.art?.[0]?.t || 0) > 6 * SIM.HOUR ? 1.6 + g.curious / 60 : 0;
    U.help = ctx.room === 'garden' && p.stage !== 'baby' && ctx.thirsty && p.disc + p.bond / 2 > 45 ? 2.5 : 0;
    U.chase = ctx.room === 'garden' ? .5 + g.curious / 80 : 0; U.babble = .35 + g.brave / 300;
    U.explore = 1.1 + g.curious / 70; U.dig = ctx.room === 'garden' ? .4 + g.curious / 160 : 0; U.tail = .15 + g.energy / 260; U.feet = p.stage === 'baby' ? 1 : .1; U.topple = p.stage === 'baby' ? .8 : 0; U.rasp = kid(p) ? .45 : .08; U.roll = m > 55 && kid(p) ? .6 : 0; U.sneeze = .12; U.nod = low('energy') * 1.6 + (ctx.night ? .7 : 0);
    // Strong traits show. Each of these belongs to one kind of character.
    if (p.stage !== 'baby') {
      const hi = k => g[k] > 66, lo = k => g[k] < 34;
      if (hi('tidy')) U.sweep = p.poops.length ? 2.6 : 1; if (lo('tidy') && ctx.room === 'garden' && p.clean > 30) U.mud = 1.1; if (hi('brave')) U.flex = .9; if (lo('brave')) U.shy = .9;
      if (lo('cuddly') && ctx.room === 'living') U.read = .8; if (lo('energy')) U.nod += .7; if (hi('greedy') && ctx.room === 'kitchen' && ctx.snack) U.sneak = 2;
    }
    if (p.stage !== 'baby' && !p.sick && !p.brat) U.naughty = mischief(S, ctx.room)[1];
    if (p.stage === 'elder') { U.sit += 1.4; U.dance *= .4; U.jump = U.spin = 0; U.chase *= .25; U.toy *= .3; U.nod += .5; U.look += .5; U.window += .4; U.walk *= .8; U.tail = 0; } if (p.sick && !SIM.mild(p)) for (const k of ['dance', 'jump', 'spin', 'walk', 'sing', 'draw', 'help', 'explore', 'dig', 'tail', 'topple', 'roll', 'sweep', 'mud', 'flex', 'sneak']) U[k] = (U[k] || 0) * .2;
    for (const k in U) if (U[k] > 0) U[k] *= Math.exp(clamp(B.habit[k] || 0, -1.6, .7)) * (ctx.fresh ? ctx.fresh(k) : 1);       // habits you praised or scolded
    if (ctx.last) U[ctx.last] = (U[ctx.last] || 0) * .3;
    let s = 0; for (const k in U) s += Math.max(0, U[k]) ** 1.4; let r = R() * s; for (const k in U) if ((r -= Math.max(0, U[k]) ** 1.4) <= 0) return k; return 'idle';
  }
  // Trouble. Good manners, taught with a fair thumbs down, make it rare. Each kind also has its own habit to break.
  const TROUBLE = { living: 'scribble', kitchen: 'toss', bath: 'splash', bedroom: 'bounce', garden: 'stomp' };
  function mischief(S, room) { const p = S.pet, H = p.brain.habit, l = ['rasp', TROUBLE[room]].filter(Boolean).map(k => [k, (k === 'rasp' ? .6 : 1.4) * Math.exp(clamp(H['bad-' + k] || 0, -2, .7))]), w = l.reduce((a, b) => a + b[1], 0); let r = R() * w; return [(l.find(q => (r -= q[1]) <= 0) || l[0])[0], w * (.15 + (100 - p.disc) / 100) * (.6 + p.g.energy / 160) * (p.stage === 'teen' ? 1.4 : p.stage === 'elder' ? .3 : 1) * (p.fun < 35 ? 1.4 : 1)]; }
  const REINFORCE = ['dance', 'sing', 'spin', 'jump', 'sit', 'near', 'look', 'chase', 'toy', 'scratch', 'babble', 'sweep', 'flex', 'sneak', 'mud'];
  function reinforce(S, act, good) { if (!REINFORCE.includes(act) && !act.startsWith('bad-')) return false; const H = S.pet.brain.habit; H[act] = clamp((H[act] || 0) + (good ? .22 : -.3), act.startsWith('bad-') ? -2 : -1.6, 1.6); return true; }

  // ---- rock paper scissors opponent: predicts you from your own last two moves ----
  function rpsGuess(S) {
    const F = S.foe, tally = [1, 1, 1]; for (const [k, w] of [[F.h.slice(-2), 3], [F.h.slice(-1), 1.5], ['', .5]]) { const m = F.m[k]; if (m) m.forEach((v, i) => tally[i] += v * w); }
    const you = R() < .15 + Math.max(0, 40 - (S.pet?.smart || 0)) / 200 ? Math.floor(R() * 3) : tally.indexOf(Math.max(...tally)); return (you + 1) % 3;   // 0 rock 1 paper 2 scissors
  }
  function rpsLearn(S, you) { const F = S.foe; for (const k of new Set([F.h.slice(-2), F.h.slice(-1), ''])) { const m = F.m[k] ||= [0, 0, 0]; m.forEach((v, i) => m[i] = v * .93); m[you]++; } F.h = (F.h + you).slice(-2); }

  // ---- speech ----
  // Voice grows up with the pet: babble, then toddler words, then sentences.
  const LINES = {
    food:    { child: ['Hungry!', 'Tummy grr.', 'Snack? Snack!'], teen: ['Starving. Literally.', 'Is there food or what?'], adult: ['I could eat a whole pumpkin.', 'Is it dinner yet? My stomach says yes.'], elder: ['A little something to eat, dear?'] },
    sleep:   { child: ['Sleepy...', 'Carry me?'], teen: ['Five more minutes.', 'So. Tired.'], adult: ['My eyes keep closing by themselves.', 'Bed is calling and I must go.'], elder: ['Time for a doze, I think.'] },
    wash:    { child: ['Icky!', 'I stinky.'], teen: ['Do I smell? Do not answer.'], adult: ['I could use a bath. Be honest.'], elder: ['A warm bath would be lovely.'] },
    play:    { child: ['Play! Play!', 'Bored bored bored.'], teen: ['There is nothing to do here.', 'Game? Bet I win.'], adult: ['Fancy a game? I have been practising.', 'Throw the ball. You know you want to.'], elder: ['One gentle game, for old times.'] },
    love:    { child: ['Hug?', 'Up! Up!'], teen: ['You can pat me. If you want.', 'You were gone ages.'], adult: ['Sit with me for a bit?', 'I missed your thumb.'], elder: ['Stay a while. I like the company.'] },
    toilet:  { child: ['Uh oh. Uh oh!', 'Potty!'], teen: ['Bathroom. Now.'], adult: ['Excuse me, rather urgent.'], elder: ['Oh dear. Quickly, please.'] },
    medicine:{ child: ['Feel bad...', 'Owie.'], teen: ['Everything hurts.'], adult: ['I do not feel right. Medicine?'], elder: ['These old bones ache today.'] },
    mess:    { child: ['Not me!', 'Pooey!'], teen: ['We do not talk about it.'], adult: ['That was there when I got here.'], elder: ['Accidents happen, dear.'] },
    brat:    { child: ['NO!', 'WAAAH!'], teen: ['You are not the boss of me!', 'This is SO unfair!'], adult: ['I demand attention. For no reason.'], elder: ['Hmph!'] },
    happy:   { child: ['Yay!', 'Me happy!', 'Best day!'], teen: ['Today is alright, actually.', 'You are kind of cool.'], adult: ['Life is good in here.', 'I like it when you are around.', 'I had a thought. It was about soup.'], elder: ['I have had such a nice time.', 'You always were my favourite.'] },
    bubble:  { child: ['Tickles!', 'Bubble beard!'], teen: ['My hair!'], adult: ['A bit to the left. Perfect.'], elder: ['Ah, lovely and warm.'] },
    yum:     { child: ['Nom nom!', 'More!'], teen: ['Okay, that slaps.'], adult: ['Compliments to the chef.'], elder: ['Just like the old days.'] },
    fav:     { child: ['MY FAVOURITE!'], teen: ['You remembered! I mean, whatever.'], adult: ['My favourite! You do know me.'], elder: ['Oh, you spoil me.'] },
    meh:     { child: ['Again?'], teen: ['This again?'], adult: ['We have had this a lot lately.'], elder: ['Variety, dear.'] },
    yuck:    { child: ['Bleh!', 'Yucky!'], teen: ['Ew. No.'], adult: ['I would rather eat the bowl.'], elder: ['Not for me, thank you.'] },
    full:    { child: ['No more!'], teen: ['I am stuffed.'], adult: ['Not one more bite.'], elder: ['I am quite full, dear.'] },
    praise:  { child: ['Me good!', 'Hee hee!'], teen: ['Obviously.', 'Do it again. Say it again.'], adult: ['I will be thinking about that all day.'], elder: ['You are very kind.'] },
    scold:   { child: ['Sorry...', 'Sniff.'], teen: ['Fine.'], adult: ['Point taken.'], elder: ['Oh. I see.'] },
    unfair:  { child: ['What I do?!'], teen: ['I did not even do anything!'], adult: ['That seemed uncalled for.'], elder: ['There was no need for that.'] },
    confused:{ child: ['Huh?'], teen: ['What does that even mean?'], adult: ['Is that a trick? I do not know that one.'], elder: ['Speak up, dear.'] },
    ignore:  { child: ['La la la.'], teen: ['Not in the mood.'], adult: ['Maybe later.'], elder: ['In a minute.'] },
  };
  const BABBLE = { food: 'Nom?', sleep: 'Mimimi...', play: 'Bip! Bip!', love: 'Buh?', toilet: 'Eep!', brat: 'WAAA!', yum: 'Nyam!', fav: 'NYAAAM!', yuck: 'Pbbt!', full: 'Buh-uh.', scold: 'Wuh...', unfair: 'Wuh?!', confused: 'Buh?', mess: 'Hee.' };
  function say(p, topic) { if (p.stage === 'baby') return BABBLE[topic] || any(['Bip!', 'Bubu!', 'Pip pip.', 'Hee!']); const l = LINES[topic] || LINES.happy; const q = l[p.stage] || l.adult; return globalThis.VOICE ? VOICE.topic(LINES[topic] ? topic : 'happy', p.stage, q) : any(q); }

  // Something to say when nothing is wrong: memories, facts you told it, words it picked up.
  function musing(S) {
    const p = S.pet, B = p.brain, big = p.stage !== 'baby' && p.stage !== 'child', o = [() => say(p, 'happy')];
    if (p.stage === 'baby') return say(p, 'happy');
    const words = Object.keys(B.words).filter(w => B.words[w] >= 2); if (words.length) o.push(() => { const w = any(words); return big ? any([`"${w}". Good word.`, `I have been thinking about "${w}".`]) : any([`${w}!`, `${w} ${w} ${w}!`]); });
    if (globalThis.TALK && Object.keys(TALK.book(B)).length) o.push(() => TALK.musings(S), () => TALK.musings(S)); const f = B.facts; if (big && f.like) o.push(() => `You said you like ${f.like}. Had any lately?`); if (S.owner) o.push(() => big ? `${S.owner}. That is you. I checked.` : `${S.owner}!`);
    const loves = Object.keys(B.known).filter(k => B.known[k] > .55), hates = Object.keys(B.known).filter(k => B.known[k] < -.55);
    if (loves.length) o.push(() => big ? `I dreamed about ${DATA.FOODS[any(loves)].name.toLowerCase()}.` : `${DATA.FOODS[any(loves)].name}...`); if (big && hates.length) o.push(() => `Please, never ${DATA.FOODS[any(hates)].name.toLowerCase()} again.`);
    const ms = Object.keys(B.mastered || {}); if (big && ms.length) o.push(() => `Say "${any(ms)}". Go on. I dare you.`);
    const trip = p.diary.find(d => d.kind === 'trip'); if (big && trip) o.push(() => 'Remember? I ' + trip.text.replace(/^Went/, 'went'));
    if (big && S.album.length) o.push(() => `I looked at the picture of ${S.album[0].name}. We have the same nose.`);
    const v = B.visits, tot = v.reduce((a, b) => a + b, 0); if (big && tot > 60) { const h = v.indexOf(Math.max(...v)); o.push(() => `You usually come by around ${h % 12 || 12}${h < 12 ? 'am' : 'pm'}. I keep track.`); }
    const N = { energy: [['I walked to the window. That is enough for today.', 'Standing up is overrated.'], ['Race you to the kitchen!', 'I did forty laps while you blinked.']], curious: [['New things can wait outside.', 'I like it when the day goes as planned.'], ['What is behind the cabinet? And behind that?', 'I licked the plant. For science.']], cuddly: [['I like quiet. You are good at quiet.'], ['Closer. No, closer.', 'This is my side. Your side is also my side.']],
      tidy: [['I know exactly where everything is. It is on the floor.'], ['Somebody left a crumb. I have questions.', 'I straightened the rug. Twice.']], greedy: [['I am saving my appetite for something special.'], ['Is it second breakfast?', 'Do not count the cookies.']], brave: [['Was that a noise? I did not like that noise.', 'You go first.'], ['I would fight a goose. I would win.', 'Nothing scares me. Except Tuesdays.']] };
    if (big) for (const k in N) { const v = p.g[k]; if (v > 66 || v < 34) o.push(() => any(N[k][v > 66 ? 1 : 0])); }
    const w = SIM.weather(S.last); if (big && w.sky === 'rain') o.push(() => 'Rain! The garden is having a drink.'); if (w.sky === 'snow') o.push(() => big ? 'It is snowing. I would like to bite it.' : 'Snow!');
    let t; for (let i = 0; i < 7; i++) { t = any(o)(); if (!S.said?.includes(t)) break; } return t;   // something new, if there is anything
  }
  // A memory, said out loud. Null when there is nothing worth bringing up yet.
  function reminisce(S, now) {
    const p = S.pet; if (p.stage === 'baby') return null; const r = SIM.recall(S, now); if (!r) return null; const x = r.m.x, A = r.ago[0].toUpperCase() + r.ago.slice(1);
    return { icon: r.m.k, text: p.stage === 'child' ? `Remember? ${x[0].toUpperCase() + x.slice(1)}!` : any([`Remember when ${x}? That was ${r.ago}.`, `${A}, ${x}. I still think about it.`, ...(p.stage === 'elder' ? [`${A}, ${x}. Feels like this morning, dear.`] : p.stage === 'teen' ? [`${A}, ${x}. It was fine. Okay, it was great.`] : [`I was just thinking about the time ${x}.`])]) };
  }
  function hello(S, gapH) {
    const g = globalThis.TALK?.greet(S); if (g) return g;
    if (S.mate && gapH > 3 && S.pet.stage !== 'baby' && R() < .35) return S.pet.stage === 'child' ? `Me and ${S.mate.name} played!` : any(S.mate.rel > 50 ? [`${S.mate.name} and I kept each other company.`, `${S.mate.name} says hello. Loudly.`] : [`${S.mate.name} ate the last of it. Not me.`, `${S.mate.name} snores, you know.`]);
    const p = S.pet, n = S.owner ? ', ' + S.owner : ''; if (p.stage === 'baby') return any(['Bip!!', 'Bubu!']);
    if (gapH > 20) return p.stage === 'child' ? 'You back! You back!' : `You were gone ${gapH > 40 ? Math.round(gapH / 24) + ' days' : 'a whole day'}. I counted.`;
    if (gapH > 5) return p.stage === 'child' ? any(['Missed you!', 'You!!']) : any([`There you are${n}!`, 'I heard you coming.', `${Math.round(gapH)} hours. Not that I counted.`]);
    const h = new Date(S.last).getHours(); return p.stage === 'child' ? 'Hi hi!' : h < 11 ? `Morning${n}!` : h > 20 ? `Evening${n}.` : `Hello again${n}.`;
  }

  // ---- conversation. Entirely on the phone: keywords, memory and mood. Returns { text, act, cue } ----
  const has = (s, l) => l.some(w => new RegExp(`(^| )${w}( |$)`).test(s));
  const STOP = new Set('the a an and or but is are was were be to of in on at it its i you he she we they me my your our this that what who how why when where do does did not no yes so if for with have has had can will just like love am im i\'m hi hello hey ok okay go come get got want about there here then than very really please'.split(' '));
  function chat(S, raw) {
    const p = S.pet, B = p.brain, s = norm(raw), m = SIM.mood(p), kid = p.stage === 'baby' || p.stage === 'child', nm = norm(p.name), big = (a, b) => p.stage === 'baby' ? any(['Bip?', 'Bubu.', 'Pip!']) : kid ? a : b;
    if (!s) return { text: '...' };
    p.love = clamp(p.love + 2.5); p.smart += .15; p.bond = clamp(p.bond + .2); SIM.wish(S, 'chat');
    for (const c of Object.keys(B.cues)) if (has(s, [c])) return { cue: c };
    let k; const orig = String(raw).trim(), told = !/(?:my name is|call me|i am called)\s/i.test(orig) && globalThis.TALK?.hear(S, orig); if (told) return told;
    if ((k = orig.match(/(?:my name is|call me|i am called)\s+([\p{L}'-]{1,14})/iu))) { S.owner = k[1][0].toUpperCase() + k[1].slice(1); SIM.note(S, 'happy', `My human is called ${S.owner}. I will not forget.`); return { text: big(`${S.owner}! ${S.owner}!`, `${S.owner}. I will remember that forever.`), act: 'jump' }; }
    if ((k = s.match(/^i (?:really )?(?:like|love|enjoy) (.{2,24})$/)) && !has(k[1], ['you', nm])) { B.facts.like = k[1]; SIM.note(S, 'happy', `My human likes ${k[1]}. Noted.`); const f = foodIn(k[1]); return { text: f && B.known[f] !== undefined ? (B.known[f] > 0 ? big('Me too!', 'So do I! We are basically twins.') : big('Yucky!', 'Really? No accounting for taste.')) : big(`Ooh! ${k[1]}!`, `${k[1]}? I will remember that.`), act: 'look' }; }
    if (has(s, ['who am i', 'my name', 'know me', 'remember me'])) return { text: S.owner ? big(`You ${S.owner}!`, `You are ${S.owner}. ${B.facts.like ? `You like ${B.facts.like}.` : 'My favourite person.'}`) : big('You! You you!', 'My human. You never told me your name, though.'), act: 'near' };
    if (/love you|love u|miss(ed)? you|adore you/.test(s)) { p.love = clamp(p.love + 6); p.bond = clamp(p.bond + .5); return { text: big('Love you too!', p.stage === 'teen' ? 'Ugh. Love you too.' : p.bond > 60 ? 'I love you more than soup.' : 'I love you too, I think.'), act: 'love' }; }
    if (has(s, ['good boy', 'good girl', 'well done', 'clever', 'good job', 'cute', 'beautiful', 'good pet', 'smart', 'amazing', 'the best', 'good ' + nm])) return { text: say(p, 'praise'), act: 'praise' };
    if (has(s, ['bad', 'stupid', 'ugly', 'hate you', 'shut up', 'naughty', 'dumb', 'smelly'])) return { act: 'scold' };
    if (has(s, ['sorry', 'forgive me'])) { p.love = clamp(p.love + 4); return { text: big('Okay! Hug!', 'Forgiven. Biscuits help.'), act: 'near' }; }
    if (/how are you|how do you feel|you ok|are you (hungry|tired|happy|sad|sick|bored|dirty|okay|ok)|what.?s wrong|what do you want/.test(s)) { const w = SIM.want(p); if (w) return { text: say(p, w), act: 'near' }; return { text: m > 75 ? big('So happy!', 'Honestly? Never better.') : m > 50 ? big('Good!', 'Pretty good, thanks for asking.') : big('Bit sad...', 'I have been better. Stay a while?'), act: m > 60 ? 'jump' : 'near' }; }
    if (/favou?rite (food|snack)|what do you (like|eat)/.test(s)) { const l = Object.keys(B.known).filter(x => B.known[x] > .3).sort((a, b) => B.known[b] - B.known[a]); return { text: l.length ? big(`${DATA.FOODS[l[0]].name}!`, `${DATA.FOODS[l[0]].name}, no contest.`) : big('Dunno!', 'Not sure yet. We should run some tests.'), act: 'look' }; }
    if (/what did you do|your day|tell me a story|what happened|remember when/.test(s)) { const d = p.diary.filter(d => d.kind !== 'sad' && d.kind !== 'word').slice(0, 8); return { text: d.length ? (kid ? 'Did stuff! ' : '') + any(d).text : 'Nothing yet. The day is young.', act: 'look' }; }
    if (/how old/.test(s)) return { text: big('This many!', `${Math.floor(p.age / SIM.DAY)}. That is ${Math.floor(p.age / SIM.DAY)} whole days of wisdom.`), act: 'wave' };
    if (/who are you|your name|what are you/.test(s)) return { text: big(`${p.name}!`, `I am ${p.name}, a ${DATA.SPECIES[p.species].name}. Obviously.`), act: 'wave' };
    if (has(s, ['good night', 'goodnight', 'night night', 'sleep', 'go to bed', 'bedtime', 'nap'])) return { act: 'bed', text: big('Night night...', 'Goodnight. Mind the light.') };
    if (has(s, ['wake up'])) return { act: 'jump', text: big('Awake!', 'I am up, I am up.') };
    if (has(s, ['bye', 'goodbye', 'see you', 'got to go', 'gotta go'])) return { text: big('Bye bye! Come back!', 'See you soon. I will be here. Obviously.'), act: 'wave' };
    if (has(s, ['hello', 'hi', 'hey', 'hiya', 'morning', 'good morning', 'good evening', 'yo'])) return { ask: 1, text: hello(S, 0), act: 'wave' };
    if (has(s, ['play', 'game', 'ball', 'fetch'])) return { text: big('Ball! Ball!', 'Yes. Always yes.'), act: 'toy' };
    if (has(s, ['come', 'come here', nm])) return { text: big('Coming!', 'You called?'), act: 'near' };
    if (/joke|funny|laugh/.test(s)) return { text: big('Bum! Hee hee!', any(['What do you call a sleeping dinosaur? A dino-snore.', 'I told the fridge a joke. It just hummed.', 'Why did the egg cross the road? It was not a chicken yet.'])), act: 'jump' };
    const f = foodIn(s); if (f) { const v = B.known[f]; return { text: v === undefined ? big(`${DATA.FOODS[f].name}?`, `${DATA.FOODS[f].name}? Never tried it. I am listening.`) : v > .3 ? big(`${DATA.FOODS[f].name}! Gimme!`, `Do not say ${DATA.FOODS[f].name.toLowerCase()} unless you mean it.`) : v < -.3 ? say(p, 'yuck') : big('Okay!', 'It is fine. I would eat it.'), act: v > .3 ? 'jump' : 'look' }; }
    if (/^(is|are|do|does|can|will|should|did|would|have) /.test(s) || /\?$/.test(orig)) return { text: big(any(['Yes!', 'No!', 'Maybe!']), any(['I have thought about it. Yes.', 'Signs point to snacks.', 'No. Well. Maybe.', 'Ask me again after dinner.'])), act: 'look' };
    // Nothing matched: it picks a word out and learns it. Heard twice, it starts using it.
    const w = s.split(' ').filter(x => x.length > 2 && !STOP.has(x) && x.length < 14).sort((a, b) => b.length - a.length)[0];
    if (w) { B.words[w] = (B.words[w] || 0) + 1; const ks = Object.keys(B.words); if (ks.length > 40) delete B.words[ks[0]]; if (B.words[w] === 2) SIM.note(S, 'word', `Learned a new word: "${w}".`); return { ask: 1, text: p.stage === 'baby' ? w.slice(0, 2) + '-' + w.slice(0, 2) + '!' : B.words[w] === 1 ? big(`${w}?`, `"${w}"? Say it again, I am learning.`) : big(`${w}! ${w}!`, any([`"${w}"! I know that word now.`, `Ah yes. ${w}. My area of expertise.`])), act: 'look' }; }
    return { ask: 1, text: say(p, 'confused'), act: 'look' };
  }
  function foodIn(s) { return Object.keys(DATA.FOODS).find(k => { const n = DATA.FOODS[k].name.toLowerCase(); return s.includes(n) || s.includes(k === 'icecream' ? 'ice cream' : k === 'star' ? 'starfruit' : k); }); }

  globalThis.BRAIN = { mischief, reminisce, dream, drawPicture, memories, softmax, addCue, obey, teach, mastery, decide, reinforce, rpsGuess, rpsLearn, say, musing, hello, chat, norm, foodIn };
})();
