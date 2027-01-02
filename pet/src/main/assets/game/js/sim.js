// The life simulation. Pure logic: no drawing, no DOM, no clock of its own.
// Time only moves through advance(), in whole minutes, using a random generator stored in the save.
// That makes the future predictable: forecast() runs a copy ahead to learn exactly when the pet will
// next need something, which is how notifications stay truthful while the app is closed.
(() => {
  const MIN = 60000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const NEEDS = ['food', 'energy', 'clean', 'fun', 'love'];
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));

  // Points lost per waking hour (bladder fills instead).
  const RATE = {
    baby:  { food: 40, energy: 18, clean: 12, fun: 34, love: 30, bladder: 50 },
    child: { food: 13, energy: 3.5, clean: 5, fun: 13, love: 9, bladder: 15 },
    teen:  { food: 10.5, energy: 3.1, clean: 5, fun: 11, love: 7, bladder: 12 },
    adult: { food: 8.5, energy: 2.9, clean: 4, fun: 8.5, love: 6.5, bladder: 10 },
    elder: { food: 7.5, energy: 3.6, clean: 4, fun: 6, love: 7, bladder: 12 },
  };
  const STAGE_HOURS = { baby: 1, child: 47, teen: 72, adult: 13 * 24 };

  // ---- randomness (mulberry32, state kept in the save) ----
  function rnd(S) {
    let t = (S.seed = (S.seed + 0x6D2B79F5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (S, a) => a[Math.floor(rnd(S) * a.length)];
  function hash(str) { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
  const hash01 = s => { let h = hash(s); h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---- genetics ----
  const TRAITS = Object.keys(DATA.TRAITS);
  function randomGenome(S) {
    const n = DATA.RARE_FROM, g = {
      coat: Math.floor(rnd(S) * n), accent: Math.floor(rnd(S) * n), pattern: Math.floor(rnd(S) * DATA.PATTERNS.length),
      eye: Math.floor(rnd(S) * 6), size: Math.floor(rnd(S) * 3), pitch: Math.floor(rnd(S) * 10), id: Math.floor(rnd(S) * 65536),
    };
    if (rnd(S) < 1 / 40) g.coat = n + Math.floor(rnd(S) * 3);
    for (const t of TRAITS) g[t] = Math.floor(10 + rnd(S) * 80);
    return g;
  }
  function cross(S, a, b) {
    const m = randomGenome(S), g = {};
    for (const k in m) {
      if (TRAITS.includes(k)) g[k] = Math.round(clamp((rnd(S) < .5 ? a[k] : b[k]) + (rnd(S) - .5) * 30, 0, 100));
      else g[k] = k === 'id' || rnd(S) < .08 ? m[k] : (rnd(S) < .5 ? a[k] : b[k]);
    }
    if (rnd(S) < 1 / 30) g.coat = DATA.RARE_FROM + Math.floor(rnd(S) * 3);
    return g;
  }
  // A friend code is the genome as bytes, a checksum and a name, in base32. No server involved.
  const B32 = 'ABCDEFGHJKMNPQRSTVWXYZ0123456789';
  function encodeFriend(p) {
    const g = p.g, sp = Object.keys(DATA.SPECIES).indexOf(p.species);
    const by = [g.coat, g.accent, g.pattern, g.eye, g.size, g.pitch, g.id >> 8, g.id & 255, ...TRAITS.map(t => g[t]), sp,
      ...[...p.name].map(c => c.charCodeAt(0)).filter(c => c > 31 && c < 127).slice(0, 10)];
    by.unshift(by.reduce((a, b) => (a * 31 + b) & 255, 7));
    let bits = 0, n = 0, out = '';
    for (const b of by) { bits = (bits << 8) | b; n += 8; while (n >= 5) { n -= 5; out += B32[(bits >> n) & 31]; } bits &= (1 << n) - 1; }
    if (n) out += B32[(bits << (5 - n)) & 31];
    return out.replace(/(.{5})(?=.)/g, '$1-');
  }
  function decodeFriend(code) {
    const by = []; let bits = 0, n = 0;
    for (const c of String(code).toUpperCase().replace(/[\s-]/g, '')) {
      const v = B32.indexOf(c); if (v < 0) return null;
      bits = (bits << 5) | v; n += 5; if (n >= 8) { n -= 8; by.push((bits >> n) & 255); } bits &= (1 << n) - 1;
    }
    const sum = by.shift(); if (by.length < 16 || sum !== by.reduce((a, b) => (a * 31 + b) & 255, 7)) return null;
    const [coat, accent, pattern, eye, size, pitch, hi, lo, ...rest] = by;
    if (coat >= DATA.COATS.length || accent >= DATA.COATS.length || pattern >= DATA.PATTERNS.length || eye > 5 || size > 2) return null;
    const g = { coat, accent, pattern, eye, size, pitch: pitch % 10, id: hi << 8 | lo };
    TRAITS.forEach((t, i) => g[t] = clamp(rest[i]));
    const species = Object.keys(DATA.SPECIES)[rest[TRAITS.length]]; if (!species) return null;
    return { g, species, name: String.fromCharCode(...rest.slice(TRAITS.length + 1)).replace(/[^\w '.!-]/g, '') || 'Friend' };
  }

  // ---- new saves and new pets ----
  // Fills in whatever a save from an older version does not have yet.
  // ---- clothes: one thing per place, and some only fit certain ages. Clothes that no longer fit wait for the next baby. ----
  const slotOf = id => DATA.SLOTS[DATA.HATS[id]?.[2] || 'head'][0], fits = (S, id) => !DATA.HATS[id]?.[3] || DATA.HATS[id][3].includes(S.pet?.stage);
  function outfit(S, use = S.use) { const l = ['body', 'neck', 'face', 'hands', 'hat', 'hold'].map(k => use[k]).filter(id => id && DATA.HATS[id] && fits(S, id)).map(id => S.dye?.[id] ? id + ':' + S.dye[id] : id); return l.length ? l : null; }
  function wear(S, id) { const k = slotOf(id); S.use[k] = S.use[k] === id ? null : id; if ((outfit(S) || []).length >= 5) award(S, 'dressed'); return S.use[k] === id; }
  // Every age brings something of its own to put on. Nappies and walking sticks go straight on.
  function agewear(S, tell) { const p = S.pet, id = p && DATA.AGEWEAR[p.stage]; if (!id || p.dressed === p.stage) return; p.dressed = p.stage; const k = slotOf(id), had = S.own.hat.includes(id); if (!had) S.own.hat.push(id); if (id === 'nappy' || (id === 'cane' && !S.use[k])) S.use[k] = id; if (tell && !had && !quiet && p.stage !== 'baby') newWear.push(id); }
  const newWear = [];

  // ---- the village: seven neighbours, three errands a day, a market at weekends ----
  const folk = Object.keys(DATA.TOWN).filter(k => !DATA.TOWN[k].market), townWord = r => r < 15 ? 'Stranger' : r < 40 ? 'Neighbour' : r < 75 ? 'Good friend' : 'Like family';
  const about = (id, t) => { const n = DATA.TOWN[id], d = new Date(t), h = d.getHours(), [a, b] = n.hours, late = new Date(t - 2 * HOUR); if (late.getMonth() === 11 && late.getDate() === 31 && late.getHours() > 15) return true; return (!n.market || marketDay(t)) && (a < b ? h >= a && h < b : h >= a || h < b); }, marketDay = t => [0, 6].includes(new Date(t).getDay());
  function town(S) {
    const T = S.town ||= { rel: {}, n: 0 }, d = dayKey(S.last); if (T.d === d) return T; Object.assign(T, { d, up: {}, met: {}, gave: {}, got: {}, sold: 0, said: {}, wish: 0 }); const h = k => hash01('town' + d + k), mix = (l, k) => l.map((v, i) => [h(k + i), v]).sort((a, b) => a[0] - b[0]).map(q => q[1]), who = mix(folk.filter(k => k !== 'luna'), 'w');
    T.jobs = mix(['bring', 'parcel', 'lost', 'dress'], 'k').slice(0, 3).map((k, i) => { let w = who[i]; if (k === 'parcel' && w === 'posy') w = who[4]; const j = { k, w }; if (k === 'bring') { j.f = ['apple', 'carrot', 'milk', 'rice', 'cookie', 'corn'][Math.floor(h('f') * 6)]; j.n = 1 + Math.floor(h('n') * 2); j.c = Math.round(DATA.FOODS[j.f].price * j.n * 1.4) + 10; } if (k === 'parcel') j.c = 14; if (k === 'lost') { j.i = Math.floor(h('l') * DATA.LOST.length); j.at = Math.floor(h('at') * 7); j.c = 16; } if (k === 'dress') { j.s = ['head', 'face', 'neck'][Math.floor(h('s') * 3)]; j.c = 14; } return j; });
    return T;
  }
  function befriend(S, id, n) {
    const T = town(S), was = T.rel[id] || 0, up = Math.max(0, Math.min(n, 22 - (T.up[id] || 0))), r = T.rel[id] = clamp(was + up), out = { up }; T.up[id] = (T.up[id] || 0) + up; if (townWord(was) !== townWord(r)) out.level = townWord(r);
    if (r >= 40 && !(T.perks ||= {})[id]) { T.perks[id] = 1; const k = DATA.TOWN[id].perk; if (S.own.hat.includes(k)) { S.coins += 60; out.coins = 60; } else { S.own.hat.push(k); out.perk = k; } remember(S, 'town' + id, 'love', `${DATA.TOWN[id].name} and I became good friends`); note(S, 'love', `${DATA.TOWN[id].name} gave me a present. We are good friends now.`); if (folk.every(f => T.rel[f] >= 40)) award(S, 'beloved'); }
    if (r >= 75 && !(T.best ||= {})[id]) { const k = Object.keys(DATA.KEEPSAKES).find(k => DATA.KEEPSAKES[k][2] === id); T.best[id] = 1; if (k) { (S.keep ||= {})[k] = 1; out.keep = k; remember(S, 'best' + id, 'k-' + k, `${DATA.TOWN[id].name} gave us ${DATA.KEEPSAKES[k][0].replace(/^(The|An?) /, q => q.toLowerCase())}`); if (Object.keys(S.keep).length >= 12) award(S, 'keep'); } }
    return out;
  }
  const greet = (S, id) => { const T = town(S); if (T.met[id]) return null; T.met[id] = 1; return befriend(S, id, 3); };
  function giveTo(S, id, f) { const T = town(S); if (!S.inv[f] || T.gave[id]) return null; if (!--S.inv[f]) delete S.inv[f]; T.gave[id] = 1; const fav = DATA.TOWN[id].likes.includes(f); if (fav) (T.fav ||= {})[id] = [...new Set([...(T.fav[id] || []), f])]; return { fav, ...befriend(S, id, fav ? 12 : DATA.FOODS[f].dish ? 8 : 5) }; }
  const jobReady = (S, j) => !j.done && (j.k === 'bring' ? (S.inv[j.f] || 0) >= j.n : j.k === 'dress' ? (outfit(S) || []).some(i => (DATA.HATS[i.split(':')[0]][2] || 'head') === j.s) : !!j.have);
  function jobDone(S, j) { if (!jobReady(S, j)) return null; if (j.k === 'bring' && !(S.inv[j.f] -= j.n)) delete S.inv[j.f]; j.done = 1; S.coins += j.c; const T = town(S); T.n++; if (T.n >= 10) award(S, 'errands'); note(S, 'happy', `Helped ${DATA.TOWN[j.w].name} in the village.`); return { c: j.c, ...befriend(S, j.w, 9) }; }
  // December and early January: one bauble a day on the village tree, and something small underneath it.
  function treeTime(S) { const T = town(S), y = new Date(S.last - 10 * DAY).getFullYear(); if (T.treeYear !== y) { T.treeYear = y; T.baub = []; } if (T.hung === T.d) return null; T.hung = T.d; if (T.baub.length < 16) T.baub.push(Math.floor(hash01('b' + T.d) * 5)); if (T.baub.length >= 7) award(S, 'bauble'); if (hash01('tg' + T.d) < .5) { S.inv.cookie = (S.inv.cookie || 0) + 1; return { food: 'cookie' }; } S.coins += 12; return { c: 12 }; }
  // Helping out in a shop: well paid the first time each day, just for fun after that.
  function shift(S, id, n) { const T = town(S), W = T.work ||= {}, p = S.pet, first = W.d !== T.d ? (Object.assign(W, { d: T.d, done: {} }), true) : !W.done[id]; W.done[id] = 1; T.shifts = (T.shifts || 0) + 1; p.fun = clamp(p.fun + 4 + n * 2); p.energy = clamp(p.energy - 2); if (T.shifts >= 15) award(S, 'helper'); if (!first) return { n }; const c = 4 + n * 6; S.coins += c; const o = { n, c, ...befriend(S, id, 2 + n * 2) }; if (id === 'crumb' && n) { o.food = n > 2 ? 'cake' : 'cookie'; S.inv[o.food] = (S.inv[o.food] || 0) + 1; } return o; }
  // Only what grows in the garden can be sold, so nothing from the shop can be sold back at a profit.
  function sell(S, f) { const T = town(S); if (!marketDay(S.last) || !DATA.CROPS[f] || !S.inv[f] || T.sold >= 12) return 0; if (!--S.inv[f]) delete S.inv[f]; T.sold++; const c = Math.floor(DATA.FOODS[f].price * .9); S.coins += c; return c; }
  function takeOffer(S, id) { const o = offer(S, id), T = town(S); if (!o || S.coins < o.c || (T.got[id] || 0) >= 3) return null; buy(S, o.kind, o.k, o.c); T.got[id] = o.kind === 'food' ? (T.got[id] || 0) + 1 : 3; return o; }
  // One coin in the fountain a day. Sometimes the fountain is generous.
  function wishWell(S) { const T = town(S); if (T.wish || S.coins < 1) return null; T.wish = 1; S.coins--; const r = hash01('well' + T.d); if (r < .3) { S.coins += 12; return 'coins'; } if (r < .6) { S.seeds.berry = (S.seeds.berry || 0) + 1; return 'seeds'; } S.pet.love = clamp(S.pet.love + 5); return 'warm'; }
  // What is in the shop windows today: always something you do not have yet, at a third off.
  function offer(S, id) {
    const T = town(S), h = hash01('offer' + T.d + id); if (id === 'crumb') { if (T.got[id] >= 3) return null; const l = ['cake', 'cookie', 'icecream', 'pizza'], k = l[Math.floor(h * l.length)]; return { kind: 'food', k, left: 3 - (T.got.crumb || 0), name: DATA.FOODS[k].name, was: DATA.FOODS[k].price, c: Math.ceil(DATA.FOODS[k].price * .66) }; }
    const L = id === 'stitch' ? Object.entries(DATA.HATS).filter(([k, v]) => v[1] > 0 && fits(S, k) && !S.own.hat.includes(k)).map(([k, v]) => ['hat', k, v]) : Object.entries(DATA.DECOR).filter(([d]) => d !== 'nest' || S.mate).flatMap(([d, l]) => Object.entries(l).filter(([k, v]) => v[1] > 0 && !S.own[d].includes(k)).map(([k, v]) => [d, k, v])); if (!L.length || T.got[id] >= 3) return null; const [kind, k, v] = L[Math.floor(h * L.length)]; return { kind, k, name: v[0], was: v[1], c: Math.ceil(v[1] * .66) };
  }
  function upgrade(S) { for (const k of ['face', 'neck', 'body', 'hands', 'hold']) if (S.use[k] === undefined) S.use[k] = null; if (S.use.hat && slotOf(S.use.hat) !== 'hat') { S.use[slotOf(S.use.hat)] = S.use.hat; S.use.hat = null; } if (S.pet) { agewear(S); const p = S.pet; p.weight = clamp(p.weight, idealWeight(p) * .7, idealWeight(p) * 1.9); if (!p.drill) { p.drill = {}; if (['teen', 'adult', 'elder'].includes(p.stage) && p.disc >= 50) p.skills = { toilet: S.last, light: S.last, snack: S.last }; } if (p.sick && !DATA.ILLS[p.ill]) p.ill = 'cold'; }
    for (const k in DATA.DECOR) { const free = Object.keys(DATA.DECOR[k]).find(i => DATA.DECOR[k][i][1] === 0 && DATA.DECOR[k][i][2] !== 'story'); S.own[k] ||= free ? [free] : []; if (S.use[k] === undefined) S.use[k] = free || null; } S.story ||= { n: 0, t: 0 }; if (S.found && !S.secrets) { S.secrets = {}; for (const k in S.found) if (k !== 'd' && k !== 'n') { S.secrets[k] = S.found[k]; delete S.found[k]; } }   // 1.6 kept both in one drawer
   
    const p = S.pet; if (p && !p.past) { p.past = [{ id: 'hatch', k: 'family', t: p.born, x: 'you gave me my name' }]; for (const d of (p.diary || []).slice().reverse()) if (d.kind === 'trip') remember(S, 'trip' + d.t, 'trip', d.text.replace(/^Went/, 'I went').replace(/\.$/, ''), d.t); } return S; }

  // ---- memories: real events it may bring up days or weeks later. x reads on from "Remember when". ----
  function remember(S, id, k, x, t = S.last) { const L = S.pet?.past; if (!L || L.some(m => m.id === id)) return; L.push({ id, k, t, x }); if (L.length > 40) L.splice(1, 1); }
  function recall(S, now) {
    const p = S.pet, days = m => Math.floor((now - m.t) / DAY), L = (p.past || []).filter(m => days(m) >= 1 && (!m.r || now - m.r > 6 * DAY)); if (!L.length || now - (p.recalled || 0) < 5 * HOUR) return null;
    const week = L.filter(m => days(m) % 7 === 0), m = (week.length ? week : L)[Math.floor(Math.random() * (week.length || L.length))], n = days(m); m.r = p.recalled = now;
    return { m, ago: n === 1 ? 'yesterday' : n < 7 ? `${n} days ago` : n === 7 ? 'a week ago today' : n % 7 === 0 ? `${n / 7} weeks ago today` : n < 21 ? `${n} days ago` : `${Math.floor(n / 7)} weeks ago` };
  }

  // ---- the star map ----
  const STORY = { meals: S => S.count.meals, bond: S => S.pet.bond, harvest: S => S.count.harvest, games: S => S.count.games, trips: S => S.count.trips || 0, dishes: S => Object.keys(S.book || {}).filter(k => k !== 'mush').length, tricks: S => S.count.tricks, stage: S => S.pet.gen > 1 ? 9 : ['baby', 'child', 'teen', 'adult', 'elder'].indexOf(S.pet.stage) };
  const PAGE_GAP = 20 * HOUR;
  // The page being worked towards: how far along, and whether it can be read now.
  function chapter(S, now) { const c = DATA.STORY[S.story.n]; if (!c || !S.pet || S.pet.dead) return null; const v = Math.min(c.n, Math.floor(STORY[c.k](S))), met = v >= c.n, wait = Math.max(0, S.story.t + PAGE_GAP - now); return { c, i: S.story.n, v, met, wait, ready: met && !wait }; }
  function turnPage(S, now) {
    const q = chapter(S, now); if (!q || !q.ready) return null; S.story.n++; S.story.t = now; S.coins += 25; S.pet.bond = clamp(S.pet.bond + 1); note(S, 'happy', `A new star came out: "${q.c.t}".`);
    if (S.story.n === DATA.STORY.length) { S.own.yard.push('lantern'); S.use.yard = 'lantern'; award(S, 'story'); } return q;
  }

  function newGame(now, mode, seed) {
    const S = {
      v: 1, seed: (seed ?? (now ^ (Math.random() * 2 ** 31))) | 0, last: now, created: now, mode: mode || 'classic', coins: 60, owner: '',
      inv: { milk: 3, apple: 2, rice: 2, cookie: 1 }, seeds: { carrot: 2 },
      own: { wall: ['peach'], floor: ['oak'], hat: [], toy: ['ball'] }, use: { wall: 'peach', floor: 'oak', hat: null, toy: 'ball' },
      set: { sound: true, music: true, haptics: true, notif: true }, light: true, sitter: false,
      garden: [null, null, null, null], trip: null, dex: {}, album: [], friends: [], best: {}, ach: {},
      count: { meals: 0, potty: 0, harvest: 0, steps: 0, games: 0, tricks: 0 }, daily: { day: '', gift: false, wishes: [] },
      foe: { h: '', m: {}, w: 0, l: 0, d: 0 }, pet: null, egg: null, tut: 0, first: {},
    };
    S.egg = { g: randomGenome(S), gen: 1, warmth: 0 };
    return upgrade(S);
  }
  function hatch(S, name) {
    const e = S.egg;
    S.pet = {
      name: name || 'Blip', g: e.g, gen: e.gen, parents: e.parents || null, born: S.last, age: 0, stage: 'baby', stageAge: 0, species: 'blip',
      food: 38, energy: 80, clean: 90, fun: 55, love: 60, bladder: 10, health: 100, weight: 10, sick: 0, sickFor: 0,
      poops: [], suds: 0, asleep: false, awakeUntil: 0, bed: 22, lightMiss: false, crit: {}, brat: 0, bratAsk: '',
      disc: 20, bond: 10, miss: 0, stageMiss: 0, smart: 0, fit: 0, charm: 0, wild: 0, nightTime: 0, dayTime: 0, dead: 0,
      brain: { cues: {}, habit: {}, known: {}, ate: [], visits: Array(24).fill(0), words: {}, facts: {}, mem: [] }, diary: [],
    };
    upgrade(S);
    S.egg = null; S.light = true; S.dex.blip = S.dex.blip || S.last;
    note(S, 'hatch', `Hatched! First thing I saw was you.`); if (e.heir) remember(S, 'heir', 'love', `${e.heir.from} left me ${{ brave: 'its courage', cuddly: 'its warm heart', curious: 'all its questions' }[e.heir.k]}`);
    award(S, 'hatch'); if (e.g.coat >= DATA.RARE_FROM) award(S, 'rare');
    if (e.gen >= 2) award(S, 'gen2'); if (e.gen >= 5) award(S, 'gen5');
  }
  function note(S, kind, text) {
    const p = S.pet; if (!p) return;
    p.diary.unshift({ t: S.last, kind, text }); if (p.diary.length > 120) p.diary.pop();
  }
  const pending = [];                       // achievements waiting to be shown
  let quiet = false;                        // true while forecasting
  function award(S, id) {
    if (S.ach[id]) return false;
    S.ach[id] = S.last; S.coins += DATA.ACHIEVEMENTS[id][2]; if (!quiet) pending.push(id); return true;
  }

  // ---- time of day ----
  function bedWindow(p) {                   // [bedtime, wake] in hours, bedtime may pass 24
    const len = { child: 10, teen: 9.5, adult: 8.5, elder: 9 }[p.stage]; if (!len) return null;
    const bed = p.bed + (p.stage === 'child' ? -1 : p.stage === 'elder' ? -.5 : 0);
    return [bed, bed + len];
  }
  function isNight(p, now) {
    const w = bedWindow(p); if (!w) return false;
    const d = new Date(now), h = d.getHours() + d.getMinutes() / 60;
    return (h >= w[0] && h < w[1]) || (h + 24 >= w[0] && h + 24 < w[1]);
  }
  const dayKey = t => { const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function weather(now) {
    const d = new Date(now), m = d.getMonth(), r = hash01('w' + dayKey(now) + (d.getHours() >> 2));
    const season = m < 2 || m === 11 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
    const sky = r < .5 ? 'clear' : r < .72 ? 'cloudy' : season === 'winter' ? 'snow' : r < (season === 'summer' ? .82 : .95) ? 'rain' : 'clear';
    return { season, sky };
  }

  // ---- mood ----
  function mood(p) {
    const lo = Math.min(p.food, p.energy, p.clean, p.fun, p.love), avg = (p.food + p.energy + p.clean + p.fun * 1.3 + p.love * 1.3) / 5.6;
    let m = avg * .6 + lo * .4; if (p.sick) m -= DATA.ILLS[p.ill]?.mild ? 8 : 25; if (p.poops.length) m -= 4 * p.poops.length; if (p.brat) m -= 15;
    return clamp(m);
  }
  function moodName(p) {
    if (p.dead) return 'gone'; if (p.asleep) return 'asleep'; if (p.sick) return 'sick'; if (p.brat) return 'cross';
    const m = mood(p); return m > 78 ? 'blissful' : m > 60 ? 'happy' : m > 42 ? 'okay' : m > 25 ? 'glum' : 'miserable';
  }
  // The most urgent thing the pet wants, or null.
  function want(p, light = true) {
    if (p.dead) return null; if (p.sick) return 'medicine'; if (p.asleep) return light && !p.nap ? 'dark' : null;
    if (p.poops.length) return 'mess'; if (p.brat) return 'brat';
    const w = [['toilet', 100 - p.bladder - 5], ['food', p.food], ['sleep', p.energy + 6], ['wash', p.clean + 4], ['play', p.fun], ['love', p.love + 2]].sort((a, b) => a[1] - b[1])[0];
    return w[1] < 30 ? w[0] : null;
  }

  // ---- weight: 1 is just right. Sweets put it on, games and time take it off, an empty bowl does too. ----
  const heft = p => p.weight / idealWeight(p), HEAVY = 1.35, LIGHT = .8;
  const fat = p => p.stage === 'baby' ? 0 : clamp((heft(p) - 1.12) / .6, 0, 1) - clamp((.86 - heft(p)) / .16, 0, 1) * .55;
  function body(S, z) { const p = S.pet, i = idealWeight(p); if (p.stage === 'baby') return; if (p.weight > i) p.weight -= (p.weight - i) * .006 / 60; else if (p.food > 35) p.weight += (i - p.weight) * .012 / 60; if (p.food <= 0 && !z) p.weight -= i * .012 / 60; p.weight = clamp(p.weight, i * .7, i * 1.9); }

  // A few minutes of star jumps. Three a day count.
  function workout(S, q) { const p = S.pet, d = dayKey(S.last), W = p.gym?.d === d ? p.gym : p.gym = { d, n: 0 }; W.n++; if (W.n > 3) return 0; const i = idealWeight(p); p.weight = Math.max(i * .8, p.weight - i * .025 * q - Math.max(0, p.weight - i) * .07 * q); p.energy = clamp(p.energy - 9); play(S, 9, 'fit', 1.5 * q); return W.n; }

  // ---- what it learns to do alone. You do it together a few times; when it is old enough, it is learned for life. ----
  const BIG = ['teen', 'adult', 'elder'], OLD = ['adult', 'elder'];
  const SKILLS = {
    toilet: { need: 8, icon: 'toilet', from: 'child', name: 'Go to the toilet', how: 'Take it to the toilet', text: n => `${n} goes to the toilet alone from now on.`, note: 'I went all by myself. Nobody had to ask.' },
    light: { need: 4, icon: 'lamp', from: 'child', name: 'Turn off the light at bedtime', how: 'Nights in the dark', text: n => `${n} turns the light off at bedtime from now on.`, note: 'I turned my own light off. It was only dark.' },
    wash: { need: 6, icon: 'sponge', from: 'child', name: 'Have a wash', how: 'Baths together', text: n => `${n} has a wash when it gets too grubby. Behind the ears is still your job.`, note: 'I washed myself. Most of myself.' },
    tidy: { need: 3, icon: 'brush', from: 'teen', name: 'Clean up a mess', how: 'Messes cleaned up', text: n => `${n} cleans up after itself now. Mention it to nobody.`, note: 'I cleaned it up. What? There was nothing there.' },
    play: { need: 12, icon: 'games', from: 'teen', name: 'Find something to do', how: 'Games together', text: n => `${n} can keep itself busy for a while when it is bored.`, note: 'I was bored, so I invented a game. I won.' },
    snack: { need: 1, icon: 'food', from: 'teen', name: 'Get something from the fridge', how: 'Good manners, and an empty tummy', text: n => `${n} can get something from the fridge when it is starving. Keep it stocked.`, note: 'I can reach the fridge now. This changes everything.', ok: p => p.disc >= 50 },
    medic: { need: 4, icon: 'medicine', from: 'teen', name: 'Look after small aches', how: 'Times you made it better', text: n => `${n} can deal with small aches alone. The big ones still need you.`, note: 'I put my own plaster on. It is a bit crooked.' },
    garden: { need: 5, icon: 'water', from: 'adult', name: 'Water the garden', how: 'Harvests together', text: n => `${n} waters anything dry once a day.`, note: 'I watered the plants. I told them it was from you.' },
    cook: { need: 5, icon: 'kitchen', from: 'adult', name: 'Cook for you', how: 'Dishes cooked together', text: n => `${n} leaves a home-made dish in the fridge now and then.`, note: 'I cooked. On purpose. It is in the fridge.' },
  };
  const AGE = ['baby', 'child', 'teen', 'adult', 'elder'], oldEnough = (p, k) => AGE.indexOf(p.stage) >= AGE.indexOf(SKILLS[k].from) && (!SKILLS[k].ok || SKILLS[k].ok(p));
  const can = (p, k) => !!p.skills?.[k];
  function learn(S) { const p = S.pet, D = p.drill || {}; for (const k in SKILLS) if (!can(p, k) && (D[k] || 0) >= SKILLS[k].need && oldEnough(p, k)) { (p.skills ||= {})[k] = S.last; (p.news ||= []).push(k); note(S, 'lesson', SKILLS[k].note); if (Object.keys(p.skills).length >= 6) { award(S, 'grownup'); remember(S, 'grownup', 'trophy', 'you taught me to stand on my own feet'); } } }
  function drill(S, k, n = 1) { const p = S.pet; if (!p || can(p, k)) return; const D = p.drill ||= {}; D[k] = (D[k] || 0) + n; learn(S); }
  const nightOut = (S, now) => { const p = S.pet, k = dayKey(now - 6 * HOUR); if (p.litDay !== k) { p.litDay = k; drill(S, 'light'); } };
  function larder(S) { const l = Object.keys(S.inv).filter(k => DATA.FOODS[k] && !DATA.FOODS[k].junk && !DATA.FOODS[k].dish && S.inv[k] > 0 && foodLove(S.pet, k) > -.7 && k !== allergy(S.pet)); return l.sort((a, b) => DATA.FOODS[a].price - DATA.FOODS[b].price)[0]; }
  // What it does without you, each at most once a day, and only when it really has to. It keeps itself going; it does not replace you.
  function alone(S, on) {
    const p = S.pet, d = dayKey(S.last), did = p.solo?.d === d ? p.solo : p.solo = { d }, once = k => can(p, k) && !did[k] && (did[k] = 1), tell = (k, a) => on && on('self', a ? k + ':' + a : k), h = new Date(S.last).getHours();
    if (p.bladder >= 62 && can(p, 'toilet')) { p.bladder = 0; tell('toilet'); }
    if (p.clean < 30 && once('wash')) { p.clean = 74; tell('wash'); }
    if (p.poops.length && can(p, 'tidy')) { p.poops.length = 0; tell('tidy'); }
    if (p.fun < 18 && once('play')) { p.fun += 32; p.energy = clamp(p.energy - 4); tell('play'); }
    if (p.food < 14) { if (!can(p, 'snack')) drill(S, 'snack'); const k = !did.snack && can(p, 'snack') && larder(S); if (k) { did.snack = 1; if (!--S.inv[k]) delete S.inv[k]; p.food = clamp(p.food + DATA.FOODS[k].f + 8); note(S, 'food', `Nobody was about, so I made lunch. It was ${DATA.FOODS[k].name.toLowerCase()}.`); tell('snack', k); } }
    if (mild(p) && p.sickFor > 180 && once('medic')) { const i = p.ill; p.sick = 1; treat(S, DATA.ILLS[i].cure, true); tell('medic', i); }
    if (h >= 9 && can(p, 'garden') && !did.garden && S.garden.some(b => b && b.grow < 1 && b.wet < S.last)) { did.garden = 1; S.garden.forEach((b, i) => { if (b && b.grow < 1 && b.wet < S.last) water(S, i); }); tell('garden'); }
    if (h === 12 && can(p, 'cook') && !did.cook) { did.cook = 1; if (hash01(p.g.id + d + 'chef') < .4) { const l = Object.keys(DATA.FOODS).filter(k => DATA.FOODS[k].dish && k !== 'mush' && k !== 'stardust'), k = l[Math.floor(hash01(d + p.g.id) * l.length)]; S.inv[k] = (S.inv[k] || 0) + 1; tell('cook', k); } }
  }

  // ---- being poorly. There is always a reason, mostly something to do about it, and the right thing is not always medicine. ----
  const sweets = p => p.brain.ate.filter(k => DATA.FOODS[k]?.junk).length, mild = p => !!p.sick && !!DATA.ILLS[p.ill]?.mild;
  // Six in ten have one food that does not agree with them, for life. You find out by feeding.
  function allergy(p) { if (hash01(p.g.id + 'al') > .6) return null; const l = ['fish', 'tomato', 'corn', 'milk', 'pumpkin', 'carrot', 'lemon', 'melon', 'sushi'].filter(k => DATA.FOODS[k] && foodLove(p, k) < .5); return l[Math.floor(hash01('al' + p.g.id) * l.length)] || null; }
  const hayish = p => hash01(p.g.id + 'hay') < .35;
  const RISK = {
    wind: p => .14, teething: p => .1, cold: (p, x) => .0024 * (x.wet ? 2 : 1) * (x.season === 'winter' ? 1.5 : 1), flu: (p, x) => x.season === 'winter' ? .0016 : .0003, germs: p => (p.clean < 20 ? .035 : 0) + p.poops.length * .012,
    tummy: (p, x) => x.sweet >= 4 ? .02 : 0, tooth: (p, x) => x.sweet >= 3 ? .005 : 0, puffed: p => heft(p) > HEAVY ? .008 : 0, blue: (p, x) => x.mood < 20 ? .02 : 0, rash: () => 0, nits: p => p.clean < 40 ? .006 : .0006,
    pox: () => .004, knee: p => p.stage === 'child' ? .004 : .0012, ears: (p, x) => x.wet ? .004 : .0012, growing: p => .0018, zits: (p, x) => .003 + x.sweet * .0015, heart: p => p.stage === 'teen' ? .002 : .0005, allnight: p => p.energy < 14 ? .012 : 0,
    head: () => .0022, hay: (p, x) => hayish(p) && (x.season === 'spring' || x.season === 'summer') ? .004 : 0, back: p => p.stage === 'elder' ? .0016 : .0018, creaks: () => .004, chest: (p, x) => x.wet ? .003 : .0014, foggy: () => .002,
  };
  // Every illness it could catch right now, with its chance per hour. Having just been ill keeps the next one away for a while.
  function risks(S) {
    const p = S.pet, w = weather(S.last), x = { season: w.season, wet: w.sky === 'rain' || w.sky === 'snow', sweet: sweets(p), mood: mood(p) }, H = p.hist || {}, fresh = S.last - (p.wellAt || 0) < 22 * HOUR, l = []; let risk = 0;
    for (const k in RISK) { const I = DATA.ILLS[k]; if (!I.ages.includes(p.stage) || (I.once && H[k])) continue; const r = RISK[k](p, x) * (I.back && H[k] ? I.back : 1) * (fresh ? .15 : 1); if (r > 0) { l.push([k, r]); risk += r; } }
    return { l, risk };
  }
  function fallIll(S, k, on) { const p = S.pet, I = DATA.ILLS[k]; p.told = ''; p.ill = k; p.sick = I.n || 1 + (!I.mild && rnd(S) < .4 ? 1 : 0); p.sickFor = 0; p.half = p.hug = p.comb = p.restFor = 0; p.tried = []; note(S, 'sick', `${I.name}. ${I.look}`); on && on('sick'); }
  function cured(S, self) {
    const p = S.pet, k = p.ill, H = p.hist ||= {}, B = S.med ||= {}; p.sick = 0; p.wellAt = S.last; H[k] = (H[k] || 0) + 1; p.health = clamp(p.health + 15);
    if (!self) { B[k] = (B[k] || 0) + 1; p.bond = clamp(p.bond + 2); drill(S, 'medic'); note(S, 'happy', `All better. ${DATA.CURES[DATA.ILLS[k].cure][0]} did it. Well, you did it.`); remember(S, 'ill', 'medicine', 'I was poorly and you looked after me'); if (k === 'pox') remember(S, 'pox', 'medicine', 'I had forty spots and you counted every one'); if (Object.keys(B).length >= 10) award(S, 'doctor'); } return 'cured';
  }
  // how: one of DATA.CURES. The right one works. Medicine does a little for everything. Anything else does no harm.
  function treat(S, how, self) {
    const p = S.pet; if (!p.sick) return 'nope'; const right = DATA.ILLS[p.ill].cure === how; if (!right) { if (!(p.tried ||= []).includes(how)) p.tried.push(how); if (how !== 'medicine') return 'wrong'; p.half = (p.half || 0) + 1; if (p.half % 2) return 'weak'; }
    p.sickFor = Math.min(p.sickFor, 30); if (how === 'medicine') p.love = clamp(p.love - 2); p.sick--; return p.sick > 0 ? 'more' : cured(S, self);
  }
  // Doing the right thing anywhere in the house counts, not only in the medicine cabinet.
  function soothe(S, how, n, need) { const p = S.pet; if (!p?.sick || DATA.ILLS[p.ill]?.cure !== how) return; const k = { cuddle: 'hug', comb: 'comb', rest: 'restFor' }[how] || 'hug'; if ((p[k] = (p[k] || 0) + n) < need) return; p[k] = 0; p.eased = treat(S, how); }

  // ---- how well it slept: tucked in, a story, darkness, a full and happy tummy ----
  function sleepScore(p) { const b = p.bedAt || {}; return clamp(Math.round(52 + (p.cosy & 1 ? 16 : 0) + (p.cosy & 2 ? 16 : 0) + ((p.lit || 0) < 30 ? 16 : -Math.min(30, p.lit / 8)) - (b.food < 25 ? 20 : 0) - (b.mood < 35 ? 14 : 0) - (p.sick ? 14 : 0) + (p.calmed ? 8 : 0))); }
  function morning(S) { const p = S.pet, q = sleepScore(p); p.slept = { q, d: dayKey(S.last) }; if (q >= 80) { p.energy = 100; p.fun = clamp(p.fun + 10); p.health = clamp(p.health + 4); } else if (q < 45) { p.energy = clamp(p.energy - 14); p.fun = clamp(p.fun - 8); } p.cosy = 0; p.lit = 0; p.calmed = 0; p.bedAt = null; return q; }

  // ---- being left alone too long. It does not forget at once, and it does forgive. ----
  function wary(S, n) { const p = S.pet; if (!p.wary) { p.wary = n; p.missMark = p.miss; } }

  // ---- one minute of life ----
  // ---- the housemate ----
  const MATE_AGE = [['adult', 9], ['teen', 4], ['child', 1], ['baby', 0]], MATE_FORM = { baby: ['blip'], child: ['bibi', 'grub'], teen: ['pippin', 'zoomy', 'lulu', 'scruff'], adult: ['hootle', 'tinkit', 'drakko', 'bunbolt', 'petalyn', 'mewsy', 'embrit', 'mossback'] };
  function mateMinute(S) {
    const m = S.mate; if (!m) return; m.age += MIN; const z = S.pet?.asleep || S.sitter ? .25 : 1; m.food = Math.max(5, m.food - .06 * z); m.joy = Math.max(5, m.joy - .045 * z);
    const st = MATE_AGE.find(q => m.age >= q[1] * DAY)[0]; if (st !== m.stage) { m.stage = st; const l = MATE_FORM[st]; m.species = l[Math.floor(hash01(m.g.id + st) * l.length)]; note(S, 'grow', `${m.name} turned into a ${DATA.SPECIES[m.species].name}. I helped.`); }
  }
  // Friendship moves slowly: at most 8 up in a day.
  function friendly(S, d) {
    const m = S.mate; if (!m) return 0; const k = dayKey(S.last); if (!m.day || m.day.k !== k) m.day = { k, n: 0 }; if (d > 0) { d = Math.min(d, 8 - m.day.n); m.day.n += d; } const was = m.rel; m.rel = clamp(m.rel + d);
    if (was < 80 && m.rel >= 80) { award(S, 'mates'); remember(S, 'mate80', 'love', `${m.name} and I became best friends`); note(S, 'love', `${m.name} is my best friend. Do not tell the ball.`); } return m.rel - was;
  }
  // You and the housemate. m.you: how much it likes you, 0 to 100. It asks for one thing a day.
  function mateDay(S) {
    const m = S.mate, k = dayKey(S.last); if (m.today?.k === k && (m.today.want === '' || DATA.WANTS[m.today.want])) return m.today; const l = Object.keys(DATA.WANTS).filter(w => w !== 'trick' || m.stage !== 'baby');
    return m.today = { k, want: l[Math.floor(hash01(m.g.id + k) * l.length)], n: 0, taught: 0, help: 0 };
  }
  // You did something with it. What counts as a lot is kept small, so it takes days, not minutes.
  function mateJoy(S, kind, n = 1) {
    const m = S.mate; if (!m) return null; const t = mateDay(S), got = { want: false, gift: 0 }; m.joy = clamp(m.joy + 5 + n * 3); let up = t.n < 6 ? Math.min(n, 6 - t.n) : 0; t.n += up; if (t.want === kind) { t.want = ''; got.want = true; up += 4; S.coins += 12; }
    m.you = clamp((m.you || 0) + up); const lv = [20, 45, 70, 95].filter(q => m.you >= q).length; if (lv > (m.gifts || 0)) { m.gifts = (m.gifts || 0) + 1; got.gift = [30, 60, 90, 150][m.gifts - 1]; S.coins += got.gift; if (m.gifts === 4) award(S, 'bestmate'); } return got;
  }
  const youWord = v => (v || 0) < 20 ? 'Still a bit shy of you' : v < 45 ? 'Likes you' : v < 70 ? 'Follows you about' : v < 95 ? 'Adores you' : 'Best friends with you';
  // Three lessons make a trick, two lessons a day.
  function mateTeach(S, id) { const m = S.mate, T = m.tricks ||= {}, t = mateDay(S); if (!DATA.MATE_TRICKS[id] || m.stage === 'baby') return 'no'; if (T[id] >= 3) return 'knows'; if (t.taught >= 2) return 'tired'; t.taught++; T[id] = (T[id] || 0) + 1; return T[id] >= 3 ? 'learned' : 'try'; }
  const mateKnows = S => Object.keys(S.mate?.tricks || {}).filter(k => S.mate.tricks[k] >= 3 && DATA.MATE_TRICKS[k]);
  // Once a day it makes itself useful, as well as its age allows.
  function mateHelp(S) {
    const m = S.mate; if (!m || m.stage === 'baby') return null; const t = mateDay(S); if (t.help) return null; t.help = 1; const p = S.pet, big = m.stage === 'teen' || m.stage === 'adult', dry = S.garden.map((b, i) => b && b.grow < 1 && b.wet < S.last ? i : -1).filter(i => i >= 0);
    if (m.stage === 'adult' && p?.poops.length) { const n = p.poops.length; while (p.poops.length) cleanMess(S, 0); return { icon: 'sponge', text: `${m.name} cleaned up${n > 1 ? ' all of it' : ''}. What a hero.` }; }
    if (big && dry.length) { for (const i of dry) water(S, i); return { icon: 'water', text: `${m.name} watered the garden for you.` }; }
    const c = { child: 4, teen: 8, adult: 12 }[m.stage] + Math.floor(hash01(m.g.id + t.k + 'c') * 5); S.coins += c; return { icon: 'coin', text: `${m.name} found ${c} coins ${['under the sofa', 'in a shoe', 'behind the fridge', 'in the plant pot'][Math.floor(hash01(t.k) * 4)]}.` };
  }
  function mateNext(m) { const i = MATE_AGE.findIndex(q => q[0] === m.stage); return i > 0 ? { stage: MATE_AGE[i - 1][0], ms: MATE_AGE[i - 1][1] * DAY - m.age } : null; }
  // It borrows from the same wardrobe.
  function mateWear(S) { const m = S.mate; if (!m?.wear) return null; const l = ['neck', 'face', 'hat', 'hold'].map(k => m.wear[k]).filter(id => id && DATA.HATS[id] && mateFits(m, id)).map(id => S.dye?.[id] ? id + ':' + S.dye[id] : id); return l.length ? l : null; }
  const mateFits = (m, id) => !DATA.HATS[id][3] || DATA.HATS[id][3].includes(m.stage);
  // At night it goes to bed when your pet does. By day it keeps its own hours and only sometimes naps along.
  function mateNaps(S) { const m = S.mate, p = S.pet; if (!m || !p) return false; if (isNight(p, S.last)) return p.asleep || m.stage === 'baby'; return p.asleep && (!S.light || hash01(m.g.id + Math.floor(S.last / (2 * HOUR))) < .3); }
  const mateWord = r => r < 20 ? 'Eyeing each other up' : r < 40 ? 'Getting along' : r < 60 ? 'Friends' : r < 80 ? 'Good friends' : 'Best friends';
  function shareOdds(S) { const p = S.pet; return clamp(.62 - (p.g.greedy - 50) / 170 + S.mate.rel / 260 + p.disc / 400 + (p.brain.share || 0), .05, .97); }
  function share(S, r) { const m = S.mate, ok = r < shareOdds(S); if (ok) { m.food = clamp(m.food + 35); m.joy = clamp(m.joy + 8); friendly(S, 2); } else { m.joy = clamp(m.joy - 6); friendly(S, -1.5); } return ok; }
  function taughtShare(S, shared, good) { S.pet.brain.share = clamp((S.pet.brain.share || 0) + (shared === good ? .07 : -.07), -.3, .4); }
  const canHouse = S => !S.mate && !!S.pet && !S.pet.dead && S.pet.stage !== 'baby' && S.pet.age >= DAY;
  // The same three wait at the door until you decide.
  function doorstep(S) { return S.door ||= [0, 1, 2].map(() => randomGenome(S)); }
  function moveIn(S, i, name) {
    if (!canHouse(S)) return null; const g = doorstep(S)[i]; if (!g) return null; S.mate = { name, g, species: 'blip', stage: 'baby', age: 0, food: 60, joy: 70, rel: 15, since: S.last }; S.door = null; note(S, 'love', `${name} lives here now. I showed it my second best corner.`); remember(S, 'mate' + g.id, 'love', `${name} moved in`); return S.mate;
  }
  function feedMate(S, id) { const m = S.mate; if (!m || !S.inv[id] || m.food > 94) return false; if (!--S.inv[id]) delete S.inv[id]; m.food = clamp(m.food + DATA.FOODS[id].f); m.joy = clamp(m.joy + 6); return true; }

  function minute(S, on) {
    S.last += MIN; const now = S.last;
    growGarden(S, now);
    const p = S.pet; mateMinute(S); if (!p || p.dead) return;
    if (S.sitter) { for (const n of NEEDS) p[n] += (70 - p[n]) * .004; p.asleep = false; p.health = clamp(p.health + .06); if (p.sick && S.sitter === 'crumb' && p.health > 50) p.sick = 0; return; }
    const R = RATE[p.stage], h = 1 / 60, away = !!S.trip, z = p.asleep, g = p.g;
    p.age += MIN; p.stageAge += MIN;

    // needs
    const lazy = 1 + (g.energy - 50) / 250;
    p.food = clamp(p.food - R.food * h * (z ? .25 : 1) * (1 + (g.greedy - 50) / 250));
    p.clean = clamp(p.clean - (R.clean * (z ? .3 : 1) * (1.2 - g.tidy / 250) + p.poops.length * 4) * h);
    p.fun = clamp(p.fun - (z || away ? 0 : R.fun * h * lazy));
    const pal = S.mate && S.mate.rel > 30 ? .8 : 1; p.love = clamp(p.love - pal * R.love * h * (z ? .1 : away ? .4 : 1) * (1 + (g.cuddly - 50) / 200));
    if (!away) p.bladder = clamp(p.bladder + R.bladder * h * (z ? .3 : 1));
    if (p.bladder >= 100 && !z) {
      p.bladder = 0; if (p.poops.length < 5) p.poops.push(Math.round(rnd(S) * 100)); p.clean = clamp(p.clean - 6);
      p.disc = clamp(p.disc - 1); on && on('poop');
    }

    // sleep
    const night = isNight(p, now);
    if (z) {
      if (night) { if (p.nap && can(p, 'light')) S.light = false; p.nap = false; }
      p.energy = clamp(p.energy + (p.stage === 'baby' ? 160 : 13.5) * (S.light && !p.nap ? .65 : 1) * h);
      p.litFor = S.light && !p.nap ? (p.litFor || 0) + 1 : 0;          // daytime naps are fine with the light on
      if (p.litFor) p.lit = (p.lit || 0) + 1; if (night && !p.bedAt) p.bedAt = { food: p.food, mood: mood(p) };
      if (p.litFor === 1) on && on('lights');
      if (p.litFor > 120 && !p.lightMiss && p.stage !== 'baby') { p.lightMiss = true; miss(S, on, 'nobody turned the light off', .5); }
      if (night) p.early = 0; if (!night && !p.early && (p.energy >= 92 || (p.stage !== 'baby' && p.energy > 55 && !p.nap))) { const q = p.bedAt ? morning(S) : null; p.asleep = false; p.lightMiss = false; p.litFor = 0; S.light = true; on && on('wake', q); }
    } else if (!away) {
      p.energy = clamp(p.energy - R.energy * h * lazy * (heft(p) > HEAVY ? 1.15 : 1));
      if ((night && now > p.awakeUntil) || p.energy < 10) fallAsleep(S, on, now);
    } else p.energy = clamp(p.energy - R.energy * h * .5);

    settle(S); body(S, z);
    if (!z && !away) alone(S, on);

    // health
    const eff = z ? .5 : 1;
    if (!p.sick && (p.stage !== 'baby' || (p.gen > 1 && p.stageAge > 10 * MIN))) { const ill = risks(S); if (rnd(S) < ill.risk * h * eff) { let r = hash01(p.g.id + 'ill' + S.last) * ill.risk; fallIll(S, (ill.l.find(q => (r -= q[1]) < 0) || ill.l[0])[0], on); } }
    const soft = mild(p); if (p.sick) { if (!z) p.sickFor++; if (p.sickFor === 240 && !soft) miss(S, on, 'I was poorly and nobody came'); if (soft && p.sickFor > 1500) { cured(S, true); on && on('well'); } if (z) soothe(S, 'rest', 1, 90); }
    let dh = p.sick ? soft ? -.6 : -3.2 : 0; if (p.food <= 0) dh -= 3.6; if (p.clean < 8) dh -= 1.5; dh = dh ? Math.max(dh, -3.9) : 4;   // never fatal in under a day
    p.health = clamp(p.health + dh * h * eff, S.mode === 'gentle' ? 8 : 0);
    if (p.health < 30 && !p.weak) { p.weak = 1; wary(S, 3); on && on('weak'); } if (p.health > 60) p.weak = 0;
    if (S.mode === 'gentle' && p.health <= 10 && p.stage !== 'baby') { S.sitter = 'crumb'; S.trip = null; p.asleep = false; p.poops = []; p.refuge = now; p.suds = 0; for (const n of NEEDS) p[n] = Math.max(p[n], 60); note(S, 'sad', 'Mrs Crumb found me and took me in. She has soup. She did not ask questions.'); remember(S, 'refuge', 'love', 'Mrs Crumb took me in, and then you came to fetch me'); on && on('refuge'); return; }

    // calls that went unanswered become care mistakes
    if (!z && !away) for (const n of NEEDS) {
      if (p[n] > 14) { p.crit[n] = 0; continue; }
      const c = p.crit[n] = (p.crit[n] || 0) + 1;
      if (c === 1) on && on('need', n);
      if (n === 'energy') continue;                                     // it will put itself to bed
      if (c === (p.stage === 'baby' ? 25 : 130) || (c > 130 && (c - 130) % 330 === 0)) miss(S, on, { food: 'my tummy was empty', clean: 'I was all grubby', fun: 'I was so bored', love: 'I felt lonely' }[n]);
    }

    // naughty moods: calling when nothing is wrong. Scolding builds discipline.
    if (p.brat) { if (now > p.brat) { p.brat = 0; p.disc = clamp(p.disc - 2); p.wild += 1; } }
    else if (!z && !away && p.stage !== 'baby' && p.stage !== 'elder' && mood(p) > 45 && rnd(S) < (100 - p.disc) / 100 * .2 * h) { p.brat = now + 25 * MIN; on && on('brat'); }

    // growing up
    const total = STAGE_HOURS[p.stage];
    if (total && p.stageAge >= total * HOUR) evolve(S, on);
    if (p.stage === 'elder') { if (!p.ready && p.age > lifespan(p)) { p.ready = S.last; on && on('ready'); } if (p.ready && S.last - p.ready > 3 * DAY) return die(S, on, 'age'); }   // it waits for you to say goodbye
    if (p.health <= 0) return die(S, on, 'neglect');
  }
  function fallAsleep(S, on, now) {
    const p = S.pet; p.asleep = true; p.nap = !isNight(p, now); p.lightMiss = false; p.litFor = 0; p.brat = 0; if (!p.nap) { if (can(p, 'light')) S.light = false; else if (!S.light) nightOut(S, now); } on && on('sleep');
  }
  function miss(S, on, why, n = 1) { const p = S.pet; p.miss += n; p.stageMiss += n; p.bond = clamp(p.bond - 2); note(S, 'sad', why[0].toUpperCase() + why.slice(1) + '.'); on && on('miss', why); }
  const idealWeight = p => ({ baby: 10, child: 20, teen: 32, adult: 42, elder: 40 })[p.stage] || 20;
  const care = p => clamp(100 - p.stageMiss * 11 - Math.max(0, p.miss - p.stageMiss) * 3);
  const lifespan = p => (19 + care(p) / 100 * 9 + p.bond / 100 * 4) * DAY;
  const nightOwl = p => p.nightTime > 60 && p.nightTime / (p.nightTime + p.dayTime) > .55;

  function nextForm(S) {
    const p = S.pet, c = care(p), A = { smart: p.smart, fit: p.fit, charm: p.charm, wild: p.wild };
    const top = Object.keys(A).sort((a, b) => A[b] - A[a])[0];
    if (p.stage === 'baby') return c >= 70 ? 'bibi' : 'grub';
    if (p.stage === 'child') return p.stageMiss >= 5 ? 'scruff' : { smart: 'pippin', fit: 'zoomy', charm: 'lulu', wild: 'scruff' }[top];
    if (p.stage === 'teen') {
      if (c >= 85 && Math.min(p.smart, p.fit, p.charm) >= 40 && p.disc >= 65) return 'celesti';
      if (nightOwl(p)) return 'noctip';
      if ((p.harvests || 0) >= 10) return 'mossback';
      if (c < 35) return 'gloop';
      const good = c >= 70;
      return { smart: good ? 'hootle' : 'tinkit', fit: good ? 'drakko' : 'bunbolt', charm: good ? 'petalyn' : 'mewsy', wild: good || c > 50 ? 'embrit' : 'gloop' }[top];
    }
    return p.species;
  }
  // What your care is turning it into: which of its four sides is ahead, and how each compares.
  function temper(p) { const A = { smart: p.smart, fit: p.fit, charm: p.charm, wild: p.wild }, l = Object.keys(A).sort((a, b) => A[b] - A[a]), m = Math.max(8, A[l[0]]); return { top: l[0], close: A[l[0]] - A[l[1]] < m * .12, of: Object.fromEntries(l.map(k => [k, A[k] / m])), care: care(p) }; }
  // In centimetres. It grows a little every day until it is grown up, and elders shrink a bit.
  const CM = [11, 19, 28, 34, 33];
  function tall(p, stage) { const i = AGE.indexOf(stage || p.stage), g = (p.g.size || 0) * 1.5, n = i < 3 && !stage ? (CM[i + 1] - CM[i]) * .8 * Math.min(1, p.stageAge / (STAGE_HOURS[p.stage] * HOUR)) : 0; return Math.round((CM[i] + g + n) * 10) / 10; }
  function evolve(S, on) {
    const p = S.pet, form = nextForm(S), stage = DATA.STAGES[DATA.STAGES.indexOf(p.stage) + 1];
    const q = temper(p); (p.line ||= [{ k: 'blip', st: 'baby', at: p.born }]).push({ k: form, st: stage, at: S.last, c: Math.round(care(p)), top: q.top, m: p.stageMiss });
    p.stage = stage; agewear(S, true); if (p.sick && !DATA.ILLS[p.ill].ages.includes(stage)) p.sick = 0; p.stageAge = 0; p.stageMiss = 0; p.species = form; p.weight = Math.max(p.weight, idealWeight(p) - 4); p.crit = {};
    S.dex[form] = S.dex[form] || S.last; learn(S);
    note(S, 'grow', stage === 'elder' ? 'My knees creak now. Worth it.' : `I changed! I am a ${DATA.SPECIES[form].name} now.`); remember(S, 'grow' + stage, 'star', stage === 'elder' ? 'my knees started creaking' : `I turned into a ${DATA.SPECIES[form].name}`);
    if (stage === 'adult') award(S, 'adult'); if (stage === 'elder') award(S, 'elder');
    const n = Object.keys(S.dex).length; if (n >= 6) award(S, 'dex6'); if (n >= 12) award(S, 'dex12'); if (n >= 18) award(S, 'dex18');
    on && on('evolve', form);
  }
  function die(S, on, why) { const p = S.pet; p.dead = S.last; p.cause = why; p.asleep = false; S.trip = null; on && on('die', why); }

  // ---- pacing: closeness and character build over days, not in one sitting ----
  const DAILY = { bond: 10, disc: 22, smart: 12, fit: 12, charm: 12, wild: 14 };
  // Getting to know each other is quick, getting really close takes time.
  const room = (p, k) => k !== 'bond' || p.today[k] < 60 ? DAILY[k] : p.today[k] < 80 ? 6 : 3;
  // The secret handshake: four touches on the head (h), tummy (t) or toes (f), made up together. It counts once a day.
  const canShake = S => !!S.pet && !['baby'].includes(S.pet.stage) && S.pet.bond >= 60;
  function newShake(S, q) { const p = S.pet; if (!/^[htf]{4}$/.test(q) || new Set(q).size < 2) return false; p.shake = { q, n: p.shake?.n || 0, d: p.shake?.d || '' }; remember(S, 'shake', 'love', 'we made up a handshake that nobody else knows'); note(S, 'love', 'We have a secret handshake now. I am not allowed to write it down.'); return true; }
  function doShake(S) { const p = S.pet, k = p.shake, d = dayKey(S.last); if (!k) return null; k.n++; const first = k.d !== d; k.d = d; p.love = clamp(p.love + (first ? 10 : 1)); if (first) { p.fun = clamp(p.fun + 10); p.bond = clamp(p.bond + 1.5); } return { first, n: k.n }; }
  function settle(S) {
    const p = S.pet; if (!p) return; const day = new Date(S.last).getDate();
    if (!p.today || p.today.day !== day) { if (p.wary && p.today) { if (p.miss - (p.missMark || 0) < 1 && --p.wary <= 0) { p.wary = 0; p.madeUp = 1; p.bond = clamp(p.bond + 4); note(S, 'love', 'I was cross with you for a bit. I am not any more.'); remember(S, 'madeup', 'love', 'you let me down once, and then you made it right'); } p.missMark = p.miss; } p.today = { day }; for (const k in DAILY) p.today[k] = p[k]; }
    for (const k in DAILY) { p[k] = Math.min(p[k], p.today[k] + room(p, k)); if (p[k] < p.today[k]) p.today[k] = p[k]; }
  }
  const grown = (S, k) => S.pet.today && S.pet[k] >= S.pet.today[k] + room(S.pet, k) - .01;   // had enough of this for one day
  // Stars for a score, and what is still to come. New ones pay once.
  const starsFor = (id, sc) => (DATA.STARS[id] || []).filter(n => sc >= n).length, allStars = S => Object.keys(DATA.STARS).reduce((n, k) => n + starsFor(k, S.best[k] || 0), 0);
  function star(S, id, before, sc) { const n = Math.max(0, starsFor(id, sc) - starsFor(id, before)); S.coins += n * 15; if (allStars(S) >= 15) award(S, 'allstars'); return n; }
  const PAID_GAMES = 6;
  function earn(S, coins) { const n = S.daily.games = (S.daily.games || 0) + 1; const c = n > PAID_GAMES ? Math.ceil(coins / 4) : coins; S.coins += c; if (S.pet) S.pet.energy = clamp(S.pet.energy - 4); return { c, full: n <= PAID_GAMES }; }

  // ---- moving time forward ----
  function advance(S, now, on) {
    if (now < S.last) { if (S.last - now > 10 * MIN) S.last = now; return 0; }   // the phone's clock went backwards
    if (now - S.last > 60 * DAY) S.last = now - 60 * DAY;
    let n = 0; while (now - S.last >= MIN) { minute(S, on); n++; }
    return n;
  }
  function growGarden(S, now) {
    const wet = weather(now).sky === 'rain';
    for (const b of S.garden) if (b) { if (wet) b.wet = Math.max(b.wet, now + HOUR); b.grow = Math.min(1, b.grow + (now < b.wet ? 1 : .3) / (DATA.CROPS[b.crop].hours * 60)); }
  }

  // Runs a copy of the save ahead with nobody playing. Returns notifications to schedule and,
  // for the home-screen widget, how the pet will look every half hour.
  function forecast(S, hours = 36) {
    const C = JSON.parse(JSON.stringify(S)), out = [], line = [], p = C.pet; if (!p || p.dead) return { out, line };
    const nm = p.name, seen = {}; let lastAt = 0; quiet = true;
    const say = (key, text, force) => {
      if (seen[key] && C.last - seen[key] < 5 * HOUR) return; const night = new Date(C.last).getHours();
      if (!force && (night >= 23 || night < 7)) return; if (!force && C.last - lastAt < 40 * MIN) return;
      seen[key] = lastAt = C.last; out.push({ at: C.last, key, text });
    };
    const T = {
      food: `${nm} is staring at the empty bowl.`, energy: `${nm} can barely keep both eyes open.`, clean: `${nm} smells a bit. A bath might help.`,
      fun: `${nm} is so bored it is counting floorboards.`, love: `${nm} is sitting by the door, waiting for you.`,
    };
    const trip = C.trip, end = C.last + hours * HOUR; let tripDone = false; const ripe = C.garden.map(b => !b || b.grow >= 1);
    while (C.last < end && !p.dead && out.length < 14) {
      minute(C, (e, a) => {
        if (e === 'need') say('need-' + a, T[a]); else if (e === 'sick') say('sick', `${nm} is poorly. ${DATA.ILLS[p.ill].look}`); else if (e === 'weak') say('weak', `${nm} is very weak. Please come soon.`, true); else if (e === 'refuge') say('refuge', `Mrs Crumb has taken ${nm} in. Come and fetch it when you can.`, true);
        else if (e === 'poop') say('poop', `${nm} had a little accident. Best not to step there.`);
        else if (e === 'evolve') say('evolve', `Something is happening to ${nm}! Come and look.`, true);
        else if (e === 'ready') say('ready', `${nm} would love to spend a day with you. No hurry.`, true);
        else if (e === 'lights') say('lights', `${nm} fell asleep with the light on.`, true);
        else if (e === 'wake' && !p.nap) say('wake', `${nm} is awake and looking for you.`);
      });
      if (trip && !trip.res && !seen.card && C.last < trip.until && C.last >= (trip.from + trip.until) / 2) say('card', `A postcard from ${nm}! It needs your advice.`);
      if (trip && !tripDone && C.last >= trip.until) { tripDone = true; say('trip', `${nm} is home from ${DATA.TRIPS[trip.place][0]} with something in its paws.`, true); C.trip = null; }
      C.garden.forEach((b, i) => { if (b && b.grow >= 1 && !ripe[i]) { ripe[i] = true; say('garden', `The ${DATA.CROPS[b.crop].name.toLowerCase()} patch is ready to pick.`); } });
      if ((C.last / MIN | 0) % 30 === 0) line.push({ at: C.last, m: moodName(p), w: want(p, C.light) || '', f: Math.round(p.food), j: Math.round(p.fun), l: Math.round(p.love), e: Math.round(p.energy) });
    }
    quiet = false; return { out, line };
  }

  // ---- things the player does ----
  function foodLove(p, id) {                // -1 hates .. 1 adores. Fixed by the genome, found out by feeding.
    const f = DATA.FOODS[id]; let v = hash01(p.g.id + id) * 2 - 1;
    if (f.junk) v += (p.g.greedy - 40) / 160; return clamp(v, -1, 1);
  }
  function feed(S, id) {
    const p = S.pet, f = DATA.FOODS[id]; if (!S.inv[id]) return { ok: false, why: 'none' };
    if (p.brat) { return { ok: false, why: 'brat' }; }
    if (p.food > 94) return { ok: false, why: 'full' };
    const like = foodLove(p, id), rep = p.brain.ate.filter(a => a === id).length;
    if (like < -.7 && p.stage !== 'baby' && p.food > 35 && p.disc < 60) { p.brain.known[id] = like; return { ok: false, why: 'yuck', like }; }
    S.inv[id]--; if (!S.inv[id]) delete S.inv[id];
    p.food = clamp(p.food + f.f); p.fun = clamp(p.fun + f.j * (1 + like) - rep * 3); p.love = clamp(p.love + 2 + like * 3);
    p.weight = Math.min(idealWeight(p) * 1.9, p.weight + f.w * .5 * idealWeight(p) / 42); p.health = clamp(p.health + (f.h || 0)); p.bladder = clamp(p.bladder + 6);
    if (f.junk) p.wild += f.junk * .8; p.bond = clamp(p.bond + .4 + Math.max(0, like) * .5);
    if (id === allergy(p) && !p.sick && p.stage !== 'baby' && rnd(S) < .75) { p.allergyKnown = 1; fallIll(S, 'rash'); p.rashed = id; note(S, 'lesson', `${f.name} makes me itch. Good to know.`); }
    if (f.f > 0 && ['soup', 'stew', 'chowder', 'ramen', 'sramen'].includes(id)) soothe(S, 'broth', 9, 1);
    const first = p.brain.known[id] === undefined; p.brain.known[id] = like;
    p.brain.ate.unshift(id); p.brain.ate.length = Math.min(6, p.brain.ate.length);
    S.count.meals++; if (S.count.meals >= 25) award(S, 'fed25');
    if (first && like > .55) note(S, 'food', `Tried ${f.name.toLowerCase()}. New favourite!`);
    if (first && like < -.55) note(S, 'food', `${f.name}. Never again.`);
    wish(S, 'eat', id);
    return { ok: true, like, bored: rep >= 3, first };
  }
  function stroke(S, amt = 1) {
    const p = S.pet, k = .6 + p.g.cuddly / 125; p.love = clamp(p.love + 1.1 * amt * k * (p.wary ? .65 : 1)); soothe(S, 'cuddle', amt, 14); p.fun = clamp(p.fun + .3 * amt); p.charm += .06 * amt; p.bond = clamp(p.bond + .05 * amt * k); wish(S, 'pet');
  }
  function play(S, fun, attr, amt = 1) {
    const p = S.pet; p.fun = clamp(p.fun + fun); p.energy = clamp(p.energy - fun * .12); if (attr) p[attr] += amt; if (fun >= 10) drill(S, 'play'); p.weight = Math.max(idealWeight(p) * .7, p.weight - fun * .015 * (heft(p) > 1.05 ? 2 : .35)); p.bond = clamp(p.bond + fun * .02);
  }
  function scrub(S, a) { const p = S.pet; p.suds = clamp(p.suds + a); }
  function rinse(S, a) {
    const p = S.pet; if (p.suds <= 0) return false; const u = Math.min(a, p.suds); p.suds -= u; p.clean = clamp(p.clean + u * .8); p.charm += u * .012;
    if (p.suds <= 0) { p.suds = 0; p.bond = clamp(p.bond + .5); drill(S, 'wash'); soothe(S, 'bath', 9, 1); wish(S, 'bath'); return true; } return false;
  }
  function brush(S, a) { const p = S.pet; p.clean = clamp(p.clean + a * .25); p.love = clamp(p.love + a * .2); p.charm += a * .03; soothe(S, 'comb', a, 16); }
  function toilet(S) {
    const p = S.pet; if (p.bladder < 30) return 'nope';
    p.bladder = 0; p.disc = clamp(p.disc + 3); drill(S, 'toilet'); S.count.potty++; if (S.count.potty >= 10) award(S, 'potty'); wish(S, 'potty'); return 'ok';
  }
  function medicine(S) { const p = S.pet; if (!p.sick) { p.love = clamp(p.love - 4); return 'nope'; } return treat(S, 'medicine'); }
  function cleanMess(S, i) { const p = S.pet; p.poops.splice(i, 1); drill(S, 'tidy'); p.bond = clamp(p.bond + .3); if (!p.poops.length) p.clean = clamp(p.clean + 5); }
  function setLight(S, onOff) { S.light = onOff; if (!onOff && S.pet?.asleep && isNight(S.pet, S.last)) nightOut(S, S.last); }
  function wakeUp(S) { const p = S.pet; if (!p.asleep) return; const tired = p.energy < 60; p.asleep = false; p.awakeUntil = S.last + 25 * MIN; p.litFor = 0; if (tired) { p.love = clamp(p.love - 8); p.fun = clamp(p.fun - 8); } S.light = true; return tired; }
  function tuckIn(S) { const p = S.pet; if (p.asleep) return 'already'; const dusk = isNight(p, S.last + 3 * HOUR) && !isNight(p, S.last - 3 * HOUR); if (p.energy > 70 && !(p.sick && DATA.ILLS[p.ill].cure === 'rest') && !dusk && !isNight(p, S.last)) return 'nope'; p.awakeUntil = 0; fallAsleep(S, null, S.last); p.early = dusk ? 1 : 0; S.light = false; if (!p.nap || dusk) { nightOut(S, S.last); p.cosy = (p.cosy || 0) | 1; } wish(S, 'sleep'); return 'ok'; }
  // Your verdict on something it knew was wrong.
  function caught(S, good) { const p = S.pet; if (good) { p.disc = clamp(p.disc - 3); p.wild += 1; p.fun = clamp(p.fun + 4); return; } p.disc = clamp(p.disc + 6); p.love = clamp(p.love - 1); if ((S.count.manners = (S.count.manners || 0) + 1) % 5 === 1) note(S, 'lesson', 'Got told off. I did know better, really.'); }
  function scold(S) {
    const p = S.pet; if (p.brat) { p.brat = 0; p.disc = clamp(p.disc + 12); p.love = clamp(p.love - 2); note(S, 'lesson', 'I made a fuss about nothing. Got told off. Fair.'); return 'fair'; }
    p.love = clamp(p.love - 9); p.bond = clamp(p.bond - 1.5); p.disc = clamp(p.disc + 1); return 'unfair';
  }

  // ---- cooking: two ingredients and how well you kept time (0 to 3) ----
  const canCook = (S, a, b) => !!S.inv[a] && !!S.inv[b] && (a !== b || S.inv[a] > 1) && !DATA.FOODS[a].dish && !DATA.FOODS[b].dish;
  function cook(S, a, b, q) {
    if (!canCook(S, a, b)) return null; for (const k of [a, b]) if (!--S.inv[k]) delete S.inv[k];
    const id = DATA.RECIPES[[a, b].sort().join('+')] || 'mush', n = q >= 3 && id !== 'mush' ? 2 : 1, B = S.book ||= {}, first = id !== 'mush' && !B[id]; if (id !== 'mush') drill(S, 'cook'); B[id] = (B[id] || 0) + 1; S.inv[id] = (S.inv[id] || 0) + n;
    if (S.pet) { S.pet.smart += .5; S.pet.bond = clamp(S.pet.bond + .6); S.pet.fun = clamp(S.pet.fun + 5); } if (first) { S.coins += 10; note(S, 'food', `We invented ${DATA.FOODS[id].name.toLowerCase()}. Well, I stirred.`); remember(S, 'dish' + id, id, `we invented ${DATA.FOODS[id].name.toLowerCase()}`); }
    { const n = Object.keys(B).filter(k => k !== 'mush').length; if (n >= 7) award(S, 'cook'); if (n >= 18) award(S, 'feastb'); } wish(S, 'cook'); return { id, n, first };
  }

  // ---- special days ----
  function festival(now) { const d = new Date(now), m = d.getMonth() + 1, k = d.getDate(); return DATA.FESTIVALS.find(f => f.d.some(q => q[0] === m && q[1] === k)) || null; }
  const meteorNight = now => hash01('meteor' + dayKey(now - 6 * HOUR)) < .16;   // the night belongs to the day it started
  function catchStar(S, now) { const d = dayKey(now - 6 * HOUR); if (!S.stars || S.stars.d !== d) S.stars = { d, n: 0 }; remember(S, 'star', 'star', 'we caught a shooting star'); return ++S.stars.n <= 5 ? (S.coins += 4, 4) : 0; }
  // Something to celebrate that has not been celebrated yet: hands over the present and describes it.
  function occasion(S, now) {
    const p = S.pet, D = S.fest ||= [], f = festival(now), d = new Date(now), done = k => D.includes(k) || (D.unshift(k), D.length = Math.min(8, D.length), false); if (!p || p.dead) return null;
    if (f && !done(f.id + (d.getMonth() === 11 && d.getDate() === 31 ? d.getFullYear() + 1 : d.getFullYear()))) { const [k, n] = f.food, hat = !S.own.hat.includes(f.hat); S.inv[k] = (S.inv[k] || 0) + n; if (hat) S.own.hat.push(f.hat); else S.coins += 40; note(S, 'happy', `${f.name}! We celebrated together.`); remember(S, 'fest' + f.id + d.getFullYear(), 'gift', `we celebrated ${f.name} together`); return { title: `Happy ${f.name}!`, say: f.say, hat: hat ? f.hat : null, coins: hat ? 0 : 40, food: k, n }; }
    const w = Math.floor(p.age / (7 * DAY)); if (w > 0 && !done(`week${p.g.id}-${w}`)) { S.inv.cake = (S.inv.cake || 0) + 1; S.coins += 30; note(S, 'happy', `I am ${w} ${w > 1 ? 'weeks' : 'week'} old. There was cake.`); return { title: `${p.name} is ${w} ${w > 1 ? 'weeks' : 'week'} old!`, say: 'A birthday, near enough. There is cake.', coins: 30, food: 'cake', n: 1 }; }
    return null;
  }

  // garden
  function plant(S, i, crop) { if (!S.seeds[crop] || S.garden[i]) return false; S.seeds[crop]--; if (!S.seeds[crop]) delete S.seeds[crop]; S.garden[i] = { crop, grow: 0, wet: 0 }; return true; }
  function water(S, i) { const b = S.garden[i]; if (!b) return false; b.wet = S.last + 8 * HOUR; return true; }
  // Milliseconds until a plant is ripe if nobody waters it again: full speed while damp, 30% once dry.
  function ripeIn(S, i) { const b = S.garden[i]; if (!b) return 0; const need = (1 - b.grow) * DATA.CROPS[b.crop].hours * HOUR, damp = Math.max(0, b.wet - S.last); return need <= damp ? need : damp + (need - damp) / .3; }
  function harvest(S, i) {
    const b = S.garden[i]; if (!b || b.grow < 1) return null; drill(S, 'garden'); const c = DATA.CROPS[b.crop]; S.garden[i] = null;
    S.inv[b.crop] = (S.inv[b.crop] || 0) + c.yield; S.count.harvest++; if (S.pet) { S.pet.harvests = (S.pet.harvests || 0) + 1; S.pet.fun = clamp(S.pet.fun + 5); }
    remember(S, 'crop' + b.crop, b.crop, `we grew our first ${c.name.toLowerCase()}`); if (S.count.harvest >= 10) award(S, 'harvest'); wish(S, 'garden'); return { crop: b.crop, n: c.yield };
  }

  // trips
  function startTrip(S, place) { const p = S.pet, t = DATA.TRIPS[place]; if (S.trip || p.asleep || p.sick || p.energy < 25 || p.food < 25) return false; S.trip = { place, until: S.last + t[1] * MIN, from: S.last }; return true; }
  // A walk together. The first two each day turn things up; after that it is only for the pleasure of it.
  const canStroll = S => { const p = S.pet; return !!p && !p.dead && !S.trip && !p.asleep && !p.sick && p.energy >= 12 && p.food >= 12; };
  const canWalk = (S, k) => { const p = S.pet; return !!p && !p.dead && !S.trip && !p.asleep && !p.sick && p.energy >= 20 && p.food >= 15 && DATA.STAGES.indexOf(p.stage) >= DATA.STAGES.indexOf(DATA.TRIPS[k][2]); };
  function beginWalk(S) { const p = S.pet, d = dayKey(S.last); if (!S.walks || S.walks.d !== d) S.walks = { d, n: 0 }; S.count.walks = (S.count.walks || 0) + 1; p.energy = clamp(p.energy - 10); p.food = clamp(p.food - 5); return ++S.walks.n <= 2; }
  function meetWild(S, id) { const W = S.wild ||= {}, first = !W[id]; W[id] = (W[id] || 0) + 1; S.coins += first ? 10 : 1; S.pet.smart += first ? 1.5 : .3; if (first) { note(S, 'love', `Met a ${DATA.WILD[id][0].toLowerCase()} on our walk.`); remember(S, 'wild' + id, 'love', `we crept up on a ${DATA.WILD[id][0].toLowerCase()}`); if (Object.keys(W).length >= 8) award(S, 'wild'); } return first; }
  function endWalk(S, k, all) { const p = S.pet; if (!all) return; S.count.trips = (S.count.trips || 0) + 1; play(S, 16, 'fit', 2); p.love = clamp(p.love + 14); p.bond = clamp(p.bond + 1); if (S.mate) friendly(S, 1.5); wish(S, 'trip'); remember(S, 'walk' + k, 'trip', `we walked all the way through ${DATA.TRIPS[k][0]}`); note(S, 'trip', `Went for a walk in ${DATA.TRIPS[k][0]}. We took a photo.`); }
  // Halfway there a postcard arrives with a choice to make. Which one works depends on its character.
  function tripCard(S) { const t = S.trip; if (!t || t.res || S.last < (t.from + t.until) / 2 || S.last >= t.until) return null; const l = DATA.POSTCARDS[t.place]; return l[Math.floor(hash01('card' + t.from) * l.length)]; }
  function answerCard(S, i) { const c = tripCard(S); if (!c) return null; const [, trait, win, lose] = c[i + 1], ok = rnd(S) < .3 + S.pet.g[trait] / 180 + S.pet.bond / 500; S.trip.res = { ok, text: ok ? win : lose }; return S.trip.res; }
  function endTrip(S) {
    const t = S.trip, p = S.pet; if (!t || S.last < t.until) return null; S.trip = null; const mins = DATA.TRIPS[t.place][1];
    const loot = { coins: Math.round(8 + mins * .22 + rnd(S) * mins * .15), items: [], seeds: [] };
    const foods = { park: ['apple', 'cookie', 'berry'], beach: ['fish', 'icecream', 'sushi'], woods: ['berry', 'pumpkin', 'ramen'], ruins: ['star', 'cake', 'pumpkin'] }[t.place];
    for (let i = 0; i < 1 + mins / 120; i++) { const f = pick(S, foods); S.inv[f] = (S.inv[f] || 0) + 1; loot.items.push(f); }
    if (rnd(S) < .35 + mins / 800) { const c = pick(S, Object.keys(DATA.CROPS)); S.seeds[c] = (S.seeds[c] || 0) + 1; loot.seeds.push(c); }
    if (t.res) { loot.card = t.res; if (t.res.ok) { loot.coins = Math.round(loot.coins * 1.5) + 5; const f = pick(S, foods); S.inv[f] = (S.inv[f] || 0) + 1; loot.items.push(f); } }
    S.coins += loot.coins; loot.tale = pick(S, DATA.TRIP_TALES[t.place]); p.fun = clamp(p.fun + 20); p.fit += 2 + mins / 60; p.smart += 1; S.count.trips = (S.count.trips || 0) + 1;
    loot.friend = rnd(S) < .3 ? stranger(S) : null; if (loot.friend) addFriend(S, loot.friend);
    note(S, 'trip', `Went to ${DATA.TRIPS[t.place][0]} and ${loot.tale}.`); remember(S, 'trip' + S.last, 'trip', `I went to ${DATA.TRIPS[t.place][0]} and ${loot.tale}`); if (loot.friend) remember(S, 'friend' + loot.friend.g.id, 'love', `I met ${loot.friend.name}`); wish(S, 'trip'); return loot;
  }

  // friends and family
  const NAMES = ['Momo', 'Pip', 'Biscuit', 'Nori', 'Tofu', 'Pepper', 'Sprout', 'Waffle', 'Juno', 'Ziggy', 'Olive', 'Bean', 'Clover', 'Dumpling', 'Pixel', 'Miso', 'Poppy', 'Figgy'];
  const ADULTS = Object.keys(DATA.SPECIES).filter(k => DATA.SPECIES[k].stage === 'adult');
  function stranger(S) { return { g: randomGenome(S), species: pick(S, ADULTS.slice(0, 8)), name: pick(S, NAMES) }; }
  // Playdates: friendship grows with each visit, a little at a time.
  const relWord = r => r < 15 ? 'Just met' : r < 40 ? 'Friends' : r < 75 ? 'Good friends' : 'Best friends', favOf = f => { if (f.town) return DATA.TOWN[f.town].likes[0]; const l = ['apple', 'berry', 'cookie', 'cake', 'carrot', 'corn', 'pumpkin', 'icecream', 'fish'].filter(k => DATA.FOODS[k]); return l[Math.floor(hash01('fav' + f.g.id) * l.length)]; };
  function closer(S, f, n) { if (f.town) { const r = befriend(S, f.town, n); f.rel = S.town.rel[f.town]; if (r.perk) newWear.push(r.perk); return { up: r.up, level: r.level || '', keep: r.keep }; } const d = dayKey(S.last); if (f.relDay !== d) { f.relDay = d; f.relUp = 0; } const was = +f.rel || 0, up = Math.min(n, 22 - f.relUp); f.relUp += up; f.rel = clamp(was + up); return { up, level: relWord(was) !== relWord(f.rel) ? relWord(f.rel) : '' }; }
  function playdate(S, f, q) { const p = S.pet, r = closer(S, f, 3 + q * 6); play(S, 10 + q * 8, 'charm', 1); p.energy = clamp(p.energy - 3); p.love = clamp(p.love + 3); if (r.level) remember(S, 'pal' + f.g.id + r.level, 'love', `${f.name} and I became ${r.level.toLowerCase()}`); return r; }
  function guestSnack(S, f, k) { if (!S.inv[k]) return null; if (!--S.inv[k]) delete S.inv[k]; const fav = f.town ? DATA.TOWN[f.town].likes.includes(k) : favOf(f) === k; if (fav && f.town) (town(S).fav ||= {})[f.town] = [...new Set([...(S.town.fav[f.town] || []), k])]; if (fav) f.favk = 1; return { fav, ...closer(S, f, fav ? 9 : 3) }; }
  // A neighbour from the village at your door. Built fresh each time from what the village knows.
  function caller(S, id) { const n = DATA.TOWN[id], T = town(S), H = T.hosted ||= []; if (!H.includes(id)) H.push(id); if (H.length >= 5) award(S, 'host'); T.called = T.d; if (T.invite === id) T.invite = null; return { town: id, name: n.name, species: n.sp, stage: n.stage, g: n.g, wear: n.wear, rel: T.rel[id] || 0, favk: T.fav?.[id] ? 1 : 0, gave: T.gifted }; }
  // Who might drop by without being asked: neighbours who know you, once a day at most.
  function mayCall(S) { const T = S.town; if (!T || town(S).called === T.d) return null; if (T.invite) return T.invite; const l = folk.filter(k => (T.rel[k] || 0) >= 15 && about(k, S.last)); return l.length && hash01('call' + T.d) < .6 ? l[Math.floor(hash01('who' + T.d) * l.length)] : null; }
  function invite(S, id) { const T = town(S); if ((T.rel[id] || 0) < 40 || T.called === T.d || T.invite) return false; T.invite = id; return true; }
  function guestGift(S, f, got) { const d = dayKey(S.last); if (got < 5 || f.gave === d) return null; f.gave = d; if (f.town) { town(S).gifted = d; if (f.town === 'crumb') { S.inv.cake = (S.inv.cake || 0) + 1; return { icon: 'cake', text: 'a cake. She always bakes one too many' }; } } const r = rnd(S); if (r < .4) { const k = ['cookie', 'cake', 'icecream'][Math.floor(rnd(S) * 3)]; S.inv[k] = (S.inv[k] || 0) + 1; return { icon: k, text: DATA.FOODS[k].name.toLowerCase() }; } if (r < .7) { const l = Object.keys(DATA.CROPS), k = l[Math.floor(rnd(S) * l.length)]; S.seeds[k] = (S.seeds[k] || 0) + 1; return { icon: 'seeds', text: `${DATA.CROPS[k].name.toLowerCase()} seeds` }; } S.coins += 12; return { icon: 'coin', text: '12 coins' }; }
  function addFriend(S, f) { if (S.friends.some(o => o.g.id === f.g.id)) return false; f.met = S.last; S.friends.unshift(f); S.friends.length = Math.min(8, S.friends.length); return true; }
  const canPair = S => S.pet && ['adult', 'elder'].includes(S.pet.stage) && S.pet.bond >= 40 && !S.pet.dead && !S.next;
  function pair(S, f) { const p = S.pet; if (!canPair(S)) return false; S.next = { g: cross(S, p.g, f.g), gen: p.gen + 1, warmth: 0, parents: [p.name, f.name] }; note(S, 'love', `${f.name} and I have an egg. An egg!`); return true; }
  // Ends this pet's chapter. A living pet retires to the meadow; either way it goes in the album.
  // A goodbye said in person. gift is the part of its character it leaves to the next egg.
  // ---- firsts: one new one a day at most; what follows from yesterday's comes on top ----
  const H1 = 36e5;
  function firstNext(S, now) {
    const p = S.pet; if (!p || p.dead || p.sick || p.ready || p.asleep || S.trip) return null; const f = p.firsts || {}, d = dayKey(now), old = k => f[k] && dayKey(f[k]) !== d;
    if (p.pillow && old('tooth')) return 'mouse'; if (p.crush && !f.reply && old('letter')) return 'reply'; if (p.firstDay === d) return null; const a = p.stageAge;
    if (p.stage === 'child') return !f.tooth && a >= 3 * H1 ? 'tooth' : !f.bike && a >= 16 * H1 ? 'bike' : null;
    if (p.stage === 'teen') return !f.letter && a >= 3 * H1 ? 'letter' : !f.toast && a >= 20 * H1 ? 'toast' : !f.bike && a >= 20 * H1 ? 'bike' : null; return null;
  }
  function crush(S) { const p = S.pet; if (p.crush) return p.crush; const c = stranger(S), used = [p.name, ...S.friends.map(f => f.name)]; for (let i = 0; i < 20 && used.includes(c.name); i++) c.name = pick(S, NAMES); return p.crush = { ...c, like: pick(S, ['funny', 'sweet', 'cool']) }; }
  const toothTo = (S, where, now) => { const p = S.pet; if (where === 'bed') p.pillow = 1; else { (S.keep ||= {}).tooth = (S.keep.tooth || 0) + 1; } p.lisp = dayKey(now); };
  function firstDone(S, k, now, x) {
    const p = S.pet, f = p.firsts ||= {}; if (f[k]) return 0; f[k] = now; if (k !== 'mouse' && k !== 'reply') p.firstDay = dayKey(now); p.bond = clamp(p.bond + 2); p.love = clamp(p.love + 8); let r = 1;
    if (k === 'tooth') { p.g.brave = Math.round(clamp(p.g.brave + 2)); note(S, 'grow', 'My tooth came out! We wiggled it. There is a hole and my tongue lives in it now.'); remember(S, 'tooth', 'k-tooth', 'we wiggled my first tooth out together'); }
    if (k === 'mouse') { p.pillow = 0; S.coins += 15; r = 15; note(S, 'happy', 'The tooth mouse came. It pays well.'); }
    if (k === 'bike') { p.g.brave = Math.round(clamp(p.g.brave + 4)); play(S, 20, 'fit', 2); note(S, 'grow', 'I rode a bike. By myself! My human let go and did not say.'); remember(S, 'bike', 'k-bike', 'you held the saddle, and then you let go, and I rode all by myself'); }
    if (k === 'letter') { const c = crush(S); c.hit = x; note(S, 'love', `I wrote to ${c.name}. I regret everything.`); remember(S, 'letter', 'k-letter', `you helped me write a letter to ${c.name}`); }
    if (k === 'reply') { const c = p.crush; r = S.friends.length < 8 && addFriend(S, { g: c.g, species: c.species, name: c.name, rel: c.hit >= 2 ? 42 : 18 }) ? 1 : 0; note(S, 'love', c.hit >= 2 ? `${c.name} wrote back! We are going to have SOUP.` : `${c.name} wrote back. We are friends now. That is a good word.`); }
    if (k === 'toast') { p.food = clamp(p.food + 12); p.g[x[2]] = Math.round(clamp(p.g[x[2]] + x[3])); (p.told ||= []).push({ x: x[4], t: now, s: p.stage }); if (p.told.length > 24) p.told.shift(); note(S, 'happy', 'I made breakfast. For somebody else! It was black and they ate it.'); remember(S, 'toast', 'k-toast', 'I cooked you breakfast, and it was on fire a bit'); }
    if (['tooth', 'bike', 'letter', 'toast'].every(q => f[q])) award(S, 'firsts'); return r;
  }

  // ---- a calling: one step a day for five days, then work for the neighbours ----
  const callMade = c => c.works.filter(w => !w.who).length, callLevel = c => Math.min(2, callMade(c));
  function callIdeas(S) { const p = S.pet, fam = (S.album || []).find(a => a.call)?.call, L = Object.keys(DATA.CALLS).sort((a, b) => { const v = k => (p.g[DATA.CALLS[k].like[0]] - 50) * DATA.CALLS[k].like[1]; return v(b) - v(a); }); return fam ? [L[0] === fam ? L[1] : L[0], fam, ...L.filter(k => k !== fam && k !== (L[0] === fam ? L[1] : L[0]))] : L; }
  // ---- stories that last a few days: one day of a story a day, a day off in between, and none twice until all have been lived ----
  function sagaNext(S, now) {
    const p = S.pet, L = DATA.SAGAS || {}; if (!p || p.dead || p.ready || p.asleep || S.trip || S.sitter || (p.sick && !mild(p)) || new Date(now).getHours() < 8) return null; const s = p.saga, young = p.stage === 'child' || p.stage === 'teen';
    if (s) return (L[s.k].gap ? now - (p.sagaAt || 0) < L[s.k].gap * HOUR : p.sagaDay === dayKey(now)) ? null : { k: s.k, i: s.n };
    if (p.stage === 'baby' || p.stageAge < (young ? 6 : p.stage === 'adult' ? 20 : 3) * HOUR || (p.sagaEnd && now - p.sagaEnd < (young ? 9 : 30) * HOUR) || (!young && p.sagaDay === dayKey(now))) return null;
    const T = S.tales || {}, mine = p.sagas || [], l = Object.keys(L).filter(k => (L[k].ages || OLD).includes(p.stage) && !mine.includes(k)), f = l.filter(k => !T[k]), own = (f.length ? f : l).filter(k => L[k].ages), m = own.length ? own : f.length ? f : l; return m.length ? { k: m[Math.floor(hash01(p.g.id + 'saga' + mine.length) * m.length)], i: 0 } : null;
  }
  // Returns the ending on the last day, otherwise null.
  function sagaPick(S, k, i, good, now) {
    const p = S.pet, D = DATA.SAGAS[k], s = p.saga ||= { k, n: 0, h: 0 }; s.n = i + 1; s.h += good; p.sagaDay = dayKey(now); p.sagaAt = now; p.fun = clamp(p.fun + 14); p.love = clamp(p.love + 6); p.bond = clamp(p.bond + 1); if (i === 0) note(S, 'happy', `${D.name}. It began today.`); if (s.n < D.days.length) return null;
    const e = D.end.find(q => s.h >= q[0]) || D.end[D.end.length - 1], T = S.tales ||= {}; S.coins += e[3]; if (D.gift) S.inv[D.gift[0]] = (S.inv[D.gift[0]] || 0) + D.gift[1]; (p.sagas ||= []).push(k); T[k] = e[1]; p.saga = null; p.sagaEnd = now; note(S, 'happy', `${D.name}. ${e[1]}.`); remember(S, 'saga-' + k, D.icon, D.mem); if (Object.keys(T).length >= 4) award(S, 'tales'); return e;
  }
  function callNext(S, now) {
    const p = S.pet; if (!p || p.dead || p.sick || p.ready || !['adult', 'elder'].includes(p.stage)) return null; const c = p.call; if (!c) return p.stage === 'adult' && p.stageAge >= 2 * 36e5 ? 'pick' : null; if (c.day === dayKey(now)) return null;
    if (c.n >= 5) { const o = callOrder(S, now); return o.done ? null : 'ask'; } return ['make', 'doubt', 'make', 'make', 'show'][c.n];
  }
  function callPick(S, k) { S.pet.call = { k, n: 0, day: '', works: [] }; note(S, 'grow', `I know what I want to be. A ${DATA.CALLS[k].name.toLowerCase()}!`); remember(S, 'callpick', 'star', `I decided to be a ${DATA.CALLS[k].name.toLowerCase()}`); }
  function callTitle(w) {
    const K = DATA.CALLS[w.k], h = n => Math.floor(hash01(JSON.stringify(w.p)) * n), L = K.parts.map((q, i) => q[1][w.p[i]]), low = s => s[0].toLowerCase() + s.slice(1);
    if (w.k === 'paint') return `${low(L[0]).replace(/^(the|a|our) /, '').replace(/^./, c => c.toUpperCase())} ${{ warm: 'at Teatime', cool: 'in the Rain', candy: 'on Holiday', night: 'at Midnight' }[w.p[1]]}`;
    if (w.k === 'music') return `${{ slow: 'Lullaby for', steady: 'Song for', bouncy: 'Jump for' }[w.p[1]]} ${L[2]}`; if (w.k === 'cook') return `${L[0]} and ${L[1]} ${['Surprise', 'Crumble', 'Stew', 'Tower', 'Delight'][h(5)]}`;
    if (w.k === 'build') return `The ${{ legs: 'Walking', wheels: 'Rolling', wings: 'Flying', spring: 'Bouncing' }[w.p[1]]} ${{ box: 'Box', teapot: 'Teapot', boot: 'Boot', clock: 'Clock' }[w.p[0]]} of ${{ bubbles: 'Bubbles', toast: 'Crumbs', music: 'Music', sparks: 'Sparks' }[w.p[2]]}`; return `${['The Swan', 'The Storm', 'The Turnip', 'The Long Nap', 'The Wobble'][h(5)]}, with ${{ spin: 'a spin', jump: 'a leap', sway: 'a sway', flex: 'a strong pose', faces: 'silly faces', roll: 'a roll', topple: 'a graceful fall', wave: 'a big wave' }[w.p[2]]}`;
  }
  function callWork(S, w, now, who) {
    const c = S.pet.call, x = { k: w.k, p: [...w.p], l: w.l, n: callTitle(w), d: now, ...(w.t ? { t: [...w.t] } : {}), ...(who ? { who } : {}) }; c.works.push(x); c.day = dayKey(now); if (!who) { delete c.hang; c.n++; } while (c.works.length > 15) { const i = Math.max(0, c.works.findIndex(q => q.who)); c.works.splice(i, 1); if (c.hang === i) delete c.hang; else if (c.hang > i) c.hang--; }
    const p = S.pet; p[{ paint: 'smart', music: 'charm', cook: 'charm', build: 'smart', dance: 'fit' }[w.k]] += 2; play(S, 10, 'charm', .5); p.bond = clamp(p.bond + 1); note(S, 'happy', `I made ${DATA.CALLS[w.k].work}. It is called "${x.n}".`); if (!who && c.n === 1) remember(S, 'callfirst', 'star', `we made "${x.n}" together, and it wobbled`); return x;
  }
  function callDoubt(S, a, now) { const p = S.pet, c = p.call; c.n++; c.day = dayKey(now); p.g[a[2]] = Math.round(clamp(p.g[a[2]] + a[3])); p.bond = clamp(p.bond + 2); p.love = clamp(p.love + 8); (p.told ||= []).push({ x: a[4], t: now, s: p.stage }); if (p.told.length > 24) p.told.shift(); note(S, 'love', `I nearly gave up. You said ${a[4]}.`); }
  function callShow(S, claps, now) { const p = S.pet, c = p.call; if (c.n >= 5) return 0; c.n = 5; c.day = dayKey(now); const r = 100 + Math.min(50, claps * 2); S.coins += r; p.bond = clamp(p.bond + 4); play(S, 30, 'charm', 3); note(S, 'happy', `The whole street came to see me. I am a ${DATA.CALLS[c.k].name.toLowerCase()} now.`); remember(S, 'callshow', 'trophy', 'the whole street came to see me on a stage, and you threw flowers'); award(S, 'calling'); return r; }
  // One neighbour a day asks for something with one particular part in it.
  function callOrder(S, now) {
    const c = S.pet.call, d = dayKey(now); if (c.ask?.day === d) return c.ask; const h = s => hash01('ask' + s + d + S.pet.g.id), L = folk.filter(k => k !== c.ask?.who), who = L[Math.floor(h('w') * L.length)], i = c.k === 'build' ? 2 : 0, o = Object.keys(DATA.CALLS[c.k].parts[i][1]); return c.ask = { day: d, who, i, v: o[Math.floor(h('v') * o.length)] };
  }
  function orderText(o, k) { const n = DATA.CALLS[k].parts[o.i][1][o.v], l = n[0].toLowerCase() + n.slice(1), q = { paint: o.v === 'you' ? 'a picture of somebody kind' : `a picture of ${l}`, music: `something on the ${l}`, cook: `anything at all, as long as it has ${l} in it`, build: `a machine that makes ${l}`, dance: `a dance with this in it: ${l}` }[k]; return `I would love ${q}. Could you?`; }
  function orderDone(S, w, now) { const c = S.pet.call, o = c.ask, hit = c.k === 'cook' || c.k === 'dance' ? w.p.includes(o.v) : w.p[o.i] === o.v, coins = hit ? 40 : 20, x = callWork(S, w, now, o.who); o.done = 1; c.sold = (c.sold || 0) + 1; S.coins += coins; const b = befriend(S, o.who, hit ? 8 : 4); if (c.sold >= 10) award(S, 'orders'); return { hit, coins, level: b.level, x }; }

  function sayGoodbye(S, gift) { S.pet.gift = gift; die(S, null, 'age'); note(S, 'love', 'We said goodbye properly. I am not sad. I am a star.'); award(S, 'farewell'); }
  function nextGeneration(S) {
    const p = S.pet; S.album.unshift({ name: p.name, g: p.g, species: p.species, gen: p.gen, age: p.age, born: p.born, end: S.last, how: p.dead ? p.cause : 'retired', bond: Math.round(p.bond), hat: outfit(S), ...(p.call?.n >= 5 ? { call: p.call.k } : {}) });
    S.egg = S.next || { g: p.dead && p.cause === 'neglect' ? randomGenome(S) : cross(S, p.g, stranger(S).g), gen: p.gen + 1, warmth: 0, parents: [p.name] };
    if (p.gift) { S.egg.g = { ...S.egg.g, [p.gift]: Math.round(clamp(Math.max(55, S.egg.g[p.gift]) + 20)) }; S.egg.heir = { from: p.name, k: p.gift }; }
    if (S.mate) S.mate.rel = Math.min(S.mate.rel, 35);
    S.next = null; S.pet = null; S.trip = null; S.light = true; S.sitter = false;
  }

  // daily gift and wishes
  function newDay(S) {
    const k = dayKey(S.last); if (S.daily.day === k || !S.pet) return false;
    const foods = Object.keys(DATA.FOODS).slice(1, 14), f = pick(S, foods), pool = [
      ['eat', f, `Eat ${DATA.FOODS[f].name.toLowerCase()}`, 15], ['pet', '', 'Get a good cuddle', 8], ['bath', '', 'Have a bubble bath', 12], ['game', '', 'Play any game', 12],
      ['trick', '', 'Show off a trick', 12], ['garden', '', 'Pick something from the garden', 18], ['trip', '', 'Go on a trip', 18], ['ball', '', 'Play fetch', 10], ['potty', '', 'Use the toilet in time', 10], ['chat', '', 'Have a chat with you', 8], ['cook', '', 'Cook something together', 15]];
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    S.daily = { day: k, gift: false, wishes: pool.slice(0, 3).map(([t, a, text, c]) => ({ t, a, text, c, done: false })) }; return true;
  }
  const granted = [];
  function wish(S, t, a) { for (const w of S.daily.wishes) if (!w.done && w.t === t && (!w.a || w.a === a)) { w.done = true; S.coins += w.c; S.pet.bond = clamp(S.pet.bond + 2); granted.push(w); } }
  function gift(S) { if (S.daily.gift) return null; S.daily.gift = true; const c = 15 + Math.floor(rnd(S) * 15), f = pick(S, ['apple', 'berry', 'sushi', 'cake', 'fish', 'ramen']); S.coins += c; S.inv[f] = (S.inv[f] || 0) + 1; return { c, f }; }

  // Called about once a minute while the app is open: learns when you are usually around.
  function present(S) {
    const p = S.pet; if (!p || p.dead) return; const h = new Date(S.last).getHours(); p.brain.visits[h] += 1;
    if (h >= 21 || h < 5) p.nightTime++; else p.dayTime++;
    const late = h >= 20 ? h : h < 2 ? h + 24 : 0; if (late) p.bed = clamp(p.bed + (late + .5 - p.bed) * (late + .5 > p.bed ? .012 : .002), 20.5, 24.5);
  }
  function steps(S, n) { if (n <= 0) return 0; const a = S.count.steps; S.count.steps += n; const c = Math.floor(S.count.steps / 200) - Math.floor(a / 200); S.coins += c; if (S.pet && !S.pet.dead) { S.pet.fit += n / 1500; S.pet.fun = clamp(S.pet.fun + n / 200); S.pet.weight = Math.max(idealWeight(S.pet) * .7, S.pet.weight - n / 4000); } if (S.count.steps >= 10000) award(S, 'walk'); return c; }
  function buy(S, kind, id, price) { if (S.coins < price) return false; S.coins -= price; if (kind === 'food') S.inv[id] = (S.inv[id] || 0) + 1; else if (kind === 'seed') S.seeds[id] = (S.seeds[id] || 0) + 1; else S.own[kind].push(id); if (kind in DATA.DECOR || kind === 'wall' || kind === 'floor') { S.count.home = (S.count.home || 0) + 1; if (S.count.home >= 12) award(S, 'homely'); } return true; }

  globalThis.SIM = { canShake, newShake, doShake, sagaNext, sagaPick, temper, tall, treat, risks, fallIll, mild, allergy, learn, oldEnough, sleepScore, workout, heft, fat, HEAVY, LIGHT, SKILLS, can, drill, sweets, firstNext, firstDone, crush, toothTo, callMade, callLevel, callIdeas, callNext, callPick, callTitle, callWork, callDoubt, callShow, callOrder, orderText, orderDone, mateDay, mateJoy, youWord, mateTeach, mateKnows, mateHelp, mateNext, mateWear, mateFits, mateNaps, starsFor, allStars, star, town, folk, townWord, about, marketDay, befriend, greet, caller, mayCall, invite, shift, treeTime, giveTo, takeOffer, wishWell, jobReady, jobDone, sell, offer, outfit, wear, slotOf, fits, newWear, sayGoodbye, relWord, favOf, playdate, guestSnack, guestGift, caught, canStroll, canWalk, beginWalk, meetWild, endWalk, friendly, mateWord, share, shareOdds, taughtShare, canHouse, doorstep, moveIn, feedMate, remember, recall, upgrade, chapter, turnPage, canCook, cook, festival, meteorNight, catchStar, occasion, tripCard, answerCard, settle, grown, earn, PAID_GAMES, MIN, HOUR, DAY, NEEDS, TRAITS, clamp, rnd, hash01, randomGenome, cross, encodeFriend, decodeFriend, newGame, hatch, note, award, pending, granted, isNight, bedWindow, dayKey, weather, mood, moodName, want, advance, forecast, care, lifespan, idealWeight, nextForm, foodLove, feed, stroke, play, scrub, rinse, brush, toilet, medicine, cleanMess, setLight, wakeUp, tuckIn, scold, plant, water, ripeIn, harvest, startTrip, endTrip, stranger, addFriend, canPair, pair, nextGeneration, newDay, wish, gift, present, steps, buy, STAGE_HOURS };
})();
