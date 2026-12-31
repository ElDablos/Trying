// Learning by talking. You tell it things in plain sentences; it keeps them, uses them, and asks when it does not know.
// Everything stays in the save file on this phone. There is no AI service behind it: it is patterns, memory and nosiness.
(() => {
  const any = a => a[Math.random() * a.length | 0], cap = s => s[0].toUpperCase() + s.slice(1), MIN = 60e3;
  const tidy = s => String(s).replace(/[^\p{L}\p{N}'’&+\-*.: ]/gu, ' ').replace(/[.:]+(?=\s|$)/g, ' ').replace(/’/g, "'").replace(/\s+/g, ' ').trim();
  const FLIP = { my: 'your', your: 'my', mine: 'yours', yours: 'mine', me: 'you', i: 'you', "i'm": 'you are' }, flip = s => s.split(' ').map(w => FLIP[w.toLowerCase()] || w).join(' ');
  const NOT = /^(it|this|that|these|those|he|she|they|we|you|i|there|here|what|who|where|when|why|how|which|is|are|do|does|can|will|if|and|but|so|because|not|name|today|tomorrow|everything|nothing|something|time|day|am|me|u|please)\b/;
  const ASKS = [['name', 'What is your name?', 'What your name?'], ['favourite colour', 'What is your favourite colour?', 'What colour you like?'], ['favourite food', 'What is your favourite food?', 'What you eat?'], ['favourite animal', 'What is your favourite animal? Careful now.', 'What animal you like?'], ['best friend', 'What is your best friend called?', 'Who your friend?'], ['favourite song', 'What is your favourite song?', 'What song you like?'], ['favourite season', 'Which season do you like best?', 'You like summer?']];
  const FEEL = {
    low: [/\b(sad|down|lonely|upset|depressed|heartbroken|crying|awful|terrible|rubbish|miserable|bad|not (?:ok|okay|good|great|happy|well))\b/, ['Oh no. Hug!', 'I sit with you.'], ['Come here. I am small but I am a very good sitter-next-to.', 'You do not have to fix it right now. Stay with me a bit.', 'I am sorry. Do you want the good end of the rug?'], 'near'],
    worn: [/\b(tired|exhausted|sleepy|knackered|stressed|worn out|busy|overwhelmed|worried|anxious|nervous|scared)\b/, ['You nap! I guard!', 'Big breath!'], ['Breathe in with me. And out. I do this before baths.', 'Sit down for a minute. The world can hold itself up.', 'You have done enough for today. I checked.'], 'near'],
    ill: [/\b(ill|sick|poorly|unwell|hurt|a cold|headache)\b/, ['Medicine! And soup!'], ['Soup, blanket, me. In that order.', 'Rest. I will keep the noise down. Mostly.'], 'near'],
    cross: [/\b(angry|annoyed|furious|cross|grumpy|mad)\b/, ['Grrr! I grrr too!'], ['Tell me who. I will stare at them.', 'Stamp your feet. It helps. I am something of an expert.'], 'stomp'],
    dull: [/\b(bored)\b/, ['Play play play!'], ['Bored? I have a ball, a garden and no plans.', 'Then we should do something silly at once.'], 'toy'],
    glad: [/\b(happy|great|good|excited|amazing|fantastic|proud|wonderful|brilliant|fine|ok|okay|well|better)\b/, ['Yay! Yay!', 'Me too!'], ['Good! It suits you.', 'I knew it. You came in louder than usual.', 'Excellent. Let us both be insufferable about it.'], 'celebrate'],
  };
  const MONTH = 'january february march april may june july august september october november december'.split(' ');
  const book = B => B.told ||= {}, phrase = (k, t) => `${t.m ? 'your ' : ''}${k} ${t.p ? 'are' : 'is'} ${t.v}`;
  function keep(S, k, v, m, p) {
    const T = book(S.pet.brain); k = k.toLowerCase().slice(0, 28); v = v.trim().slice(0, 40); if (!k || !v) return null; const was = T[k]; delete T[k]; const t = T[k] = { v, ...(m ? { m: 1 } : {}), ...(p ? { p: 1 } : {}) }, l = Object.keys(T); if (l.length > 60) delete T[l[0]];
    S.pet.brain.lastTold = k; if (!was) SIM.note(S, 'word', `Learned something: ${phrase(k, t)}.`); if (l.length >= 12) SIM.award(S, 'scholar'); return was && was.v.toLowerCase() !== v.toLowerCase() ? was : null;
  }
  const find = (B, k) => { const T = book(B); k = k.toLowerCase().replace(/^(my|the|a|an) /, ''); if (T[k]) return [k, T[k]]; const by = Object.keys(T).find(q => T[q].v.toLowerCase() === k); return by ? [by, T[by], 1] : null; };
  const recall = (hit, kid) => { const [k, t, back] = hit; if (kid) return back ? `${cap(t.v)}! ${t.m ? 'Your' : ''} ${k}!`.replace('  ', ' ') : `${cap(t.v)}!`; if (back) return `${cap(t.v)}? ${t.m ? `That is your ${k}` : `That is ${k}`}. You told me.`; return any([`${cap(phrase(k, t))}. See? I listen.`, `Easy. ${cap(t.v)}.`, `${cap(t.v)}. It is written down in my head.`]); };
  function bday(S, v) { const w = v.toLowerCase().split(/[ -]/), m = MONTH.findIndex(q => w.some(x => x.length > 2 && q.startsWith(x))), d = w.map(x => parseInt(x)).find(n => n > 0 && n < 32); if (m >= 0 && d) S.pet.brain.facts.bday = [m + 1, d]; return m >= 0 && d; }
  const thanks = (kid, k, v, was, t) => was ? (kid ? `${cap(v)}? Okay!` : `I had "${was.v}" written down. Crossing it out. ${cap(v)}.`) : kid ? any([`${cap(v)}! Okay!`, `Ooh! ${cap(v)}!`]) : any([`${cap(phrase(k, t))}. I will remember that.`, `${cap(v)}. Noted, and underlined.`, `I did not know that. Now I do. ${cap(v)}.`]);
  function learn(S, kid, k, v, m, p) { v = flip(v); if (/birthday/.test(k)) bday(S, v); const was = keep(S, k, v, m, p), t = book(S.pet.brain)[k.toLowerCase().slice(0, 28)]; return t ? { text: thanks(kid, k.toLowerCase(), t.v, was, t), act: 'nod', new: 1 } : null; }

  // Returns { text, act } or null when it has nothing to add and the older, simpler chat should answer.
  function hear(S, raw) {
    raw = String(raw); const p = S.pet, B = p.brain, baby = p.stage === 'baby', kid = baby || p.stage === 'child', o = tidy(raw), s = o.toLowerCase(), q = /\?\s*$/.test(raw) || /^(what|who|where|when|why|how|which|is|are|do|does|did|can|could|will|would|should|have|has|tell me)\b/.test(s), pick = (a, b) => any(kid ? a : b); let k;
    if (!s) return null;
    if (/\b(suicid\w*|kill (?:my ?self)|want to die|end my life|hurt(?:ing)? my ?self|self harm)\b/.test(s)) { B.ask = null; return { text: 'I am only a small pet, and this is bigger than me. Please tell someone you trust right now, or call your local emergency number. You matter to me.', act: 'near', long: 12 }; }
    const r = answer(); if (r && baby && r.new) return { text: any(['Ooo?', 'Bubu?', 'Pip!']), act: 'look', new: 1 }; return r && baby ? null : r;

    function answer() {
      const ask = B.ask; B.ask = null;
      if (/^(?:please )?forget (?:about )?(.+)$/.test(s)) { const w = s.match(/forget (?:about )?(.+)$/)[1], key = /^(that|it|this)$/.test(w) ? B.lastTold : find(B, w)?.[0]; if (key && book(B)[key]) { delete B.told[key]; if (/birthday/.test(key)) delete B.facts.bday; return { text: pick(['Gone! Poof!'], [`Forgotten. Forgotten what? Exactly.`, 'Gone. I have put a biscuit in the space.']), act: 'nod' }; } return { text: pick(['Forget what?'], ['I did not know it to begin with.']), act: 'look' }; }
      // an answer to something it just asked
      if (ask && S.last - ask.at < 10 * MIN && !q && s.split(' ').length <= 7 && !/^(my|i have|i've)\b.* is /.test(s)) {
        if (/^(no|nope|nah|dunno|idk|not telling|i don't know|i dont know|nothing|none|secret|skip)\b/.test(s)) return { text: pick(['Okay!'], ['Fair enough. A creature needs secrets.', 'Keep it. I will ask again when you are sleepy.']), act: 'look' };
        const v = o.replace(/^(?:it's|its|it is|they are|they're|that's|that is|i'm|i am|i like|i love|probably|maybe|um|well|definitely|call me|my name is|called|means?)\s+/i, '').replace(/^(?:called|named)\s+/i, '').trim();
        if (v) { if (ask.k === 'name') { S.owner = cap(v.split(' ')[0].slice(0, 14)); SIM.note(S, 'happy', `My human is called ${S.owner}. I will not forget.`); return { text: kid ? `${S.owner}! ${S.owner}!` : `${S.owner}. I will remember that forever.`, act: 'jump', new: 1 }; } return learn(S, kid, ask.k, v, ask.m, ask.p); }
      }
      // what it knows
      if (/what do you know about me|what (?:have|did) (?:i|you) (?:told|tell|learned?|remember)|what do you remember/.test(s)) { const T = book(B), l = Object.keys(T).filter(x => T[x].m), a = (l.length ? l : Object.keys(T)).sort(() => Math.random() - .5).slice(0, 2).map(x => phrase(x, T[x])); if (S.owner) a.unshift(`you are ${S.owner}`); if (B.facts.like) a.push(`you like ${B.facts.like}`); return { text: a.length ? kid ? `${cap(a[0])}!` : `Let me see. ${cap(a.slice(0, 3).join(', '))}.` : pick(['You are you!'], ['Not much yet. Tell me something. Anything.']), act: 'nod' }; }
      if (/what do i (?:like|love)/.test(s)) return { text: B.facts.like ? kid ? `${cap(B.facts.like)}!` : `${cap(B.facts.like)}. You told me, and you had a face on when you said it.` : pick(['Me!'], ['Me, I assume. You never said.']), act: 'look' };
      if (/what do i (?:hate|not like|dislike)/.test(s)) return { text: B.facts.hate ? kid ? `${cap(B.facts.hate)}! Bleh!` : `${cap(B.facts.hate)}. We do not mention it.` : pick(['Dunno!'], ['You have not said. Mondays?']), act: 'look' };
      // sums, clock and weather
      if ((k = s.match(/(\d{1,4})\s*(\+|plus|-|minus|\*|x|times)\s*(\d{1,4})/))) { const a = +k[1], b = +k[3], n = /\+|plus/.test(k[2]) ? a + b : /-|minus/.test(k[2]) ? a - b : a * b; return kid ? { text: n >= 0 && n <= 5 ? `${n}! I count toes!` : 'Lots!', act: 'look' } : { text: p.smart > 25 || n < 21 ? `${n}. I did it on my toes.` : any([`${n + 1}. Or ${n}. Around there.`, `Too many. Fine, ${n}.`]), act: 'nod' }; }
      if (/what time|what.?s the time/.test(s)) { const d = new Date(S.last); return { text: kid ? 'Snack time!' : `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}. So, nearly snack time.`, act: 'look' }; }
      if (/what day is|which day is/.test(s)) return { text: kid ? 'Today!' : `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date(S.last).getDay()]}. All day, apparently.`, act: 'look' };
      if (/weather|is it (?:raining|snowing|sunny|cold|hot)/.test(s) && q) { const w = SIM.weather(S.last).sky; return { text: kid ? { rain: 'Splish!', snow: 'Snow!' }[w] || 'Sky!' : { rain: 'Raining, out of my window. The snail is delighted.', snow: 'Snow! Proper snow! Get your boots.' }[w] || 'Dry, out of my window. Good digging weather.', act: 'window' }; }
      if (/^(?:thank you|thanks|cheers|ta)\b/.test(s)) return { text: pick(['Welcome!'], ['Any time. Well, not before nine.', 'You are welcome. I accept soup.']), act: 'nod' };
      if (/^(?:yes|yeah|yep|ok|okay|sure|no|nope)$/.test(s)) return { text: /^n/.test(s) ? pick(['Aww.'], ['Fine. I will ask again tomorrow.', 'Understood. Mostly.']) : pick(['Yay!'], ['Good. Settled, then.', 'I knew you would say that.']), act: 'nod' };
      if (/what can (?:you|i) (?:say|do|talk|teach)|how do (?:you|i) (?:learn|talk|teach)/.test(s)) return { text: kid ? 'Tell me things!' : 'Tell me things. "My dog is called Rex." Then ask me later.', act: 'near' };
      if (/^(?:lol|haha\w*|hehe\w*|hihi|lmao|rofl)\b/.test(s)) return { text: pick(['Hee hee!'], ['I do not know what I said, but I will say it again.', 'You laughed! Write that down.']), act: 'giggle' };
      if (/what are you (?:doing|up to|thinking)/.test(s)) return { text: pick(['Being me!', 'Looking at you!'], p.bladder > 60 ? ['Trying not to think about waterfalls.'] : p.food < 45 ? ['Thinking about lunch. Loudly.'] : ['Guarding the rug.', 'Waiting for you to ask me that.', 'Nothing. Very well, though.']), act: 'look' };
      if ((k = s.match(/^(?:can|could|will) you (dance|sing|jump|spin|roll|wave|juggle|stretch)\b/))) return { text: pick(['Look! Look!'], ['Can I? Stand back.', 'Watch this. Hold my snack.']), act: k[1] };
      if ((k = o.match(/^i(?: really)? miss (?:my |the )?(.{2,24})$/i)) && !/^you\b/i.test(k[1])) { B.facts.mood = { f: 'low', at: S.last }; const x = find(B, k[1]); return { text: kid ? 'Big hug!' : x ? `${cap(x[1].v)}. You told me about them. Missing somebody is love with nowhere to sit. Sit here.` : 'Missing somebody is love with nowhere to sit. You can put it here.', act: 'near' }; }
      if (!q && /^i(?:'m| am| am so| am very)? (?:so |very )?(?:hungry|starving)\b/.test(s)) return { text: pick(['Eat! I help!'], ['Then eat something. I will supervise.', 'Same. It is a lifestyle.']), act: 'taste' };
      if (!q && /\bmy .{2,16} (?:hurts|hurt|aches|is sore)\b/.test(s)) { B.facts.mood = { f: 'ill', at: S.last }; return { text: pick(...FEEL.ill.slice(1, 3)), act: 'near', new: 1 }; }
      if (!q && (k = o.match(/^i(?:'m| am)? (work|live|from)(?:ing)?( (?:in|at|as|for|near|with) .{2,30}| .{2,30})$/i))) return learn(S, kid, /work/i.test(k[1]) ? 'work' : 'home', k[2].trim(), 1);
      // how you are
      if (!q && (k = s.match(/\b(?:i am|i'm|im|i feel|i've been|feeling|today was|my day was)\s+(.+)$/)) && !/^(?:a|an|the|called|from)\b/.test(k[1]) && !/\b(?:hungry|years old)\b/.test(k[1])) for (const f in FEEL) if (FEEL[f][0].test(k[1])) { const [, a, b, act] = FEEL[f]; if (f === 'glad' && /\bnot\b/.test(k[1])) continue; B.facts.mood = { f, at: S.last }; p.love = SIM.clamp(p.love + 2); return { text: pick(a, b), act, new: f !== 'glad' }; }
      // telling it about you
      if (!q && (k = o.match(/^i(?: really)? (?:hate|don't like|dont like|do not like|dislike|can't stand|cant stand) (.{2,30})$/i))) { if (/^you\b/i.test(k[1])) return null; B.facts.hate = flip(k[1]); SIM.note(S, 'word', `My human does not like ${B.facts.hate}.`); return { text: kid ? `Bleh! ${cap(B.facts.hate)}!` : any([`${cap(B.facts.hate)}. Then I am against it too.`, `Noted. No ${B.facts.hate} in this house.`]), act: 'yuck', new: 1 }; }
      if (!q && (k = o.match(/^i(?: have|'ve got| have got|'ve) (a|an|two|three|four|some|\d) (.{2,24}?)(?: (?:called|named) (.{1,24}))?$/i)) && !/^(?:headache|cold|question|idea|secret|bad|good|new idea|fever|lot|bit)\b/i.test(k[2])) { const many = !/^an?$/i.test(k[1]); return k[3] ? learn(S, kid, k[2], k[3], 1, many) : (B.ask = { k: k[2].toLowerCase(), m: 1, at: S.last, ...(many ? { p: 1 } : {}) }, { text: kid ? `${cap(k[2])}! What name?` : many ? `You have ${k[1].toLowerCase()} ${k[2]}? What are they called?` : `You have ${k[1].toLowerCase()} ${k[2]}? What is it called?`, act: 'jump', new: 1 }); }
      if (!q && (k = o.match(/^i(?:'m| am) (?:a|an) (.{3,28})$/i))) return learn(S, kid, 'job', k[1], 1);
      if (!q && (k = o.match(/^i(?:'m| am) (\d{1,3})(?: years old)?$/i))) return learn(S, kid, 'age', k[1], 1);
      if (!q && (k = o.match(/^(my |the |a |an )?(.{2,28}?) (is called|is named|are called|'s name is|is|are|means|was born on) (.{1,40})$/i)) && !NOT.test(k[2].toLowerCase()) && k[2].toLowerCase() !== p.name.toLowerCase() && k[2].split(' ').length <= 4) return learn(S, kid, k[2].replace(/'s name$/i, ''), k[4], /^my/i.test(k[1] || ''), /^are/i.test(k[3]));
      // asking it about something
      if ((k = s.match(/^(?:what|which) (colour|color|kind|sort|shape|size)(?: of .+?)? (?:is|are) (my |the |a |an )?(.{2,28})$/))) { const hit = find(B, k[3]) || find(B, `favourite ${k[1]}`); if (hit) return { text: recall(hit, kid), act: 'nod' }; }
      if ((k = s.match(/^(?!what (?:colour|color|kind|sort|shape|size)\b)(?:do you (?:know|remember)|what|who|where|when|what's|who's|whats|whos|tell me)(?: (?:is|are|was|about|does|do))?\s+(my |the |a |an |your )?(.{2,28}?)(?: called| mean| name| named| again)?$/)) && k[1] !== 'your ' && !NOT.test(k[2])) {
        const hit = find(B, k[2].replace(/'s name$/, '')); if (hit) return { text: recall(hit, kid), act: 'nod' };
        const who = Object.values(DATA.TOWN).find(n => n.name.toLowerCase().split(' ').some(w => w.length > 3 && k[2].split(' ').includes(w))); if (who) return person(who); if (S.mate && k[2] === S.mate.name.toLowerCase()) return { text: kid ? 'My friend! Lives here!' : `${S.mate.name}? Lives here. Eats here. Mostly eats.`, act: 'look' };
        if (/^(?:who|what|do you know|tell me)/.test(s) && !BRAIN.foodIn(s) && !/favou?rite|you\b|wrong|happened|story|joke|did|think|want|like\b/.test(s)) { B.ask = { k: k[2], at: S.last, ...(k[1] === 'my ' ? { m: 1 } : {}) }; return { text: kid ? `Dunno! What is ${k[1] === 'my ' ? 'your ' : ''}${k[2]}?` : any([`No idea. What is ${k[1] === 'my ' ? 'your ' : ''}${k[2]}? Tell me and I will know next time.`, `You never told me. Go on: ${k[1] === 'my ' ? 'your ' : ''}${k[2]} is...?`]), act: 'look' }; }
      }
      const n = Object.values(DATA.TOWN).find(n => s.split(' ').includes(n.name.toLowerCase().split(' ').pop())); if (n && !/^my /.test(s)) return person(n);
      if ((k = s.match(/(?:what do you think (?:of|about)|do you like|do you love|do you hate)\s+(?:my |the |a |an )?(.{2,24})$/)) && !BRAIN.foodIn(k[1]) && !/^(me|you)\b/.test(k[1])) { const v = SIM.hash01(p.g.id + 'op' + k[1]), x = flip(k[1]); return { text: kid ? v > .5 ? `${cap(x)}! Yes!` : `${cap(x)}? Bleh!` : v > .75 ? `${cap(x)}? Love it. Would marry it.` : v > .5 ? `I am in favour of ${x}.` : v > .25 ? `${cap(x)} and I are not currently speaking.` : `${cap(x)}? Overrated. I said it.`, act: v > .5 ? 'jump' : 'yuck' }; }
      const know = Object.keys(book(B)).find(x => x.length > 2 && ` ${s} `.includes(` ${x} `)); if (know && !q) return { text: kid ? `${cap(know)}! ${cap(B.told[know].v)}!` : any([`${cap(know)}? I know about that. ${cap(phrase(know, B.told[know]))}.`, `Ah, ${B.told[know].m ? 'your ' : ''}${know}. ${cap(B.told[know].v)}. I pay attention.`]), act: 'nod' };
      return null;
    }
    function person(n) { const id = Object.keys(DATA.TOWN).find(x => DATA.TOWN[x] === n), r = S.town?.rel[id] || 0; return { text: r < 1 ? kid ? 'Who that?' : `${n.name}? From the village? We have not been introduced.` : kid ? `${n.name}! Nice!` : any(r >= 40 ? [`${n.name} is one of my favourite people with a job.`, `I would trust ${n.name} with my second best sock.`] : [`${n.name}? ${n.job}, down in the village. We nod.`, `I am still working ${n.name} out.`]), act: 'look' }; }
  }
  // Now and then it asks you something back. At most three a day, never the same one twice.
  function wonder(S) {
    const p = S.pet, B = p.brain; if (p.stage === 'baby' || B.ask) return ''; const d = SIM.dayKey(S.last), W = B.wonder?.d === d ? B.wonder : B.wonder = { d, n: 0, done: B.wonder?.done || [] }; if (W.n >= 3 || Math.random() > .5) return '';
    const l = ASKS.find(([k]) => !W.done.includes(k) && (k === 'name' ? !S.owner : !book(B)[k])); if (!l) return ''; W.n++; W.done.push(l[0]); B.ask = { k: l[0], m: 1, at: S.last }; return p.stage === 'child' ? l[2] : l[1];
  }
  // For quiet moments and hellos.
  function musings(S) { const T = book(S.pet.brain), l = Object.keys(T); if (!l.length) return null; const k = any(l), t = T[k]; return S.pet.stage === 'child' ? `${cap(t.v)}! ${cap(k)}!` : any([`I was just thinking. ${cap(phrase(k, t))}. You told me that.`, t.m ? `Say hello to your ${k} from me. Even if that makes no sense.` : `${cap(phrase(k, t))}. I tell everyone.`]); }
  function greet(S) {
    const p = S.pet, f = p.brain.facts, d = new Date(S.last), y = d.getFullYear(); if (p.stage === 'baby') return null; const kid = p.stage === 'child';
    if (f.bday && f.bday[0] === d.getMonth() + 1 && f.bday[1] === d.getDate() && f.sang !== y) { f.sang = y; return kid ? 'Happy birthday you!!' : `Happy birthday${S.owner ? ', ' + S.owner : ''}! I remembered. I have been awake since four.`; }
    const m = f.mood, h = m && (S.last - m.at) / 36e5; if (m && h > 3) { f.mood = null; if (h < 48 && m.f !== 'glad' && m.f !== 'dull') return kid ? 'You better now?' : { low: 'You were sad last time. Any better?', worn: 'Did you get some rest? I kept checking.', ill: 'Feeling better? I saved you the blanket.', cross: 'Still cross? I practised my stare, just in case.' }[m.f]; }
    return null;
  }
  globalThis.TALK = { hear, wonder, musings, greet, phrase, book, cap };
})();
