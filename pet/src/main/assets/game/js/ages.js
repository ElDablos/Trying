// Every age is its own chapter: children ask why, teenagers have a mood, adults wonder, elders tell stories and say a proper goodbye.
(() => {
  const R = Math.random, P = () => G.S?.pet, INK = '#2a1a38', HOUR = 36e5, puff = WORLD.puff, over = TOUCH.over, stage = () => P()?.stage, px = (c, x, y, w, h) => { cx.fillStyle = c; cx.fillRect(x | 0, y | 0, w, h); }, up = s => s[0].toUpperCase() + s.slice(1);

  // ---- big questions. Each answer: [button, what it says back, trait, how much, what it will remember you said] ----
  const ASK = {
    child: [
      ['sky', 'Why is sky blue?', ['It likes blue', 'Me too! Sky is my friend!', 'cuddly', 4, 'the sky is blue because it likes blue'], ['Light gets scattered', 'Ooooh. Scat-turd.', 'curious', 5, 'the sky is blue because light gets scattered'], ['Nobody knows', 'I will find out!', 'brave', 4, 'nobody knows why the sky is blue, so I should find out']],
      ['moon', 'Why moon follow us?', ['It is looking after you', 'Night night, moon.', 'cuddly', 4, 'the moon follows us to look after me'], ['It is far, far away', 'How far? Two farther?', 'curious', 5, 'the moon only looks like it follows, because it is so far'], ['It wants your biscuit', 'NO! MINE!', 'greedy', 4, 'the moon is after my biscuits']],
      ['dark', 'What is in the dark?', ['Same as in the light', 'Oh. Just socks.', 'brave', 6, 'the dark has the same things in it as the light'], ['I am, right here', 'Then dark is okay.', 'cuddly', 5, 'you are in the dark too, so it is all right'], ['Let us go and look', 'You first!', 'curious', 4, 'when something is scary you go and look at it']],
      ['big', 'When I be big?', ['Soon enough', 'Is soon now? ... Now?', 'energy', 3, 'I would be big soon enough'], ['No rush', 'Okay. I stay small today.', 'cuddly', 4, 'there is no rush to be big'], ['When you tidy up', 'I tidy! Look! I tidy!', 'tidy', 6, 'tidying up makes you grow']],
      ['worm', 'Why worm has no legs?', ['It does not need them', 'Lucky worm.', 'energy', -3, 'worms do not need legs'], ['It lent them to a spider', 'That is so nice!', 'cuddly', 4, 'a worm lent its legs to a spider'], ['Ask the worm', 'It said mind your own.', 'brave', 4, 'if you want to know a thing you should ask the worm']],
      ['share', 'Do I have to share?', ['It is nicer', 'Half for you. Small half.', 'greedy', -5, 'sharing is nicer'], ['Not always', 'Good. This one is mine.', 'greedy', 4, 'I do not always have to share'], ['Try it and see', 'I did it! It hurt!', 'brave', 3, 'you have to try sharing to know']],
    ],
    teen: [
      ['nobody', 'Nobody understands me.', ['I am listening', 'Okay. That helps. Do not tell anyone.', 'cuddly', 5, 'you would always listen'], ['I felt like that too', 'You were a teenager? Weird.', 'brave', 3, 'everybody feels misunderstood once'], ['Have a snack first', '...Fine. It was partly the snack.', 'greedy', 4, 'most problems are smaller after a snack']],
      ['boring', 'What if I am boring?', ['Try something odd', 'I am going to learn the spoon.', 'curious', 6, 'the cure for boring is trying something odd'], ['Boring is restful', 'I like that. Boring and proud.', 'energy', -4, 'being boring is restful'], ['You have never been boring', 'Ugh. Stop. Say it again.', 'cuddly', 4, 'I have never once been boring']],
      ['scared', 'I want to try but what if I am bad at it?', ['Be bad at it first', 'I can do that. I am great at that.', 'brave', 7, 'you have to be bad at a thing first'], ['Practise in secret', 'Nobody look at me until spring.', 'tidy', 4, 'you can practise in secret'], ['Then we laugh', 'Deal. But only we laugh.', 'cuddly', 4, 'if it goes wrong, we laugh']],
      ['room', 'I am NOT tidying my room.', ['Together, five minutes', 'Fine. Four minutes.', 'tidy', 6, 'five minutes together beats an hour alone'], ['It is your room', 'Respect. It does smell though.', 'brave', 4, 'my room is my business'], ['What lives in there?', 'We do not go near the corner.', 'curious', 3, 'something lives in the corner of my room']],
      ['like', 'Do you even like me, or just feed me?', ['I like you', '... Good. Whatever. Good.', 'cuddly', 7, 'you like me, and you said so'], ['Both', 'Honest. I can work with that.', 'brave', 3, 'you like me and you feed me'], ['Feeding you is love', 'That is the most parent thing ever said.', 'greedy', 4, 'food is a way of saying it']],
      ['late', 'Can I stay up late?', ['Just tonight', 'YES. I will be asleep in ten minutes.', 'energy', 4, 'staying up late is for special nights'], ['Sleep is good for you', 'Everything good is bad.', 'tidy', 4, 'sleep is good for me, annoyingly'], ['Ask me when you are old', 'I am TWO DAYS older than yesterday.', 'brave', 2, 'I could stay up when I was old']],
    ],
    adult: [
      ['day', 'How was your day? Really.', ['Good', 'Tell me the best bit. I will wait.', 'cuddly', 2, 'you had a good day and told me'], ['So-so', 'Then we sit. So-so is allowed.', 'cuddly', 4, 'so-so days are allowed'], ['Rough', 'Come here. I have two paws and no plans.', 'cuddly', 6, 'you had a rough day and we sat it out']],
      ['work', 'Should I get a job?', ['Follow the fun', 'Professional mud inspector it is.', 'curious', 4, 'I should follow the fun'], ['You have one: me', 'And I am excellent at it.', 'cuddly', 4, 'looking after you is my job'], ['Naps are a job', 'I will need a pay rise.', 'energy', -4, 'naps count as work']],
      ['sea', 'Where would you live, if anywhere?', ['By the sea', 'I will pack the bucket.', 'brave', 2, 'you would live by the sea'], ['In the woods', 'With the owl. She will want rent.', 'curious', 2, 'you would live in the woods'], ['Right here', 'Me too. I checked.', 'cuddly', 4, 'you would live right here']],
      ['fear', 'What are you scared of?', ['Spiders', 'I will stand in front. Far in front.', 'brave', 4, 'you are scared of spiders, so I go first'], ['Being forgotten', 'I have you in my diary. In pen.', 'cuddly', 5, 'you worry about being forgotten, and I wrote you down in pen'], ['Nothing', 'Not even the hoover? Legend.', 'brave', 3, 'you are scared of nothing, not even the hoover']],
      ['luck', 'Do you think we are lucky?', ['Very', 'I found you in a phone. Extremely.', 'cuddly', 3, 'we are very lucky'], ['We made it ourselves', 'With our own paws. Yes.', 'brave', 3, 'we made our own luck'], ['Ask me tomorrow', 'I will. I am writing it down.', 'curious', 3, 'I should ask you about luck again tomorrow']],
    ],
    elder: [
      ['best', 'Which was your favourite age of mine?', ['When you were tiny', 'I had no idea what a door was.', 'cuddly', 2, 'you liked me best when I was tiny'], ['The moody one', 'You are the only one, dear.', 'brave', 2, 'you even liked me as a teenager'], ['Now', 'Well. You have made an old thing blush.', 'cuddly', 3, 'you like me best now']],
      ['tell', 'What should I tell the next one?', ['Be brave', 'Brave. Yes. I will write it on the egg.', 'brave', 2, 'the next one should be brave'], ['Be kind', 'Kind first. The rest follows.', 'cuddly', 2, 'the next one should be kind'], ['Ask questions', 'Why? Hah. See, I still do it.', 'curious', 2, 'the next one should ask questions']],
      ['regret', 'Did we do it right, you and I?', ['We did our best', 'And our best was lovely.', 'cuddly', 2, 'we did our best'], ['Mostly', 'We will not mention the bathroom.', 'curious', 2, 'we mostly did it right'], ['Perfectly', 'Liar. Thank you, dear.', 'cuddly', 2, 'we did it perfectly']],
      ['slow', 'I am slower now. Do you mind?', ['Not one bit', 'Then let us be slow together.', 'cuddly', 3, 'you do not mind slow'], ['More time to look', 'That is what I think too.', 'curious', 2, 'slow means more time to look'], ['I will wait', 'You always did.', 'cuddly', 2, 'you always wait for me']],
    ],
  };
  let Q = null;   // the question in the air
  const left = () => { const L = ASK[stage()] || [], h = P().asked ||= {}; return L.filter(q => !h[q[0]]); };
  function wonder(force) {
    const p = P(); if (Q || !ASK[p.stage] || !left().length || (!force && (now() - (p.askedAt || 0) < 4 * HOUR || p.age < 2 * HOUR || G.S.tut < 3 || G.sub || G.tool || G.judge || G.guest))) return false;
    Q = { q: any(left()), t: 0 }; hush(); ACTOR.go(V.W / 2, 'babble', { busy: true, d: 1.6, then: () => { talk(p.stage === 'child' ? 'I have question!' : p.stage === 'teen' ? 'Can I ask you something? It is nothing.' : p.stage === 'elder' ? 'Come and sit. I was wondering.' : 'I have been thinking.', 3); ACTOR.setAct('look', { d: 3 }); } }); return true;
  }
  function answer() {
    const p = P(), [id, text, ...L] = Q.q; Q = null; UI.open('A big question', `<div class="hero">${UI.pic(p.species, p.g, { stage: p.stage, eye: 'wide', mouth: 'o', hat: SIM.outfit(G.S) })}<div>"${text}"</div></div>${L.map((a, i) => `<button class="btn alt" style="margin-top:8px" data-do="a:${i}">${a[0]}</button>`).join('')}<p class="soft" style="margin-top:12px">What you say shapes who ${UI.esc(p.name)} becomes. It will remember.</p>`, { a: i => { UI.close(); reply(id, L[+i]); } });
  }
  function reply(id, [, back, trait, n, told]) {
    const p = P(); (p.asked ||= {})[id] = 1; p.askedAt = now(); p.g[trait] = Math.round(SIM.clamp(p.g[trait] + n)); p.bond = SIM.clamp(p.bond + 1.5); p.love = SIM.clamp(p.love + 6); (p.told ||= []).push({ x: told, t: now(), s: p.stage });
    if (p.told.length > 24) p.told.shift(); SIM.note(G.S, 'love', `I asked a big question. You said ${told}.`); if (p.told.length >= 6) SIM.award(G.S, 'wise'); if (id === 'tell') p.advice = trait; fx('good'); puff('heart', A.x, V.ground - 50, 4); react('look', { d: .4, then: () => { react(n < 0 ? 'giggle' : 'love', { d: 2 }); talk(back, 4.5); } }); changed();
  }
  // Something you told it once, days ago.
  function recall() { const p = P(), L = (p.told || []).filter(t => now() - t.t > 20 * HOUR && t.s !== 'elder'); if (!L.length || now() - (p.toldAt || 0) < 10 * HOUR) return false; const t = any(L); p.toldAt = now(); react('near', { d: 4 }); talk(stage() === 'child' ? `You said ${t.x}!` : any([`You once told me ${t.x}. I think about that.`, `${up(t.x)}. You taught me that.`, stage() === 'elder' ? `When I was small you said ${t.x}. You were right, dear.` : `Remember telling me ${t.x}?`]), 5.5); return true; }

  // ---- teenagers: one mood a day ----
  const MOODS = { dramatic: 'dramatic today', cool: 'too cool today', rebel: 'rebelling today', dreamy: 'dreamy today', giggly: 'giggly today' };
  const phase = () => stage() === 'teen' ? Object.keys(MOODS)[Math.floor(SIM.hash01('mood' + P().g.id + SIM.dayKey(now())) * 5)] : null;
  let sign = null, doing = 0;
  const TUNE = [57, 60, 62, 0, 57, 60, 63, 62, 0, 57, 60, 62, 0, 60, 57];
  const TEEN = {
    dramatic: () => { react('sad', { d: 1.6, then: () => { fx('sad'); react('flop', { d: 3.2 }); talk(any(['My life is OVER. We are out of the good spoons.', 'Nobody has EVER been this tired.', 'I shall simply lie here. Tell my story.', 'A sock has gone missing and so has my will to live.', 'The bath was TWO degrees wrong.']), 5); } }); },
    cool: () => { react('flex', { d: 2.2, then: () => { react('cross', { d: 2.4 }); talk(any(['I do not skip. I glide.', 'Shades. Indoors. Yes.', 'Did you see that? No? Good. Yes.', 'I am not dancing. This is how I stand.']), 4); } }); },
    rebel: () => { if (sign) return TEEN.dramatic(); react('stomp', { d: 1.6, then: () => { fx('hit'); buzz(40); sign = { n: 0, t: 0, room: G.room }; ACTOR.setAct('sulk', { d: 40, busy: true, then: () => { if (sign) { sign = null; talk('Fine. I was finished anyway.'); } } }); talk(any(['Do NOT come in.', 'You would not understand.', 'This is my wall now.']), 4); } }); },
    dreamy: () => { const l = any([['I wrote a poem.', 'The moon is round. The soup is warm.', 'You are the quiet in the storm.', 'It is not about anybody. Stop smiling.'], ['A poem, by me.', 'My socks are two. My thoughts are blue.', 'I put them on, and thought of you.', 'It is about socks. Mostly.'], ['This one is called Rain.', 'Rain.', 'Rain, rain, rain. Again.', 'It is very deep. You have to be a teenager.'], ['Do not laugh.', 'A star fell down. It bumped its knee.', 'I took it home. It looked like me.', 'You laughed. I saw.']]); lines(l, 'read'); },
    giggly: () => { react('giggle', { d: 2, then: () => { react('roll', { d: 2.2 }); talk(any(['Hee. Spoon. SPOON. Hahaha!', 'You said "tray". Hahaha! Tray!', 'I cannot. I cannot breathe. The fridge!', 'Stop making me laugh. You did not do anything? HAHA!']), 4.5); } }); },
    guitar: () => { let i = 0; const r = G.room, s = setInterval(() => { if (i >= TUNE.length || !here() || r !== G.room || A.act !== 'dance') return clearInterval(s); if (TUNE[i]) SND.pluck(TUNE[i]); i++; }, 210); over(3.4, (k, t) => { const x = A.x + Math.sin(t * 6.3) * 5, y = V.ground - (V.ground - (G.petTop || V.ground - 50)) * .32; cx.translate(x | 0, y | 0); cx.rotate(-.45); px(INK, -11, -7, 18, 13); px('#e0405e', -10, -6, 16, 11); px('#fff3dc', -5, -3, 6, 5); px(INK, 6, -3, 24, 5); px('#c98a5c', 7, -2, 22, 3); px(INK, 27, -5, 7, 9); px('#8a5a3c', 28, -4, 5, 7); }, true); react('dance', { d: 3.4, then: () => { puff('note', A.x, V.ground - 60, 6, { w: 50 }); react('flex', { d: 1.6 }); talk(any(['Thank you, living room!', 'We are called Soup Tragedy.', 'That one goes out to the neighbours. Sorry, neighbours.']), 4); } }); },
  };
  // Several lines, one after another, while it keeps doing one thing.
  function lines(l, act, end, wait = 3.6) { let i = 0; const next = () => { if (i >= l.length) { tale = null; end ? end() : react('shy', { d: 2.4 }); return; } talk(l[i], wait + .4); i++; react(act, { d: wait, then: next }); }; tale = { skip: () => { A.t = A.d + 1; } }; next(); }
  let tale = null;

  // ---- elders: stories made of what really happened ----
  function story(done) {
    const p = P(); if (!here()) return false; const M = (p.past || []).filter(m => m.id !== 'hatch').slice(), pick = []; while (M.length && pick.length < 3) pick.push(M.splice(R() * M.length | 0, 1)[0]); pick.sort((a, b) => a.t - b.t); const d = t => Math.max(0, Math.floor((p.age - (now() - t)) / SIM.DAY)), told = any((p.told || []).filter(t => t.s !== 'elder').concat([null]));
    const l = [any(['Come close. I will tell you a story.', 'Are you sitting comfortably? Then I will begin.']), any(['Once there was an egg, warm as toast, inside a telephone.', 'It starts with an egg, and somebody who kept it warm.']), ...pick.map((m, i) => `${['When I was', 'Then, when I was', 'And when I was'][i]} ${d(m.t) < 1 ? 'brand new' : d(m.t) === 1 ? 'one day old' : d(m.t) + ' days old'}, ${m.x}.`), ...(told ? [`Somebody wise told me ${told.x}.`] : []), any(['And do you know who the somebody was? You.', 'It has a happy ending. I am sitting in it.', 'The end. Well. Not quite yet.'])];
    G.chair = { room: G.room }; hush(); ACTOR.go(V.W / 2, 'sit', { busy: true, d: .1, then: () => lines(l, 'sit', () => { G.chair = null; p.storyAt = now(); p.stories = (p.stories || 0) + 1; SIM.play(G.S, 6, 'charm', .6); p.love = SIM.clamp(p.love + 8); p.bond = SIM.clamp(p.bond + 1); if (p.stories >= 5) SIM.award(G.S, 'tales'); fx('good'); puff('heart', A.x, V.ground - 60, 5); react('adore', { d: 1.6, then: () => { nextAct(); done && done(); } }); if (p.ready) tick('story'); changed(); }, 4.6) }); return true;
  }
  const ELDER = [
    () => { if (now() - (P().storyAt || 0) < 3 * HOUR) return ELDER[1](); talk('I feel a story coming on.', 2.5); react('look', { d: 2, then: () => story() }); },
    () => { const p = P(); over(5, (k, t) => { const x = A.x, y = V.ground - 20, w = 6 + k * 14; px(INK, x - w / 2 - 1, y, w + 2, 12); for (let i = 0; i < 5; i++) px(i & 1 ? '#fff3dc' : '#e0605e', x - w / 2, y + 1 + i * 2, w, 2); const n = Math.sin(t * 14) * 3; px('#c9ced8', x - 9 + n, y - 5, 2, 9); px('#c9ced8', x + 7 - n, y - 5, 2, 9); }, true); react('sit', { d: 5, then: () => { p.knit = (p.knit || 0) + 1; if (p.knit % 4 === 0) { MOMENTS.treasure(); } else { react('nod', { d: 1.6 }); talk(any(['Knit one, purl one, nap one.', 'It is a scarf. Or a very long sock.', 'Nearly finished. Three more to go.', 'For the next one, when it is cold.']), 4); } } }); },
    () => { react('nod', { d: 4, then: () => { react('cross2', { d: 1.2 }); talk(any(['I was not asleep. I was checking my eyelids.', 'What? Yes. Tuesday.', 'I heard every word, dear.']), 4); } }); },
    () => { react('window', { d: 3, then: () => talk(any(['When I was young, all this was pixels.', 'The young ones run everywhere. Where are they going?', 'You learn to like the slow bits.', 'I have seen a thousand clouds. That one is new.']), 5) }); },
  ];

  // Now and then, instead of the usual: something that only this age does.
  function act() {
    const p = P(); if (!p || p.sick || p.brat || p.energy < 14 || G.bub || G.sheet || G.S.tut < 3 || G.guest || G.t - doing < 45) return false; if (R() > .3) return false; doing = G.t;
    if (R() < .45 && wonder()) return true; if (R() < .3 && recall()) return true; const f = phase(); if (f) { (R() < .25 ? TEEN.guitar : R() < .75 ? TEEN[f] : TEEN[any(Object.keys(MOODS))])(); return true; }
    if (p.stage === 'elder') { any(ELDER)(); return true; } return false;
  }

  // ---- the last day. An elder never slips away while you are out: it waits for you, for up to three days. ----
  const DAY3 = [['meal', 'cake', 'Something nice to eat', 'Share any meal in the kitchen'], ['story', 'chat', 'One last story', 'Sit and listen'], ['stars', 'star', 'Sit in the garden', 'Just the two of us']];
  function tick(k) { const p = P(); if (!p?.ready || p.lastDay?.[k]) return; (p.lastDay ||= {})[k] = 1; fx('win'); const n = DAY3.filter(d => p.lastDay[d[0]]).length; UI.toast('love', n === 3 ? 'That was all of it. Open Our day when you are ready.' : `${n} of 3 lovely things done.`, 'Our day'); changed(); UI.tray(); }
  function lastDay() {
    const p = P(), n = UI.esc(p.name), L = p.lastDay ||= {}, all = DAY3.every(d => L[d[0]]); p.readySeen = 1;
    UI.open('Our day', `<div class="hero">${UI.pic(p.species, p.g, { stage: 'elder', eye: 'happy', hat: SIM.outfit(G.S) })}<div>${all ? `"That was a good day. I am not sad. I am full."` : `"I am very old now, and I will be a star soon. There is no hurry. Shall we have one more lovely day?"`}</div></div>${DAY3.map(([k, i, a, b]) => `<button class="card" style="width:100%;margin-top:8px;display:flex;gap:12px;align-items:center;text-align:left" data-do="go:${k}"${L[k] ? ' disabled' : ''}>${UI.ic(L[k] ? 'good' : i)}<span><b>${a}</b><br>${L[k] ? 'Done' : b}</span></button>`).join('')}<button class="btn${all ? '' : ' alt'}" style="margin-top:14px" data-do="bye">${all ? 'Say goodbye' : 'We are ready to say goodbye'}</button><p class="soft" style="margin-top:10px">${n} will wait for you. Take today, or tomorrow.</p>`,
      { go: k => { UI.close(); if (!awake()) return UI.toast('sleep', `${p.name} is asleep. Let it rest first.`); if (k === 'meal') { room('kitchen'); UI.toast('cake', 'Anything it likes.'); } else if (k === 'story') { room('living'); later('story', 'chat', () => story()) || story(); } else garden(); }, bye: () => gift() });
  }
  function garden() { room('garden'); const go = () => { ACTOR.go(V.W / 2, 'sit', { busy: true, d: .1, then: () => lines([any(['Listen. That is the whole world, breathing.', 'Good grass, this.']), 'I used to chase things out here.', 'When you look up, I will be the one that winks.', 'Stay a bit longer?'], 'sit', () => { tick('stars'); react('near', { d: 3 }); puff('heart', A.x, V.ground - 60, 5); }, 4.2) }); }; later('garden', 'star', go) || go(); }
  const GIFTS = [['brave', 'flex', 'Its courage', 'The next one starts out braver'], ['cuddly', 'love', 'Its warm heart', 'The next one starts out cuddlier'], ['curious', 'chat', 'Its questions', 'The next one starts out more curious']];
  function gift() { const p = P(), n = UI.esc(p.name); UI.open('Something to leave behind', `<p>${n} would like to give something to whoever comes next. What should it be?</p>${GIFTS.map(([k, , a, b]) => `<button class="card" style="width:100%;margin-top:8px;text-align:left" data-do="g:${k}"><b>${a}</b>${p.advice === k ? ' <span>(as you said)</span>' : ''}<br><span>${b}</span></button>`).join('')}<button class="btn alt" style="margin-top:14px" data-do="back">Not yet</button>`, { g: k => { UI.close(); goodbye(k); }, back: () => lastDay() }); }
  function goodbye(k) { const p = P(), M = (p.past || []).filter(m => m.id !== 'hatch'), pick = []; while (M.length && pick.length < 4) pick.push(M.splice(R() * M.length | 0, 1)[0]); SIM.sayGoodbye(G.S, k); hush(); noJudge(); chrome(false); SND.mode('night'); G.cine = { k: 'stars', t: 0, walk: [{ k: 'family', x: 'you gave me my name' }, ...pick.sort((a, b) => a.t - b.t)] }; save(true); }
  // The walk up the hill, past the things that happened. True while it is still walking.
  const STEP = 3.4;
  function hill(c) {
    if (!c.walk) return false; const end = c.walk.length * STEP + 1.5, p = P(); if (c.t > end || !p) { c.walk = null; c.t = 0; fx('wish'); return false; }
    const at = new Date(2026, 6, 1, 1).getTime(), H = x => V.H * .7 + Math.sin(x * .03) * 8 - 6; WORLD.sky(cx, 0, 0, V.W, V.H, at, G.t); const s = c.t * 22; cx.fillStyle = '#1d2748'; for (let i = 0; i < V.W; i++) { const y = H(i + s) | 0; cx.fillRect(i, y, 1, V.H); } cx.fillStyle = '#33406e'; for (let i = 0; i < V.W; i += 7) cx.fillRect(i - (s % 7) | 0, H(i - (s % 7) + s) - 2 | 0, 1, 3);
    const x = V.W * .4, i = Math.min(c.walk.length - 1, c.t / STEP | 0), q = c.t - i * STEP, m = c.walk[i]; stamp(ART.pet(p.species, p.g, { stage: 'elder', eye: 'happy', mouth: 'smile', dir: 1, walk: c.t * .9 % 1, hat: SIM.outfit(G.S), wag: G.t * 2 }), x, H(x + s) + 1);
    const a = Math.max(0, Math.min(1, q * 1.6, (STEP - q) * 1.6)), Y = V.H * .34 - q * 4 | 0, X = V.W / 2 | 0; cx.globalAlpha = a; px(INK, X - 17, Y - 17, 34, 34); px('#fff3dc', X - 15, Y - 15, 30, 30); cx.drawImage(ART.icon(m.k), X - 11, Y - 11, 22, 22); cx.font = '600 10px GamePixel, monospace'; cx.textAlign = 'center'; cx.fillStyle = '#ffffff'; let y = Y + 32, l = ''; for (const w of (up(m.x) + '.').split(' ')) { if (cx.measureText(l + ' ' + w).width > V.W - 22) { cx.fillText(l, X, y); y += 12; l = w; } else l = l ? l + ' ' + w : w; } cx.fillText(l, X, y); cx.textAlign = 'left'; cx.globalAlpha = 1; if (R() < .1) puff('spark', R() * V.W, V.H * .5, 1); return true;
  }

  // ---- everybody who lived here is a star over the garden ----
  const heaven = () => (G.S.album || []).filter(a => a.how === 'age').slice(0, 12).map(a => ({ a, x: 10 + SIM.hash01('hx' + a.g.id + a.end) * (V.W * .36) | 0, y: V.top + 26 + SIM.hash01('hy' + a.g.id + a.end) * 50 | 0 }));
  const night = () => G.room === 'garden' && WORLD.skyAt(now()).dark > .4 && !G.game;
  const CHAIR = () => WORLD.pb('rocker', 72, 86, B => { const W = ART.C.brown; B.e(36, 36, 25, 32, W, { n: 3.4 }); B.e(36, 37, 20, 27, ART.C.red, { n: 3.2 }); for (const [a, b] of [[28, 24], [44, 24], [36, 34], [28, 44], [44, 44]]) B.e(a, b, 1.4, 1.4, ART.C.yellow, { sep: false, tone: 4 }); B.e(36, 66, 29, 4.5, W, { n: 4 }); B.l(12, 44, 12, 74, 2.4, W); B.l(60, 44, 60, 74, 2.4, W); B.l(6, 47, 17, 45, 2.6, W); B.l(66, 47, 55, 45, 2.6, W); B.l(3, 74, 14, 79, 2, W); B.l(14, 79, 58, 79, 2, W); B.l(58, 79, 69, 74, 2, W); });
  function back() {
    if (G.chair && G.chair.room === G.room && here()) { const x = A.x | 0, y = V.ground, r = Math.sin(G.t * 1.6) * 2; cx.globalAlpha = .16; cx.fillStyle = '#ffc46a'; cx.beginPath(); cx.arc(x, y - 26, 62, 0, 7); cx.fill(); cx.globalAlpha = 1; cx.save(); cx.translate(x, y + 3); cx.rotate(r * .02); cx.drawImage(CHAIR(), -36, -78); cx.restore(); }
    if (night()) for (const s of heaven()) { const b = Math.sin(G.t * 2 + s.x) > .7 ? 1 : 0; px('#fff6c8', s.x - 1, s.y - 3 - b, 3, 7 + b * 2); px('#fff6c8', s.x - 3 - b, s.y - 1, 7 + b * 2, 3); px('#ffffff', s.x, s.y, 1, 1); }
  }
  function front() {
    if (Q) { if (!here() || (Q.t += .016) > 45) Q = null; else if (A.tx === null) { const X = Math.max(3, Math.min(V.W - 27, A.x + 12)) | 0, Y = (G.petTop || V.ground - 50) - 22 + (Math.sin(G.t * 5) > 0 ? 1 : 0) | 0; px(INK, X, Y, 24, 24); px('#ffc145', X + 2, Y + 2, 20, 20); px(INK, X - 2, Y + 24, 5, 4); cx.fillStyle = INK; for (const [a, b, w, h] of [[8, 5, 8, 3], [14, 7, 3, 5], [10, 11, 5, 3], [10, 13, 3, 3], [10, 17, 3, 3]]) cx.fillRect(X + a, Y + b, w, h); } }
    if (sign) { if (sign.room !== G.room || !here()) { sign = null; if (A.act === 'sulk') A.d = 0; return; } const x = Math.min(V.W - 34, A.x + 30) | 0, y = V.ground, j = Math.sin(G.t * 40) * Math.max(0, .3 - (G.t - (sign.hit || -9))) * 8 | 0; px(INK, x - 1 + j, y - 20, 4, 24); px(INK, x - 21 + j, y - 42, 44, 24); px('#fff3dc', x - 19 + j, y - 40, 40, 20); cx.font = '600 10px GamePixel, monospace'; cx.textAlign = 'center'; cx.fillStyle = '#c03a4a'; cx.fillText('KEEP', x + 1 + j, y - 31); cx.fillText('OUT', x + 1 + j, y - 22); cx.textAlign = 'left'; }
  }
  function tap(x, y) {
    if (sign && here() && y > V.ground - 70 && y < V.ground + 8 && (Math.abs(x - A.x - 30) < 26 || Math.abs(x - A.x) < 22)) {
      if (G.t - (sign.hit ?? -9) < .5) { talk('Stop BANGING!', 2); sign.n = 0; sign.hit = G.t; return true; } sign.hit = G.t; sign.n++; fx('chop'); buzz(15); if (sign.n < 3) { talk(['What.', 'I am busy being angry.'][sign.n - 1], 2); return true; }
      sign = null; fx('good'); SIM.play(G.S, 5, 'charm', .5); P().bond = SIM.clamp(P().bond + .8); react('look', { d: 1, then: () => { react('near', { d: 3 }); puff('heart', A.x, V.ground - 50, 4); talk(any(['You knocked. Nobody ever knocks. Fine. Hug.', 'Okay. You can come in. Not the plants.', 'I was going to come out anyway. In a year.']), 5); } }); changed(); return true;
    }
    if (tale && here() && Math.abs(x - A.x) < 34 && y > V.ground - 110 && y < V.ground + 8) { tale.skip(); return true; }
    if (Q && here() && A.tx === null && Math.abs(x - A.x) < 38 && y > (G.petTop || 0) - 28 && y < V.ground + 6) { answer(); return true; }
    if (night()) { const s = heaven().find(s => Math.hypot(s.x - x, s.y - y) < 12); if (s) { fx('wish'); puff('spark', s.x, s.y, 8); UI.toast('star', `${Math.max(1, Math.floor(s.a.age / SIM.DAY))} days, and every one of them yours.`, s.a.name); return true; } } return false;
  }
  const shades = () => phase() === 'cool' && !P().asleep;
  // The first time it is ready, say so once, gently.
  function ready() { const p = P(); if (!p?.ready || p.readySeen || !here() || G.sheet || MOMENTS.busy()) return; lastDay(); changed(); }
  globalThis.AGES = { act, wonder, answer, recall, story, lastDay, tick, gift, goodbye, hill, back, front, tap, shades, phase, ready, heaven, mood: () => MOODS[phase()], ASK, TEEN, ELDER, get q() { return Q; }, get sign() { return sign; }, get tale() { return tale; }, clear: () => { Q = sign = tale = null; G.chair = null; } };
})();
