// Runs the game: clock, saving, input, drawing. ui.js builds the panels on top of this.
const $ = s => document.querySelector(s), NATIVE = globalThis.Android || null;
const { V } = WORLD, { A } = ACTOR;
const G = { S: null, room: 'living', tool: null, game: null, gameId: '', cine: null, judge: null, ball: null, bubbles: [], feather: null, ptr: null, t: 0, dirty: false, eatIcon: null, held: null, last: 0, sheet: null, bub: 0, shakeT: 0, dead: false };
globalThis.G = G;   // the drawing code looks here for the pet and the settings
const cv = HD.up($('#cv')), show = HD.show(cv, $('#view')), cx = cv.getContext('2d');

// ---- saving ----
const KEY = 'blipkin-save';
function readSave() { try { const t = NATIVE ? NATIVE.load() : localStorage.getItem(KEY); const s = t && JSON.parse(t); return s && s.v === 1 ? SIM.upgrade(s) : null; } catch (e) { return null; } }
function save(publish) { if (!G.S) return; G.dirty = false; try { const t = JSON.stringify(G.S); NATIVE ? NATIVE.save(t) : localStorage.setItem(KEY, t); } catch (e) { /* preview without storage */ } if (publish && NATIVE) publishOutside(); }
// Hands the phone what it needs while the app is closed: notification times and widget pictures.
function publishOutside() {
  const S = G.S, p = S.pet, f = SIM.forecast(S), art = {}; const shot = o => ART.portrait(p.species, p.g, { stage: p.stage, hat: SIM.outfit(S), wag: 1, ...o }).toDataURL().split(',')[1];
  if (p && !p.dead) Object.assign(art, { good: shot({ eye: 'happy', mouth: 'open' }), okay: shot({}), sad: shot({ eye: 'sad', mouth: 'frown' }), sick: shot({ eye: 'sleepy', mouth: 'frown' }), asleep: shot({ eye: 'closed', mouth: 'flat', sit: 1 }) });
  NATIVE.publish(JSON.stringify({ name: p ? p.name : '', alive: !!p && !p.dead, notify: S.set.notif && !S.sitter, away: S.trip ? S.trip.until : 0, sitter: !!S.sitter, out: S.sitter ? [] : f.out, line: f.line, art }));
}
const now = () => Date.now() + (G.S?.skew || 0);
const buzz = ms => { if (!G.S?.set.haptics) return; NATIVE ? NATIVE.vibrate(ms) : navigator.vibrate?.(ms); };
const fx = (k, a) => SND.fx(k, a);

// ---- layout: whole device pixels per art pixel, so everything stays crisp ----
function resize() {
  const r = $('#app').getBoundingClientRect(), dpr = devicePixelRatio || 1, W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W || !H) return;
  G.scale = Math.max(1, Math.round(W / 142)); const w = Math.ceil(W / G.scale), h = Math.ceil(H / G.scale); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } cv.style.width = w * G.scale / dpr + 'px'; cv.style.height = h * G.scale / dpr + 'px'; G.px = G.scale / dpr;
  const foot = $('#foot'), hud = $('#hud'); const bot = foot.hidden ? h - 8 : h - Math.ceil(foot.offsetHeight / G.px) - 2, top = G.game ? 34 : Math.ceil((hud.hidden ? 40 : hud.offsetHeight + 4) / G.px); WORLD.layout(w, h, top, Math.max(top + 90, bot)); if (A.x > w) A.x = w / 2;
}
new ResizeObserver(() => G.game || resize()).observe($('#hud'));   // the needs bar changes the height of the header
addEventListener('resize', resize);

// ---- speech bubble ----
function talk(text, secs) { if (!text) return; VOICE.heard(text); text = FIRST.lisp(text); const b = $('#bubble'); b.innerHTML = '<div></div>'; b.firstChild.textContent = text; b.hidden = false; G.bub = G.t + (secs || 1.8 + text.length * .055); const p = G.S.pet; SND.voice(p, SIM.mood(p) < 35 ? 'sad' : 'talk', Math.min(6, 2 + text.length / 9 | 0)); }
const hush = () => { $('#bubble').hidden = true; G.bub = 0; };
function askJudge(what, secs = 9) { G.judge = { ...what, until: G.t + secs }; $('#judge').hidden = false; }
const noJudge = () => { G.judge = null; $('#judge').hidden = true; };

const alive = () => G.S.pet && !G.S.pet.dead, gone = () => G.S.trip || G.S.sitter === 'crumb', awake = () => alive() && !G.S.pet.asleep && !gone();
const here = () => awake() && !G.game && !G.cine;

// ---- the pet decides what to do next ----
let lastAct = '';
// How long, in seconds, before it feels like doing the same thing again. Nothing should become a tic.
const REST = { sweep: 150, flex: 120, shy: 120, mud: 240, read: 200, sing: 240, dance: 110, spin: 70, jump: 45, roll: 70, tail: 80, topple: 90, feet: 70, rasp: 90, sneeze: 200, nod: 60, stretch: 60, near: 55, beg: 50, bored: 45, yawn: 40, babble: 45, explore: 16, dig: 80, chase: 40, toy: 60, window: 60, look: 12, scratch: 30, sulk: 30, idle: 0, walk: 0, sit: 15, tantrum: 0, naughty: 300, shiver: 0, help: 0, squirm: 8 }, did = {};
const fresh = k => { const r = REST[k] ?? 20; if (!r) return 1; if (G.t - (G.enterT ?? -99) < 9 && ['sing', 'dance', 'spin', 'babble', 'near'].includes(k)) return 0; const q = (G.t - (did[k] ?? (k === 'sing' || k === 'naughty' ? -r / 3 : -999))) / r; return q < .5 ? 0 : Math.min(1, q) ** 2; };
function song(p) { G.song = { n: 0 }; SND.sing(p); }
function nextAct() {
  const S = G.S, p = S.pet; if (!here()) return ACTOR.setAct('idle');
  if (A.act !== 'idle') ACTOR.setAct('idle', { d: .1 });
  if (G.proud) { const f = G.proud; G.proud = null; if (G.t - f.t < 14) return f.go(); }
  if (G.ball && !G.ball.held && S.use.toy === 'ball' && G.ball.live) return fetchBall();
  if (MOMENTS.busy()) return ACTOR.setAct('idle', { d: .3 }); if (nextUp()) return; if (SAGA.job || CARE.gym || CARE.tale || CARE.doc || CALL.job || MOMENTS.due() || AGES.act() || CALL.act() || FIRST.act() || SAGA.act()) return;
  const wx = SIM.weather(S.last), act = BRAIN.decide(S, { room: G.room, night: SIM.isNight(p, S.last), rain: wx.sky === 'rain' || wx.sky === 'snow', last: lastAct, fresh, snack: p.food < 80 && p.snuck !== SIM.dayKey(S.last) && ['cookie', 'cake', 'berry', 'apple'].some(k => S.inv[k]), thirsty: S.garden.some(b => b && b.grow < 1 && b.wet < S.last) }), rx = () => 28 + Math.random() * (V.W - 56); lastAct = act; did[act] = G.t;
  const w = SIM.want(p, S.light), quiet = !G.bub && !G.sheet;
  if (act === 'walk') ACTOR.go(rx(), 'idle'); else if (act === 'explore') { if (!MOMENTS.explore()) ACTOR.setAct('look'); } else if (act === 'dig') MOMENTS.dig();
  else if (act === 'near' || act === 'beg') { ACTOR.go(V.W / 2 + (Math.random() - .5) * 16, act); if (quiet) setTimeout(() => here() && talk(BRAIN.say(p, act === 'beg' ? 'food' : 'love')), 1200); }
  else if (act === 'chase') { ACTOR.go(rx(), 'jump', { run: true, d: 1.2 }); G.fly = { x: A.x, t: 0 }; }
  else if (act === 'toy') { G.ball ||= { x: V.W * .75, z: 0, vx: 0, vz: 0 }; ACTOR.go(G.ball.x - 8, 'jump', { run: true, d: 1 }); G.ball.kick = true; }
  else if (act === 'window') ACTOR.go(WORLD.spot.window ? WORLD.spot.window[0] + 30 : V.W / 2, 'window');
  else if (act === 'draw') { react('draw', { then: () => { if (!alive()) return; const d = BRAIN.drawPicture(S); fx('good'); react('celebrate'); changed(); UI.picture(d); } }); }
  else if (act === 'help') { const i = S.garden.findIndex(b => b && b.grow < 1 && b.wet < S.last), r = WORLD.spot.plots?.[i]; if (r) ACTOR.go(r[0] + r[2] / 2, 'water', { busy: true, then: () => { pourAt(i); talk(p.stage === 'child' ? 'I help!' : any(['I did the watering. You are welcome.', 'It looked thirsty.'])); askJudge({ praise: true }); react('love'); } }); }
  else if (act === 'sweep') { const i = p.poops.length - 1; if (i >= 0) ACTOR.go(poopX(p.poops[i], i), 'sweep', { busy: true, then: () => { if (!alive() || !p.poops.length) return; SIM.cleanMess(S, p.poops.length - 1); fx('good'); WORLD.puff('spark', A.x, V.ground, 8); talk(p.stage === 'child' ? 'All clean!' : any(['There. We will not speak of it.', 'I tidied up after myself. Write that down.'])); askJudge({ praise: true }); changed(); } }); else { ACTOR.go(rx(), 'sweep'); if (Math.random() < .5) askJudge({ act }); } }
  else if (act === 'mud') { ACTOR.go(rx(), 'roll', { run: true, d: 3 }); setTimeout(() => { if (here() && A.act === 'roll') { p.clean = Math.max(0, p.clean - 7); WORLD.puff('crumb', A.x, V.ground, 10, { c: '#7a4c34', g: 120, vy: -50, w: 30 }); if (quiet) talk(p.stage === 'child' ? 'MUD!' : any(['Mud is good for the skin.', 'You should try this.'])); askJudge({ act, naughty: 1 }); changed(); } }, 3200); }
  else if (act === 'sneak') { const k = ['cookie', 'cake', 'berry', 'apple'].find(k => S.inv[k]); p.snuck = SIM.dayKey(S.last); ACTOR.go(V.W - 40, 'carry', { d: 1.1, busy: true, then: () => { if (!here() || !S.inv[k]) return; const r = SIM.feed(S, k); if (!r.ok) return; fx('eat'); G.eatIcon = k; react('eat', { then: () => { G.eatIcon = null; react('look', { d: 1.6 }); talk(p.stage === 'child' ? 'Was not me!' : any(['I was checking if it was still good. It was.', 'You saw nothing.', 'The cookies were lonely.'])); askJudge({ act: 'sneak', naughty: 1 }); } }); changed(); } }); }
  else if (act === 'naughty') { naughty(BRAIN.mischief(S, G.room)[0]); }
  else if (act === 'shy') { ACTOR.go(Math.random() < .5 ? 30 : V.W - 30, 'shy', { run: true }); }
  else if (act === 'read') { ACTOR.setAct('read'); }
  else if (act === 'babble') { const m = quiet && !w && BRAIN.reminisce(S, now()); if (m) { reminisce(m); return; } ACTOR.setAct('babble'); if (quiet) talk(w && Math.random() < .6 ? BRAIN.say(p, w) : BRAIN.musing(S)); }
  else ACTOR.setAct(act);
  if (act === 'sing') { song(p); askJudge({ act }); } else if (['dance', 'spin', 'scratch'].includes(act) && Math.random() < .6) askJudge({ act });
  if (act === 'tantrum') { if (quiet) talk(BRAIN.say(p, 'brat')); askJudge({ brat: true }, 12); fx('alert'); }
  if (quiet && w && Math.random() < .4 && ['squirm', 'bored', 'yawn', 'scratch', 'shiver'].includes(act)) talk(BRAIN.say(p, { squirm: 'toilet', bored: 'play', yawn: 'sleep', scratch: 'wash', shiver: 'medicine' }[act]));
}
// It checks whether you are looking, and then does it anyway.
const SMUG = { scribble: ['I make art!', ['The wall was boring.', 'It is called a mural.', 'I am decorating. You are welcome.', 'It wanted to be drawn on.']], toss: ['Food fly!', ['Gravity test. For science.', 'The floor was hungry.']], splash: ['SPLASH!', ['The floor needed a bath too.', 'Tidal wave!']], bounce: ['Boing! Boing!', ['Beds are trampolines with a day job.', 'I can see the kitchen from up here.']], stomp: ['Stomp stomp!', ['The soil started it.', 'Making paths.', 'Somebody has to flatten it.']], rasp: ['Pbbbt!', ['Pbbbt! What are you going to do?', 'Pbbbt! No reason.']] };
function naughty(k) {
  const S = G.S, p = S.pet, x = k === 'scribble' ? V.W * .4 : k === 'bounce' ? V.W * .36 : k === 'rasp' ? V.W / 2 : A.x + (Math.random() - .5) * 40, run = () => {
    if (!here()) return; const [kid, old] = SMUG[k]; talk(p.stage === 'child' ? kid : any(old)); askJudge({ act: 'bad-' + k, naughty: 1 }, 11); SND.voice(p, 'happy', 2); if (k === 'splash') p.clean = Math.min(100, p.clean + 4);
    if (k === 'scribble') S.scrawl = { n: S.last % 1e6, t: S.last }; if (!((S.count.naughty = (S.count.naughty || 0) + 1) > 2)) UI.toast('bad', `${p.name} knows better than that. A thumbs down now teaches good manners.`); changed();
  };
  react('look', { d: 1, then: () => { ACTOR.go(x, k, { run: true, busy: true, d: k === 'rasp' ? 3 : 0 }); const w = setInterval(() => { if (A.act === k) { clearInterval(w); run(); } else if (A.act !== 'run' && A.act !== 'walk') clearInterval(w); }, 60); } });
}
// Crayon on the wall stays until somebody wipes it off.
function scrawl() { const d = G.S.scrawl, x = V.W * .4 | 0, y = V.floor - 19; if (!d || G.room !== 'living') return; const part = A.act === 'scribble' ? Math.min(1, A.t / 5) : 1, h = i => SIM.hash01('sc' + d.n + i); ['#ff6b5e', '#3f8fd6', '#ffc145'].forEach((c, j) => { cx.strokeStyle = c; cx.lineWidth = 1.7; cx.lineCap = cx.lineJoin = 'round'; cx.globalAlpha = .9; cx.beginPath(); for (let i = 0; i < 46 * part; i += .5) { const a = i * (.18 + h(j) * .2) + j * 2, r = 4 + h(j + 5) * 7 + i * .06; cx.lineTo(x + (j - 1) * 13 + Math.cos(a) * r + 1, y + (h(j + 9) - .5) * 14 + Math.sin(a * (1 + (j === 1))) * r * .8 + 1); } cx.stroke(); cx.globalAlpha = 1; }); }
function wipe(x, y) { const S = G.S; if (!S.scrawl || G.room !== 'living' || A.act === 'scribble' || Math.abs(x - V.W * .4) > 26 || Math.abs(y - V.floor + 24) > 18) return false; S.scrawl = null; fx('water'); WORLD.puff('bub', V.W * .4, V.floor - 24, 12, { w: 40, h: 20 }); if (here() && !A.busy) talk(S.pet.stage === 'child' ? 'Bye bye, art.' : any(['Critics.', 'It was unfinished anyway.', 'I will do a better one.'])); changed(); return true; }
// Praise never cuts a performance short: it plays to the end, and then it lets the praise sink in.
function onward(f) { if (acting()) G.proud = { t: G.t, go: f }; else f(); }
// A press never cuts an animation short. If the pet is in the middle of something, what you asked for waits its turn.
const SOFT = ['idle', 'look', 'love', 'near', 'babble', 'walk', 'run', 'sit'], WAIT = [];
const acting = () => A.held || A.z > 0 || A.busy || !SOFT.includes(A.act);
function later(key, icon, go, o = {}) {   // true if it has to wait
  if (!here() || MOMENTS.busy() || !acting()) return false; const same = WAIT.findIndex(w => w.key === key); if (same >= 0 && (!o.many || WAIT.filter(w => w.key === key).length > 2)) WAIT.splice(same, 1);
  WAIT.push({ key, icon, go, t: G.t, room: o.room }); buzz(6); return true;
}
function nextUp() { while (WAIT.length) { const w = WAIT.shift(); if (w.room && (w.room !== G.room || G.t - w.t > 14)) continue; w.go(); return true; } return false; }
function waiting() {   // a little thought above its head: it has seen you, and it is next
  const w = WAIT.find(w => !w.room || w.room === G.room); if (!w || !here() || MOMENTS.hidden()) return; const X = Math.max(3, Math.min(V.W - 21, A.x + 15)) | 0, Y = (G.petTop || V.ground - 50) - 14 + (Math.sin(G.t * 4) > 0 ? 1 : 0) | 0;
  cx.fillStyle = '#8d6f9e'; cx.fillRect(X + 2, Y, 14, 18); cx.fillRect(X, Y + 2, 18, 14); cx.fillRect(X + 1, Y + 1, 16, 16); cx.fillRect(X - 2, Y + 19, 3, 3); cx.fillStyle = '#fff3dc'; cx.fillRect(X + 2, Y + 1, 14, 16); cx.fillRect(X + 1, Y + 2, 16, 14); if (w.icon) cx.drawImage(ART.icon(w.icon), X + 2, Y + 2, 14, 14); else { cx.fillStyle = '#6d5bb0'; for (let i = 0; i < 1 + (G.t * 3 | 0) % 3; i++) cx.fillRect(X + 3 + i * 5, Y + 8, 3, 3); }
}
function reminisce(m) { react('near', { d: 4.5 }); talk(m.text, 5.5); G.memo = { icon: m.icon, t: G.t }; WORLD.puff('heart', A.x, V.ground - 60, 2); changed(); }
function react(act, o) { ACTOR.setAct(act, { busy: true, ...o }); }

// ---- care actions ----
function feed(id) {
  const S = G.S, p = S.pet; if (!alive()) return; if (p.asleep) return UI.toast('sleep', `${p.name} is asleep.`); if (gone()) return UI.toast('trip', `${p.name} is out.`); const left = (S.inv[id] || 0) - WAIT.filter(w => w.key === 'feed' && w.icon === id).length;
  if (left < 1) { fx('nope'); UI.tray(); return UI.toast(id, `No ${DATA.FOODS[id].name.toLowerCase()} left.`); } if (later('feed', id, () => feed(id), { many: 1 })) return UI.tray();
  MOMENTS.cancel(); const r = SIM.feed(S, id); hush();
  if (!r.ok) { fx('nope'); if (r.why === 'brat') { react('tantrum', { d: 2 }); talk(BRAIN.say(p, 'brat')); askJudge({ brat: true }); } else { react(r.why === 'yuck' ? 'yuck' : 'refuse'); talk(BRAIN.say(p, r.why)); } return; }
  if (p.ready) AGES.tick('meal'); fx('eat'); buzz(20); G.eatIcon = id; A.dir = 0; const more = () => MEAL.after(id);
  react('eat', { then: () => { G.eatIcon = null; if (r.like > .55) { react('adore', { then: more }); talk(BRAIN.say(p, 'fav')); WORLD.puff('heart', A.x, V.ground - 50, 6, { w: 40 }); fx('good'); } else if (r.like < -.55) { react('yuck'); talk(BRAIN.say(p, 'yuck')); } else if (r.bored) { react('sad', { d: 1, then: more }); talk(BRAIN.say(p, 'meh')); } else { react('love', { then: more }); if (Math.random() < .5) talk(BRAIN.say(p, 'yum')); } } });
  coach('feed'); changed(); setTimeout(() => MATE.meal(id), 1500);
}
function toilet() {
  const S = G.S, p = S.pet, s = WORLD.spot.toilet; if (!awake() || later('toilet', 'toilet', toilet)) return; MOMENTS.cancel(); const r = SIM.toilet(S);
  if (r === 'nope') { react('refuse'); return talk(p.stage === 'baby' ? 'Buh-uh.' : 'I do not need to go.'); }
  ACTOR.go((s ? s[0] + 20 : V.W - 30), 'potty', { run: true, busy: true, then: () => { fx('flush'); react('celebrate'); WORLD.puff('spark', A.x, V.ground - 40, 8); askJudge({ praise: true }); } }); changed();
}
function medicine() { if (alive() && !gone()) P2() ? CARE.cabinet() : CARE.give('medicine'); } const P2 = () => G.S.pet.sick;
function lamp() { const S = G.S; fx('click'); SIM.setLight(S, !S.light); if (S.pet?.asleep && S.light && Math.random() < .25) { SIM.wakeUp(S); NOOK.rise('cross'); talk(S.pet.stage === 'baby' ? 'WAAA!' : 'Hey! I was sleeping!'); } if (!S.light && awake()) { talk(BRAIN.say(S.pet, 'sleep')); TOUCH.lampOff(); } changed(); UI.tray(); }
function bed() {
  const S = G.S, p = S.pet; if (!alive() || gone() || later('bed', 'sleep', bed)) return; MOMENTS.cancel(); if (p.asleep) { const grumpy = SIM.wakeUp(S); NOOK.rise(grumpy ? 'cross' : 'stretch'); talk(grumpy ? (p.stage === 'child' ? 'Noooo.' : 'It is far too early for this.') : 'Morning!'); fx('wake'); }
  else { const r = SIM.tuckIn(S); if (r === 'nope') { react('refuse'); talk(p.stage === 'baby' ? 'Buh-uh!' : 'But I am not tired!'); } else { fx('sleep'); hush(); } } changed(); UI.tray();
}
function call(word) {
  const S = G.S, p = S.pet; if (!here() || later('call', 'train', () => call(word))) return; MOMENTS.cancel(); const r = BRAIN.obey(S, word); hush(); noJudge();
  if (!r.trick) { react(p.brat ? 'tantrum' : 'look'); talk(BRAIN.say(p, p.brat ? 'brat' : 'ignore')); return; }
  if (r.conf < .3 && Math.random() < .5) WORLD.puff('q', A.x + 14, V.ground - 62, 1, { vx: 2 });
  react(r.trick, { d: 2.4 }); if (r.trick === 'sing') song(p); askJudge({ word, i: r.i }, 10);
}
function judge(good) {
  const S = G.S, p = S.pet, j = G.judge; if (!j || !p) return; noJudge(); buzz(15);
  if (j.brat) { if (good) { SIM.stroke(S, 2); p.wild += 1; onward(() => react('adore', { d: 1 })); p.brat = 0; } else { const r = SIM.scold(S); react(r === 'fair' ? 'sad' : 'cry'); talk(BRAIN.say(p, r === 'fair' ? 'scold' : 'unfair')); fx('bad'); } return changed(); }
  if (j.word) { const r = BRAIN.teach(S, j.word, j.i, good); if (good) { fx(r === 'mastered' ? 'win' : 'good'); onward(() => react(r === 'mastered' ? 'celebrate' : 'love')); WORLD.puff('heart', A.x, V.ground - 50, 4, { w: 30 }); if (r === 'mastered') { UI.toast('train', `"${j.word}" is learned for good`); WORLD.puff('sq', A.x, V.ground - 60, 40, { g: 90, vy: -80, vx: 120, d: 2 }); } } else { fx('bad'); onward(() => react('sad', { d: 1 })); } UI.tray(); return changed(); }
  if ('share' in j) { SIM.taughtShare(S, j.share, good); if (good === j.share) { onward(() => react(good ? 'adore' : 'sad', { d: 1.3 })); talk(p.stage === 'child' ? (good ? 'Me share!' : 'Next time...') : good ? any(['Sharing. My idea.', 'There was plenty.']) : any(['Fine. Next time, half.', 'It was a very small one.'])); if (good) SIM.stroke(S, 2.5); fx(good ? 'good' : 'bad'); return changed(); } }
  if (j.act) BRAIN.reinforce(S, j.act, good);
  if (j.naughty) {
    SIM.caught(S, good); const kid = p.stage === 'child'; if (good) { fx('good'); WORLD.puff('heart', A.x, V.ground - 50, 3); onward(() => { react('giggle', { d: 1.4 }); talk(kid ? 'Hee! Again!' : any(['You like that? Noted.', 'I knew you were fun.'])); }); return changed(); }
    fx('bad'); G.proud = null; const mess = S.scrawl && j.act === 'bad-scribble'; react('sad', { d: 1.8, then: () => { if (!here()) return; if (mess || j.act === 'bad-toss' || j.act === 'bad-splash') ACTOR.go(mess ? V.W * .4 : A.x + 12, 'sweep', { busy: true, d: 2.8, then: () => { if (mess) S.scrawl = null; WORLD.puff('spark', A.x, V.ground - 20, 6); talk(kid ? 'All clean. Sorry.' : any(['There. Good as new.', 'Cleaned it. Are we friends?'])); react('look', { d: 1.4 }); changed(); } }); else react('look', { d: 1.4 }); } });
    talk(kid ? any(['Oops. Sorry.', 'I stop!']) : p.stage === 'teen' ? any(['Fine. FINE.', 'You see everything.']) : any(['Yes. Fair enough.', 'I heard it as I did it.'])); return changed();
  }
  if (good) { SIM.stroke(S, 2.5); p.disc = SIM.clamp(p.disc + .6); fx('good'); WORLD.puff('heart', A.x, V.ground - 50, 4); onward(() => { react('love'); if (Math.random() < .5) talk(BRAIN.say(p, 'praise')); }); }
  else { const r = SIM.scold(S); fx('bad'); G.proud = null; if (A.act === 'sing') SND.stopSong(); react('cry'); talk(BRAIN.say(p, r === 'fair' ? 'scold' : 'unfair')); } changed();
}
function heard(text) {
  const S = G.S; if (!alive()) return; if (S.pet.asleep) return talk(any(['Zzz... soup... zzz', 'Mmf. Zzz.', 'Zzz...'])); if (gone()) return UI.toast('trip', `${S.pet.name} is out and cannot hear you.`);
  MOMENTS.cancel(); if (/hide and seek|hide.?n.?seek|find you/i.test(text)) return MOMENTS.begin('hide'); const r = BRAIN.chat(S, text); changed(); if (r.cue) { call(r.cue); return; }
  if (r.act === 'scold') { G.judge = { x: 1 }; judge(false); return; } if (r.act === 'praise') { G.judge = { x: 1 }; judge(true); if (r.text) talk(r.text); return; }
  if (r.act === 'bed') { talk(r.text); setTimeout(() => { if (awake()) { if (SIM.tuckIn(S) === 'ok') { room('bedroom'); fx('sleep'); changed(); } else talk('Not tired though.'); } }, 1400); return; }
  if (r.ask && globalThis.TALK) { const q = TALK.wonder(S); if (q) r.text = `${r.text} ${q}`; } if (r.new) fx('good');
  if (r.text) talk(r.text, r.long); if (r.act) onward(() => {
    if (r.act === 'near') ACTOR.go(V.W / 2, 'near', { run: true }); else if (r.act === 'toy') { G.ball = { x: V.W * .3, z: 60, vx: 30, vz: 0, live: true }; if (!['living', 'garden'].includes(G.room)) room('living'); ACTOR.setAct('jump', { d: .8 }); } else react(r.act === 'love' ? 'adore' : r.act);
  });
}
const any = a => VOICE.pick(a);

// ---- garden watering ----
function pourAt(i) { const S = G.S, r = WORLD.spot.plots?.[i]; if (!SIM.water(S, i)) return; if (r) G.pour = { x: r[0] + r[2] / 2, y: r[1], t: 0 }; fx('water'); buzz(15); changed(); }

// ---- visitors: friends drop by, copy each other and play ----
function knock() {   // once a day somebody turns up by themselves; at first a stranger, who becomes a friend
  const S = G.S, k = SIM.dayKey(S.last); if (here() && !G.guest && !G.sheet && !G.sub && !G.tool && !MOMENTS.busy() && G.room === 'living' && S.tut >= 3 && !S.pet.sick && S.pet.stage !== 'baby' && (S.town?.invite || !SIM.isNight(S.pet, S.last))) { const id = SIM.mayCall(S); if (id && (S.town.invite || Math.random() < .25)) { if (visit(SIM.caller(S, id))) { S.knock = k; save(); } return; } }
  if (S.knock === k || !here() || G.sheet || G.room !== 'living' || MOMENTS.busy() || S.pet.stage === 'baby' || S.pet.sick || S.tut < 3 || SIM.isNight(S.pet, S.last)) return; S.knock = k; let f = any(S.friends); if (!f || S.friends.length < 3) { f = SIM.stranger(S); SIM.addFriend(S, f); SIM.note(S, 'love', `Met ${f.name}. We are best friends now.`); } visit(f);
}

// ---- fetch ----
function fetchBall() {
  const b = G.ball; ACTOR.go(b.x - 6, 'carry', { run: true, d: .2, then: () => {
    if (!G.ball || G.ball.held) return ACTOR.setAct('idle'); const S = G.S, p = S.pet; if (Math.random() > .55 + p.disc / 250 + p.bond / 400) { b.live = false; react('jump', { d: 1 }); G.ball.vx = (Math.random() - .5) * 90; G.ball.vz = 110; fx('bounce'); return; }
    b.carry = true; ACTOR.go(V.W / 2, 'love', { then: null }); A.act = 'carry'; const th = A.then; A.then = () => { b.carry = false; b.live = false; b.x = A.x + (A.x < V.W / 2 + 4 ? 34 : -34); b.z = 0; SIM.play(S, 9, 'fit', 1.2); SIM.wish(S, 'ball'); WORLD.puff('heart', A.x, V.ground - 50, 3); fx('good'); th && th(); react('love'); if (p.energy < 15) talk(BRAIN.say(p, 'sleep')); changed(); };
  } });
}
function ballStep(dt) {
  const b = G.ball; if (!b || b.held) return; if (b.carry) { b.x = A.x + (A.dir || 1) * 9; b.z = 20; return; } b.vz -= 420 * dt; b.z += b.vz * dt; b.x += b.vx * dt;
  if (b.z <= 0) { b.z = 0; if (b.vz < -40) { fx('bounce'); b.vz *= -.62; } else b.vz = 0; b.vx *= b.vz ? .85 : Math.pow(.2, dt); } if (b.x < 8 || b.x > V.W - 8) { b.x = Math.max(8, Math.min(V.W - 8, b.x)); b.vx *= -.75; fx('bounce'); }
  if (b.kick && Math.abs(A.x - b.x) < 14 && A.act === 'jump') { b.kick = false; b.vx = (Math.random() < .5 ? -1 : 1) * 60; b.vz = 130; fx('bounce'); SIM.play(G.S, 2, 'fit', .2); }
}

// ---- time ----
let away = null;
function onEvent(e, a) {
  if (away) { away.push([e, a, G.S.last]); return; } const S = G.S, p = S.pet;
  if (e === 'evolve') return evolve(a, form0 || undefined); if (e === 'die') return passed(); if (e === 'sleep') { if (!G.game) { hush(); fx('sleep'); UI.toast('sleep', `${p.name} went to bed.`); } UI.tray(); return; }
  if (e === 'wake') { fx('wake'); NOOK.rise(a !== null && a < 45 ? 'yawn' : 'stretch'); UI.tray(); if (a !== null && a !== undefined) UI.toast('sleep', a >= 80 ? `${p.name} slept like a log and wakes up full of beans.` : a >= 55 ? `${p.name} slept well.` : a >= 45 ? `${p.name} slept so-so.` : `${p.name} slept badly. A story, darkness and a full tummy help.`); return; } if (G.game || G.cine) return;
  if (e === 'self') { const [k, x] = a.split(':'), n = p.name, T = { toilet: p.stage === 'elder' ? 'Went to the toilet. Took the newspaper.' : 'Went to the toilet, all alone.', wash: 'Had a wash. The bathroom did too.', tidy: 'Cleaned it up. Nothing happened here.', play: `${n} was bored and made up a game.`, snack: k === 'snack' && `${n} was starving and took ${DATA.FOODS[x].name.toLowerCase()} from the fridge.`, medic: k === 'medic' && `${DATA.ILLS[x].name}: ${n} dealt with it alone.`, garden: `${n} watered the garden.`, cook: k === 'cook' && `${n} cooked ${DATA.FOODS[x].name.toLowerCase()}. It is in the fridge, for you both.` }; fx({ toilet: 'flush', wash: 'water', snack: 'eat', cook: 'sizzle', garden: 'water' }[k] || 'good'); UI.toast(k === 'snack' || k === 'cook' ? x : SIM.SKILLS[k].icon, T[k]); if (k === 'play' && !acting()) react('juggle', { d: 3 }); UI.news(); return changed(); }
  if (e === 'well') { UI.toast('good', 'The small ache has passed by itself.'); return changed(); } if (e === 'weak') { fx('sad'); UI.toast('health', `${p.name} is very weak. Food, rest and medicine, now.`); return; } if (e === 'refuge') { UI.tray(); return CARE.fetchHome(); }
  if (e === 'poop') { fx('pop'); onward(() => react('cross')); talk(BRAIN.say(p, 'mess')); } if (e === 'sick') { react('shiver'); talk(p.stage === 'baby' ? 'Buuuh!' : DATA.ILLS[p.ill].say); fx('sad'); UI.toast('medicine', DATA.ILLS[p.ill].look, 'Something is wrong'); UI.tray(); } if (e === 'need') { talk(BRAIN.say(p, { food: 'food', energy: 'sleep', clean: 'wash', fun: 'play', love: 'love' }[a])); fx('alert'); buzz(30); } if (e === 'brat') { react('tantrum'); talk(BRAIN.say(p, 'brat')); askJudge({ brat: true }, 14); }
}
let form0 = null;
function catchUp(first) {
  const S = G.S; const t = now(), gap = t - S.last; if (gap < SIM.MIN) return; if (gap < 4 * SIM.MIN && !first) { form0 = S.pet?.species; SIM.advance(S, t, onEvent); SIM.present(S); if (SIM.newDay(S)) UI.dot(); changed(); return; }
  form0 = S.pet?.species; const st0 = S.pet?.stage; away = []; SIM.advance(S, t, onEvent); const log = away; away = null; SIM.newDay(S); changed(); hush(); noJudge(); if (!S.pet) return;
  if (S.pet.dead) return passed(); if (S.pet.asleep) room('bedroom'); UI.tray(); const grew = log.filter(l => l[0] === 'evolve'), done = () => { if (S.sitter === 'crumb') return CARE.fetchHome(); if (gap > 20 * SIM.MIN) UI.awaySheet(log, gap); if (awake()) { const m = gap > 5 * SIM.HOUR && gap < 20 * SIM.HOUR && Math.random() < .4 && BRAIN.reminisce(S, now()); talk(m ? m.text : BRAIN.hello(S, gap / SIM.HOUR), m ? 6 : 4); if (m) G.memo = { icon: m.icon, t: G.t }; react(S.pet.wary > 1 ? 'shy' : gap > 3 * SIM.HOUR ? 'celebrate' : 'wave'); } };
  if (grew.length) evolve(grew[grew.length - 1][1], form0, st0, done); else done();
}
function evolve(to, from = form0, st0, done) { if (G.game) endGame(true); UI.close(); hush(); noJudge(); const p = G.S.pet, st = DATA.STAGES; G.cine = { k: 'evolve', from, to, fromStage: st0 || st[st.indexOf(p.stage) - 1], t: 0, done }; SND.mode('off'); fx('grow'); buzz(200); chrome(false); save(); }
function passed() { if (G.game) endGame(true); UI.close(); hush(); noJudge(); chrome(false); SND.mode('night'); G.cine = { k: 'stars', t: 0 }; save(true); }
let stock = ''; const changed = () => { G.dirty = true; if (G.S) SIM.settle(G.S); UI.hud(); UI.queue(); const k = JSON.stringify([G.S?.inv, G.S?.seeds]); if (k !== stock) { stock = k; if (G.S?.pet && ['kitchen', 'garden'].includes(G.room) && G.sub !== 'chat') UI.tray(); } };

// ---- rooms and tutorial ----
// Which music suits where you are, the hour and the weather.
function tuneFor() { const t = now(), h = new Date(t).getHours(); return SIM.isNight(G.S.pet || { bed: 22, stage: 'adult' }, t) ? 'night' : SEASON.at(t).winter ? 'feast' : SIM.weather(t).sky === 'rain' ? 'rain' : G.room === 'garden' ? 'garden' : h < 10 ? 'morning' : h >= 18 ? 'evening' : 'day'; }
// Easier to use: bigger words, numbers on the bars, less movement. Applied to the page as classes.
function comfort() { const s = G.S?.set || {}, calm = s.calm ?? matchMedia('(prefers-reduced-motion: reduce)').matches; G.calm = calm; G.big = !!s.big; for (const [k, v] of [['big', s.big], ['calm', calm], ['nums', s.nums]]) document.body.classList.toggle(k, !!v); SND.set(s.sound ?? true, s.music ?? true, s.vs ?? 1, s.vm ?? 1); }
// Games open and close in squares.
const ROOMS5 = ['living', 'kitchen', 'bath', 'bedroom', 'garden'];
function change() { if (G.calm || !G.S || G.cine || !cv.width) return; const c = G.change?.old || HD.make(); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); G.change = { old: c, t: 0 }; }
function drawChange(dt) {
  const c = G.change; if (!c) return; if (G.cine) { G.change = null; return; } const k = Math.min(1, c.t / .42), W = cv.width, H = cv.height; c.t += dt; if (k >= 1) { G.change = null; return; }
  const n = 16; for (let j = 0; j * n < H; j++) for (let i = 0; i * n < W; i++) { const s = Math.max(0, Math.min(n, n * (1.6 - k * 2.2 - (i * n / W + j * n / H) * .3 + .3))) | 0, o = (n - s) >> 1; if (s) cx.drawImage(c.old, i * n + o, j * n + o, s, s, i * n + o, j * n + o, s, s); }
}
// What it is busy with, so a change of room only pauses it.
const carryOn = () => acting() && !A.held && !A.z && A.tx === null && !['sing', 'potty', 'scribble', 'splash', 'carry', 'held', 'run', 'walk', 'tramp', 'bounce', 'ride'].includes(A.act) ? { act: A.act, d: Math.max(.6, A.d - A.t), then: A.then, busy: A.busy } : null;
// The room buttons: it runs out of one side first, then in from the other.
function goRoom(r) {
  if (G.leave) { const l = G.leave; G.leave = null; ACTOR.setAct('idle'); return r === G.room ? ACTOR.go(V.W / 2, 'look', { run: true, fast: 1.7 }) : room(r, l.keep); } if (r === G.room || !here() || MOMENTS.hidden() || A.held || !G.S.pet) return room(r);
  const keep = MOMENTS.busy() ? null : carryOn(); if (MOMENTS.busy()) MOMENTS.cancel(); if (!keep) { hush(); noJudge(); } fx('tap'); G.leave = { r, keep, dir: ROOMS5.indexOf(r) > ROOMS5.indexOf(G.room) ? 1 : -1, t: 0 }; A.z = A.vz = A.vx = 0; ACTOR.setAct('run', { d: 99, busy: true }); UI.nav(r);
}
function leaving(dt) {
  const l = G.leave; if (!l) return false; l.t += dt; if (!here()) { G.leave = null; return false; } A.act = 'run'; A.tx = null; A.t += dt * 1.6; A.dir = l.dir; A.x += l.dir * Math.min(1, l.t * 6) * 270 * dt; if (A.x > -16 && A.x < V.W + 16 && l.t < .8) return true;
  G.leave = null; ACTOR.setAct('idle'); room(l.r, l.keep); return true;
}
function room(r, keep) { if (G.room !== r) { const was = G.room; G.leave = null; G.room = r; G.tool = null; G.feather = null; G.bubbles = []; if (G.ball) { G.ball.carry = false; if (A.act === 'carry') ACTOR.setAct('idle'); } WORLD.clearFx(); if (!MOMENTS.hidden()) { const left = ROOMS5.indexOf(r) > ROOMS5.indexOf(was), mid = V.W / 2 + (left ? -12 : 12), on = here() && !MOMENTS.busy() ? keep || carryOn() : null; if (MOMENTS.busy()) MOMENTS.cancel(); MOMENTS.hold(12); G.enterT = G.t;
    if (here()) {   // always in from the side; whatever it was in the middle of, it picks up again in here
      A.z = A.vz = A.vx = 0; A.x = left ? -14 : V.W + 14; if (on) ACTOR.go(mid, on.act, { run: true, fast: 1.7, busy: on.busy, d: on.d, then: on.then });
      else { hush(); noJudge(); const w = any(['look', 'wave', 'stretch', 'idle', G.S.pet.stage === 'baby' ? 'topple' : 'jump', 'spin'].filter(k => k !== G.came)); G.came = w; ACTOR.go(mid, w, { run: true, fast: 1.7, d: w === 'jump' ? .59 : 0 }); }
    } else A.x = V.W / 2; } if (keep === undefined) fx('tap'); } SND.mode(tuneFor()); UI.nav(); UI.tray(); coach('room'); }
let coachN = 0; function coachT(dt) { if ((coachN -= dt) < 0) { coachN = .5; if (G.S.first && !G.S.first.bath && G.S.tut >= 3 && G.S.pet) coach(); } }
function coach(e) {
  const S = G.S, p = S.pet, h = $('#hint'); if (!p || p.dead) { h.hidden = true; return; } if (S.tut === 0 && e === 'stroke') { S.tut = 1; fx('good'); } if (S.tut === 1 && e === 'feed') S.tut = 2; if (S.tut === 2 && e === 'game') S.tut = 3;
  const m = S.trip ? null : [`Stroke ${p.name} to say hello`, G.room === 'kitchen' ? 'Drag some food over, or just tap it' : `${p.name} is hungry. Open the kitchen`, 'Play a game together in the living room'][S.tut] || START.hint(); h.hidden = !m || !!G.game || !!G.cine; if (m) h.textContent = m;
}
const chrome = on => { for (const s of ['#hud', '#foot']) $(s).hidden = !on; if (!on) $('#hint').hidden = true; else coach(); resize(); };

// ---- minigames ----
function play(id) {
  const S = G.S, p = S.pet; if (!awake()) return; MOMENTS.cancel(); if (p.sick && !SIM.mild(p)) return UI.toast('medicine', `${p.name} is too poorly to play.`); if (p.energy < 8) { UI.close(); react('yawn'); return talk(BRAIN.say(p, 'sleep')); }
  change(); UI.close(); hush(); noJudge(); WORLD.clearFx(); chrome(false); SND.mode('game'); $('#score').hidden = false; $('#quit').textContent = id === 'town' ? 'Home' : 'Quit'; G.gameId = id;
  const body = {}; G.game = GAMES.make[id]({ S, seek: id === 'town' && G.seek, end: () => { if (!G.ending) G.ending = { t: .85, g: G.game }; }, shake: (n = 1) => { G.shake = G.calm ? 0 : .28 * n; }, fx, buzz, puffs: k => WORLD.puff(k, V.W / 2, V.ground - 60, 5), back: (r, t) => { G.sky = WORLD.room(cx, r, S, now(), t); }, sky: gameSky, pet: (pose, x, y, at = x) => stamp(ART.pet(p.species, p.g, ACTOR.flow(body, { stage: p.stage, hat: SIM.outfit(S), wag: G.t * 5, ...pose }, at, -y, pose.act)), x, y) }); resize();
}
function gameSky(k, t, cam) { const c = [['#62b4ee', '#d2f0f7'], ['#5a5cb0', '#fb9a6b'], ['#121230', '#3a2f6e']], i = Math.min(1, k * 2 | 0), f = k * 2 - i, a = WORLD.mix(c[i][0], c[i + 1][0], f), b = WORLD.mix(c[i][1], c[i + 1][1], f); cx.fillStyle = WORLD.fade(cx, 0, V.H, a, b); cx.fillRect(0, 0, V.W, V.H); if (k > .5) { cx.fillStyle = '#fff6c8'; for (let j = 0; j < 60; j++) { cx.beginPath(); cx.arc(SIM.hash01('a' + j) * V.W, (SIM.hash01('b' + j) * V.H + cam * .1) % V.H, .25 + SIM.hash01('c' + j) * .5, 0, 7); cx.fill(); } } }
function endGame(quit) {
  G.ending = null; G.shake = 0;
  const g = G.game, id = G.gameId, S = G.S; if (!g) return; change(); G.game = null; $('#score').hidden = true; WORLD.clearFx(); const alivePet = alive(); chrome(alivePet); room(G.room); ACTOR.setAct('idle'); if (id === 'town') { UI.close(true); changed(); UI.tray(); save(); return TOWN.home(g); } if (id === 'walk') { SIM.endWalk(S, g.place, g.end); changed(); save(); return UI.walked(g); } if (quit && !g.score) return; const sc = g.score, won = SIM.earn(S, GAMES.pay[id](sc)), coins = won.c, best = S.best[id] || 0; S.best[id] = Math.max(best, sc); const fresh3 = SIM.star(S, id, best, sc); S.count.games++;
  if (alivePet) { SIM.play(S, 14 + Math.min(16, coins * .4), DATA.GAMES[id][1], 1.5 + Math.min(4, coins / 10)); SIM.wish(S, 'game'); } if (id === 'catch' && sc >= 50) SIM.award(S, 'catch50'); if (id === 'hop' && sc >= 100) SIM.award(S, 'hop100'); if (id === 'beat' && sc >= 80) SIM.award(S, 'beat'); if (id === 'echo' && sc >= 8) SIM.award(S, 'echo8'); coach('game'); changed(); if (!quit) { fx(sc > best ? 'win' : 'coin'); UI.gameOver(id, sc, best, coins, won.full, fresh3); }
}

// ---- touch ----
const pt = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / G.px, (e.clientY - r.top) / G.px]; };
const onPet = (x, y) => Math.abs(x - A.x) < 24 && y > Math.max(V.ground - 64 - A.z, (G.petTop || 0) - 6) && y < V.ground + 6, inR = (r, x, y) => r && x > r[0] && x < r[0] + r[2] && y > r[1] && y < r[1] + r[3];
let D = null;
cv.addEventListener('pointerdown', e => {
  SND.boot(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ } const [x, y] = pt(e), S = G.S; G.ptr = [x, y]; G.ptrT = G.t; if (G.game) return G.ending || G.game.down?.(x, y); if (G.cine?.k === 'show') return CALL.clap(x, y); if (G.cine?.k === 'first') return FIRST.down(x, y); if (G.cine || !S) return UI.tap(x, y);
  if (S.egg) { D = { k: 'egg' }; return warm(4); }
  D = { k: 'none', x, y, t: G.t, px: x, py: y, m: 0, vx: 0, vy: 0 };
  if (!alive() || (UI.settling() && !G.tool)) { D = null; return; } const p = S.pet;
  if (CARE.tap(x, y) || FIRST.tap(x, y) || CALL.tap(x, y) || SAGA.tap(x, y) || AGES.tap(x, y) || MEAL.tap(x, y) || GUEST.tap(x, y) || MATE.tap(x, y) || wipe(x, y)) { D = null; return; }
  if (here() && MOMENTS.tap(x, y, !MOMENTS.hidden() && onPet(x, y))) { D = null; return; }
  const plop = p.poops.findIndex((q, i) => Math.abs(poopX(q, i) - x) < 12 && Math.abs(V.ground + 4 - y) < 16); if (plop >= 0) { SIM.cleanMess(S, plop); fx('pop'); buzz(15); WORLD.puff('spark', x, y, 6); D = null; if (here() && !acting()) react('love', { d: .8 }); return changed(); }
  if (G.tool === 'sponge' || G.tool === 'shower' || G.tool === 'brush') { D.k = 'tool'; return; }
  if (G.ball && S.use.toy === 'ball' && ['living', 'garden'].includes(G.room) && Math.hypot(G.ball.x - x, V.ground - 6 - G.ball.z - y) < 14) { D.k = 'ball'; G.ball.held = true; G.ball.carry = false; return; }
  if (G.tool === 'toy' && S.use.toy === 'wand') { D.k = 'wand'; G.feather = [x, y]; return; }
  if (awake() && !MOMENTS.hidden() && onPet(x, y)) { D.k = 'pet'; return; }
  if (p.asleep && G.room === 'bedroom' && G.dream && inR(WORLD.spot.dream, x, y)) { D = null; fx('tap'); UI.toast('sleep', `Dreaming: ${G.dream.d.text}`); return; }
  if (p.asleep && G.room === 'bedroom' && inR(WORLD.spot.bed, x, y)) { D.k = 'bed'; return; }
});
cv.addEventListener('pointermove', e => {
  const [x, y] = pt(e); if (e.pointerType === 'mouse' && !e.buttons && !G.game) return; if (G.cine?.k === 'first') return FIRST.move(x, y); G.ptr = [x, y]; G.ptrT = G.t; if (G.game) return (e.buttons || e.pointerType !== 'mouse') && G.game.move?.(x, y); if (!D) return; const S = G.S, p = S.pet, dx = x - D.px, dy = y - D.py, d = Math.hypot(dx, dy); D.px = x; D.py = y; D.m += d; D.vx = D.vx * .6 + dx * .4 * 60; D.vy = D.vy * .6 + dy * .4 * 60;
  if (D.k === 'egg') { if ((D.w = (D.w || 0) + (d || 1)) > 14) { D.w = 0; warm(1.5); } return; }
  if (D.k === 'ball') { G.ball.x = Math.max(6, Math.min(V.W - 6, x)); G.ball.z = Math.max(0, V.ground - 6 - y); return; }
  if (D.k === 'wand') { G.feather = [x, y]; return; }
  if (D.k === 'tool' && awake() && onPet(x, y)) { D.s = (D.s || 0) + d; if (D.s > 7) { D.s = 0; const t = G.tool; if (t === 'sponge') { SIM.scrub(S, 5); fx('scrub'); WORLD.puff('bub', x, y, 1); } else if (t === 'brush') { SIM.brush(S, 1.6); fx('scrub'); WORLD.puff('spark', x, y, 1); } if (A.act !== 'bath') { if (!acting()) react('bath', { d: 1 }); if (Math.random() < .15) talk(BRAIN.say(p, 'bubble')); } else A.t = 0; changed(); } return; }
  if (D.k === 'pet') {
    if (A.held) { A.x = Math.max(20, Math.min(V.W - 20, x)); A.z = Math.max(0, V.ground - 30 - y); return; } if (A.z) return;
    if (D.m > 7 && !D.lift) { D.stroke = (D.stroke || 0) + d; if (D.stroke > 11) { D.stroke = 0; SIM.stroke(S); D.n = (D.n || 0) + 1; MOMENTS.rub(x, y); if (!A.busy || A.act === 'love') react(D.n > 14 ? 'adore' : 'love', { d: 1 }); if (D.n % 3 === 1) { WORLD.puff('heart', x, y - 8, 1); fx('purr'); buzz(8); } if (D.n === 4) coach('stroke'); if (D.n === 16) talk(p.stage === 'baby' ? 'Prrrr.' : any(['Mmm. Do not stop.', 'Right there.', 'Purrrr.'])); changed(); } }
  }
});
const up = () => {
  if (G.cine?.k === 'first') return FIRST.up();
  if (G.game) return G.game.up?.(); if (!D) return; const d = D, S = G.S; D = null; G.feather = null; if (!S.pet) return; const p = S.pet;
  if (d.k === 'ball') { Object.assign(G.ball, { held: false, vx: Math.max(-260, Math.min(260, d.vx)), vz: Math.max(-60, Math.min(260, -d.vy)), live: true }); fx('throw'); if (awake() && !A.held) setTimeout(() => G.ball && !G.ball.held && here() && (p.energy < 10 ? talk(BRAIN.say(p, 'sleep')) : A.act === 'carry' || !acting() ? fetchBall() : 0), 350); return; }
  if (A.held) { MOMENTS.cancel(); A.held = false; Object.assign(A, { vx: Math.max(-150, Math.min(150, d.vx * .6)), vz: Math.max(0, Math.min(190, -d.vy * .6)), act: 'catchUp', t: 0 }); if (!A.z && !A.vz) land(0); return; }
  if (d.k === 'pet' && d.m < 7) { if (MOMENTS.busy()) return SND.voice(p, 'happy', 2); A.poke = performance.now(); if (MOMENTS.knock(d.x, d.y)) return changed(); if (acting()) WORLD.puff('heart', d.x, d.y - 8, 1); else react('giggle'); SND.voice(p, 'happy', 3); buzz(15); SIM.stroke(S, .7); if (Math.random() < .3) talk(any(['Hee hee!', 'Boop!', p.stage === 'teen' ? 'Oi.' : 'Tickles!'])); return changed(); }
  if (d.k === 'bed') return p.asleep && talk(any(['Zzz...', 'Mmf... five more...', 'Zzz... soup...']), 2);
  if (d.m < 8 && d.k === 'none') UI.tap(d.x, d.y);
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
function land(v) { const p = G.S.pet; if (v > 120) { react('dizzy'); fx('hit'); buzz(40); WORLD.puff('spark', A.x, V.ground - 50, 5); if (p.g.brave < 40) talk(p.stage === 'baby' ? 'Wuh!' : 'Put me down gently next time!'); } else if (v === 0 && A.act === 'catchUp') { react('giggle'); fx('bounce'); } else fx('bounce'); }
const poopX = (q, i) => 16 + (q * .37 + i * 31) % (V.W - 32);
function warm(n) { const e = G.S.egg; if (!e || e.done) return; e.warmth = Math.min(100, e.warmth + n); if (Math.random() < .3 || n > 3) { fx(e.warmth > 45 ? 'crack' : 'purr'); buzz(12); WORLD.puff(e.warmth > 60 ? 'spark' : 'heart', V.W / 2, V.ground - 40, 1, { w: 30 }); } G.eggT = 1; if (e.warmth >= 100) { e.done = 1; fx('grow'); buzz(150); G.cine = { k: 'hatch', t: 0 }; chrome(false); } }

// ---- drawing ----
function stamp(r, x, y, rot = 0, squash) { const c = r.cv.canvas ? r.cv.canvas() : r.cv; if (!rot) { cx.drawImage(c, x - 40, y - ART.GROUND); return; } const h = r.top === undefined ? 22 : Math.min(22, Math.round((ART.GROUND - r.top) / 2)); cx.save(); cx.translate(x, y - h); cx.rotate(rot * Math.PI / 2); cx.drawImage(c, -40, h - ART.GROUND); cx.restore(); }
const shadow = (x, y, w) => WORLD.shade(cx, x, y + .6, w * 1.12, .26);
function drawScene(dt) {
  const S = G.S, T = now(), p = S.pet, sky = WORLD.room(cx, G.room, S, T, G.t); scrawl(); CALL.back(); FIRST.under(); SAGA.under(); AGES.back(); TOUCH.paint(false, dt);
  if (p) p.poops.forEach((q, i) => { const X = poopX(q, i); shadow(X, V.ground + 11, 7); cx.drawImage(ART.icon('poop'), X - 9 | 0, V.ground - 5); });
  GUEST.draw(); MATE.draw();
  if (S.egg) { G.eggT = Math.max(0, (G.eggT || 0) - dt); const w = S.egg.warmth; shadow(V.W / 2, V.ground + 1, 15); cx.drawImage(ART.egg(S.egg.g, G.eggT > 0 || w > 70 ? G.t * 22 : Math.sin(G.t * .8) > .8 ? G.t * 16 : 0, Math.max(0, (w - 40) / 60)).canvas(), V.W / 2 - 40 | 0, V.ground - ART.GROUND); }
  else if (p.asleep) { if (G.room === 'bedroom') { if (!NOOK.sleep()) G.dream = null; else if ((G.zz = (G.zz || 0) - dt) < 0) { G.zz = 1.3; WORLD.puff('z', 58, WORLD.bedY() - 40, 1, { vx: 10, vy: -12, d: 2.4 }); } if (NOOK.deep() && (!G.dream || G.t - G.dream.at > 9)) G.dream = { d: BRAIN.dream(S), at: G.t }; } }
  else if (MOMENTS.hidden()) { G.petX = V.W / 2; G.petTop = V.ground - 40; MOMENTS.paint(); }
  else if (!gone() && !p.dead) {
    const o = ACTOR.pose(p, D || G.t - (G.ptrT || -9) < 1.2 ? G.ptr : null); o.hat = SIM.outfit(S); o.shades = AGES.shades(); const y = V.ground - (o.z || 0) - A.z, x = A.x + (o.ox || 0), hi = Math.min(1, ((o.z || 0) + A.z) / 80); if (A.act !== 'tramp') shadow(x, V.ground + 1, (p.stage === 'baby' ? 9 : p.stage === 'child' ? 13 : 16) * (1 - hi * .5));
    G.petTop = y - ART.GROUND + (stamp(G.spr = ART.pet(p.species, p.g, o), x, y, o.rot), G.spr.top); G.petX = x;
    if (G.eatIcon && A.act === 'eat') { const k = Math.min(3, A.t * 2 | 0), h = 18 - k * 5; if (h > 3) cx.drawImage(ART.icon(G.eatIcon), 0, 18 - h, 18, h, x - 9 | 0, y - 26 + 18 - h | 0, 18, h); }
  }
  TOUCH.paint(true, dt); MATE.draw(true);
  GUEST.over();
  if (A.act === 'juggle' && here()) for (let i = 0; i < 3; i++) { const q = A.t * 1.1 + i / 3, k = q % 1; cx.drawImage(ART.icon(['apple', 'berry', 'corn'][i]), 1, 1, 16, 16, A.x - 18 + k * 26 | 0, V.ground - 44 - Math.sin(k * Math.PI) * 26 | 0, 11, 11); }
  if (A.act === 'read' && here()) { const X = Math.round(A.x), Y = V.ground - 14; cx.fillStyle = '#2a1a38'; cx.fillRect(X - 10, Y - 1, 20, 12); cx.fillStyle = '#e0605e'; cx.fillRect(X - 9, Y, 18, 10); cx.fillStyle = '#b8403f'; cx.fillRect(X - 1, Y, 2, 10); cx.fillStyle = '#ffd84a'; cx.fillRect(X + 3, Y + 3, 3, 3); }
  if (G.memo) { const q = G.t - G.memo.t; if (q > 5.5 || !here()) G.memo = null; else { const X = Math.max(4, Math.min(V.W - 30, A.x + 20)) | 0, y = V.ground - 84 - Math.min(1, q * 3) * 4 + Math.sin(q * 2) * 1.5 | 0; WORLD.tag(cx, X, y, '#fff3dc', true); cx.drawImage(ART.icon(G.memo.icon), X + 3, y + 3); } }
  if (here() && A.act === 'sweep' && !A.held) { const X = A.x + Math.sin(A.t * 7) * 5 + (Math.floor(A.t * .6) % 2 ? 12 : -14) | 0, y = V.ground; cx.fillStyle = '#2a1a38'; cx.fillRect(X, y - 31, 4, 26); cx.fillRect(X - 4, y - 7, 12, 9); cx.fillStyle = '#c07a4a'; cx.fillRect(X + 1, y - 30, 2, 24); cx.fillStyle = '#f3b13f'; cx.fillRect(X - 3, y - 6, 10, 7); cx.fillStyle = '#c98a2c'; cx.fillRect(X - 1, y - 3, 1, 4); cx.fillRect(X + 3, y - 3, 1, 4); }
  MEAL.draw(dt); AGES.front(); CALL.draw(); FIRST.draw(); SAGA.draw(); CARE.draw(); waiting(); PARTY.draw(); if (!MOMENTS.hidden() && here()) MOMENTS.draw();
  if (G.star !== undefined && G.star < .8 && G.room === 'bedroom' && WORLD.spot.window) { G.star += dt; const [a, b, w] = WORLD.spot.window; for (let i = 0; i < 7; i++) { const q = G.star - i * .02; if (q < 0) continue; cx.globalAlpha = 1 - i / 7; cx.fillStyle = '#fff6c8'; cx.fillRect(a + w * (.9 - q * .95) | 0, b + 8 + q * 20 | 0, 2, 2); } cx.globalAlpha = 1; }
  const b = G.ball; if (b && p && !S.trip && ['living', 'garden'].includes(G.room) && S.use.toy === 'ball') { shadow(b.x, V.ground + 5, 5); cx.save(); cx.translate(Math.round(b.x), Math.round(V.ground - 4 - b.z)); cx.rotate(Math.round(b.x / 8) * Math.PI / 2); cx.drawImage(ART.icon('ball'), -9, -9); cx.restore(); }
  for (const q of G.bubbles) { q.t += dt; q.y -= 9 * dt; q.x += Math.sin(q.t * 2 + q.s) * 12 * dt; cx.drawImage(WORLD.pb('bubble', 16, 16, B => { B.e(7.5, 7.5, 6, 6, ART.C.blue, { tone: 4 }); const i = B.part; B.e(7.5, 7.5, 4.6, 4.6, ART.C.blue, { on: i, tone: 5 }); B.box(4, 4, 2, 2, ART.C.white[4]); }), q.x - 8 | 0, q.y - 8 | 0); if (here() && Math.abs(q.x - A.x) < 26 && q.y > V.ground - 92 && q.y < V.ground - 40 && !A.busy) { react('jump', { d: .59 }); q.pop = G.t + .3; } if (q.pop && G.t > q.pop) { q.t = 99; WORLD.puff('bub', q.x, q.y, 4); fx('pop'); SIM.play(S, 2.5, 'charm', .2); } } G.bubbles = G.bubbles.filter(q => q.t < 9 && q.y > V.top);
  if (G.feather && awake()) { const [X, Y] = G.feather; cx.drawImage(WORLD.pb('feather', 20, 24, B => { B.e(9, 9, 4, 7, ART.C.purple, { rot: .4 }); B.e(13, 15, 3, 5, ART.C.pink, { rot: -.4 }); }), X - 10 | 0, Y - 18 | 0); if (acting()) { /* it finishes what it is doing first */ } else if (Math.abs(X - A.x) > 14) { if (A.act !== 'run' || Math.abs(A.tx - X) > 10) ACTOR.go(X, 'jump', { run: true, d: .59 }); } else if (A.act !== 'jump') { react('jump', { d: .59 }); SIM.play(S, 2.2, 'fit', .25); changed(); } }
  if (D?.k === 'tool' && G.ptr && ['sponge', 'shower', 'brush'].includes(G.tool)) { const [X, Y] = G.ptr; cx.drawImage(ART.icon(G.tool), X - 9 | 0, Y - 9 | 0); if (G.tool === 'shower') { WORLD.puff('drop', X, Y + 10, 2, { w: 22, vy: 110, vx: 6, d: .45 }); if (awake() && Math.abs(X - A.x) < 26 && Y < V.ground) { if ((D.w = (D.w || 0) + dt) > .12) { D.w = 0; fx('water'); if (A.act !== 'bath') acting() || react('bath', { d: 1 }); else A.t = 0; if (SIM.rinse(S, 7)) { START.washed(); fx('good'); react('celebrate'); WORLD.puff('spark', A.x, V.ground - 40, 14, { w: 40, h: 40 }); } changed(); } } } }
  if (G.pour) { const q = G.pour; q.t += dt; cx.save(); cx.translate(q.x + 10 | 0, q.y - 14); cx.scale(-1, 1); cx.rotate(Math.min(.55, q.t * 2)); cx.drawImage(ART.icon('water'), -9, -9); cx.restore(); if (q.t > .25) WORLD.puff('drop', q.x - 3, q.y - 4, 1, { vy: 55, vx: 5, d: .4, w: 8 }); if (q.t > 1.4) G.pour = null; }
  if (p && !p.asleep) NOOK.up(); WORLD.particles(cx, dt); WORLD.light(cx, G.room, S, sky, G.t);
  if (p?.asleep && G.room === 'bedroom' && G.dream && G.t - G.dream.at < 7) WORLD.dreamCloud(cx, S, G.dream.d, G.t - G.dream.at);
}
function drawCine(dt) {
  const c = G.cine, S = G.S; c.t += dt; const mid = V.top + (V.bottom - V.top) * .62 | 0;
  if (c.k === 'title') {
    // A sunny hill, everybody waving, and the name in big letters. Each time the cast is a different one.
    const W = V.W, H = V.H, rim = G.sheet ? document.querySelector('#sheet').offsetHeight / innerHeight : .4, Y = Math.round(H * (1 - Math.min(.74, rim))) - 30, low = Y < 75, P2 = WORLD.pb, C = ART.C, hill = (y, a, q, p, col) => WORLD.curve(cx, 0, W, H, i => y + Math.sin(i * q + p) * a, WORLD.fade(cx, y - a, y + 40, WORLD.lt(col, .3), col));
    WORLD.sky(cx, 0, 0, W, H, new Date(2026, 5, 1).setHours(11, 0), G.t, V.top, { sky: 'clear', season: 'summer' }); hill(Y - 34, 8, .04, 1, '#a5dcc0'); hill(Y - 18, 7, .05, 3, '#8fd08a'); hill(Y - 4, 3, .03, 2, '#8ad162'); 
    for (let i = 0; i < 22; i++) { const X = SIM.hash01('tx' + i) * W | 0, y = Y + 6 + SIM.hash01('ty' + i) * (H - Y) | 0, sw = Math.round(Math.sin(G.t * 1.6 + i)); cx.strokeStyle = '#5fa84a'; cx.lineWidth = .7; cx.beginPath(); cx.moveTo(X, y + 4); cx.quadraticCurveTo(X, y + 1, X + sw * .6, y - 1); cx.stroke(); cx.fillStyle = ['#fff', '#ffd84a', '#ff9ec0', '#c9a5ff'][i % 4]; for (let k = 0; k < 5; k++) { cx.beginPath(); cx.arc(X + sw * .6 + Math.cos(k * 1.257) * 1.3, y - 1.6 + Math.sin(k * 1.257) * 1.3, .95, 0, 7); cx.fill(); } cx.fillStyle = '#ffb53a'; cx.beginPath(); cx.arc(X + sw * .6, y - 1.6, .8, 0, 7); cx.fill(); }
    const cast = low ? [['blip', 7, .12, 24], ['bibi', 1, .36, 24], ['blip', 4, .64, 24], ['grub', 9, .87, 24]] : [['bunbolt', 7, .18, 2], ['drakko', 1, .82, 2], ['hootle', 4, .33, 14], ['petalyn', 9, .68, 13], ['mewsy', 5, .5, 24]], o = c.o ??= Math.random() * 12 | 0;
    cast.forEach(([sp, co, u, dy], i) => { const g = { coat: (co + o) % 12, accent: (co + 4) % 12, pattern: (co + i) % 5, eye: i % 6, size: 1, pitch: 5, id: i + 1 }, j = Math.max(0, Math.sin(G.t * 3.2 - i * 1.1)) * 7, X = W * u, y = Y + dy, hop = Math.sin(G.t * .5 + i * 2) > .2; WORLD.shade(cx, X, y, 15, .2); stamp(ART.pet(sp, g, { eye: hop ? 'happy' : 'open', mouth: hop ? 'open' : 'smile', arms: hop ? (i % 2 ? 'up' : 'wave') : 'down', dir: (.5 - u) * .8, wag: G.t * 6, flap: G.t * 8 }), X, y - (hop ? j : 0)); });
    const T = [...'BLIPKIN'], K = [C.red, C.orange, C.yellow, C.leaf, C.teal, C.blue, C.purple], ty = Math.round(Math.max(V.top * .3 + 26, Y * .24)); let z = 38; cx.textAlign = 'left'; cx.lineJoin = 'round'; const face = () => cx.font = `700 ${z}px Blipkin, sans-serif`, wide = () => T.reduce((a, l) => a + cx.measureText(l).width, 0); face(); while (z > 20 && wide() > W - 14) { z--; face(); }
    for (const pass of [0, 1, 2]) { let X = (W - wide()) / 2; T.forEach((l, i) => { const e = Math.min(1, Math.max(0, c.t * 2.2 - i * .13)), y = ty + z * .36 - (1 - e) * 80 + Math.sin(G.t * 2 - i * .6) * 1.6; if (!pass) { cx.strokeStyle = cx.fillStyle = '#4a2f5e'; cx.lineWidth = 8.5; cx.strokeText(l, X, y + 1.6); } else if (pass === 1) { cx.strokeStyle = '#ffffff'; cx.lineWidth = 5; cx.strokeText(l, X, y); } else { const g = cx.createLinearGradient(0, y - z * .72, 0, y); g.addColorStop(0, ART.str(K[i][4])); g.addColorStop(.5, ART.str(K[i][3])); g.addColorStop(1, ART.str(K[i][2])); cx.fillStyle = g; cx.fillText(l, X, y); } X += cx.measureText(l).width; }); }
    WORLD.particles(cx, dt); return;
  }
  if (c.k === 'show') return CALL.cine(c, dt); if (c.k === 'first') return FIRST.cine(c, dt);
  if (c.k === 'stars') {
    if (AGES.hill(c)) { WORLD.particles(cx, dt); return; }
    const at = new Date(2026, 6, 1, 1).getTime(); WORLD.sky(cx, 0, 0, V.W, V.H, at, G.t); const p = S.pet, y = V.H * .62 - Math.min(1, c.t / 6) * 40; WORLD.curve(cx, 0, V.W, V.H, i => V.H * .74 + Math.sin(i * .05) * 7, '#1d2748');
    if (p) { cx.globalAlpha = .86; stamp(ART.pet(p.species, p.g, { eye: 'happy', mouth: 'smile', stage: p.stage, hat: 'halo', wag: G.t * 2 }), V.W / 2, y + Math.sin(G.t) * 3); cx.globalAlpha = 1; if (Math.random() < .08) WORLD.puff('spark', V.W / 2, y - 20, 1, { w: 60, h: 50, vy: -8 }); } WORLD.particles(cx, dt); if (c.t > 2.6 && !c.shown) { c.shown = 1; UI.farewell(); } return;
  }
  const k = c.k === 'hatch', g = k ? S.egg?.g || S.pet.g : S.pet.g, D1 = k ? 1.6 : 2.8; cx.fillStyle = '#c9a5ff'; cx.fillRect(0, 0, V.W, V.H); cx.save(); cx.translate(V.W / 2, mid - 26); for (let i = 0; i < 12; i++) { cx.rotate(Math.PI / 6); cx.fillStyle = i & 1 ? '#ffc9dd' : '#ffe3b8'; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(300, -40 + Math.sin(G.t) * 6); cx.lineTo(300, 40); cx.fill(); } cx.restore();
  const sil = r => { const s = r.canvas(), t = HD.make(); t.width = s.width; t.height = s.height; const x = t.getContext('2d'); x.drawImage(s, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#9a6cc4'; x.fillRect(0, 0, 99, 99); return t; };
  if (c.t < D1) { const f = G.calm ? c.t < D1 * .6 : Math.sin(c.t * c.t * 7) > 0, a = () => k ? ART.egg(g, G.t * 30, 1) : ART.pet(c.from, g, { stage: c.fromStage }).cv, b = () => ART.pet(k ? 'blip' : c.to, g, {}).cv; const s = f || c.t < .5 ? a() : b(); cx.drawImage(c.t < .4 ? s.canvas() : sil(s), V.W / 2 - 40 | 0, mid - ART.GROUND); if (Math.random() < .3) WORLD.puff('spark', V.W / 2, mid - 30, 1, { w: 80, h: 70, vy: -30 }); }
  else { if (!c.boom) { c.boom = 1; WORLD.puff('sq', V.W / 2, mid - 50, 70, { g: 90, vy: -90, vx: 150, d: 2.4, w: 40 }); fx('win'); if (k) UI.nameIt(); else setTimeout(() => UI.evolved(c), 900); } const st = k ? 'baby' : S.pet.stage, j = Math.abs(Math.sin(c.t * 5)) * 8; shadow(V.W / 2, mid + 1, 16); stamp(ART.pet(k ? 'blip' : c.to, g, { eye: 'happy', mouth: 'open', arms: 'up', wag: G.t * 6, stage: st, flap: G.t * 10 }), V.W / 2, mid - j); if (c.t < D1 + .18 && !G.calm) { cx.fillStyle = '#fff'; cx.fillRect(0, 0, V.W, V.H); } }
  WORLD.particles(cx, dt);
}
function frame(ms) {
  requestAnimationFrame(frame); if (ms > G.last && ms - G.last < (!D && !G.game && !G.cine && (G.S?.pet?.asleep || G.sheet || G.t - Math.max(G.ptrT || 0, G.roomT || 0) > 25) ? 30 : 10)) return;   // saves the battery: half speed at night, behind a panel or when nobody has touched it for a while, never above 90 a second
  const gapMs = ms - G.last, dt = Math.min(.05, gapMs / 1000 || 0); G.last = ms; if (document.hidden || !G.scale) return; G.t += dt; if (!G.S?.pet?.asleep) cx.setTransform(1, 0, 0, 1, 0, 0); const S = G.S; START.step();
  if (!S || G.cine) drawCineSafe(dt); else if (G.game) { if (G.ending) { if ((G.ending.t -= dt) < 0) endGame(); } else G.game.update(dt); if (G.game) { if ((G.shake = Math.max(0, (G.shake || 0) - dt)) > 0) cx.translate(Math.round((Math.random() - .5) * 22 * G.shake), Math.round((Math.random() - .5) * 16 * G.shake)); G.game.draw(cx, G.t); cx.setTransform(1, 0, 0, 1, 0, 0); WORLD.particles(cx, dt); const b = $('#score b'); if (b.textContent !== '' + G.game.score) b.textContent = G.game.score; drawChange(dt); } }
  else {
    if (now() - S.last >= SIM.MIN) catchUp(); if (G.S.pet?.dead && !G.cine) passed(); if (S.pet && !S.pet.asleep && !gone() && !G.cine) { if (D?.k === 'pet' && !A.held && !D.lift && D.m < 6 && G.t - D.t > .38) { D.lift = 1; A.held = true; ACTOR.setAct('held', { d: 99 }); fx('throw'); buzz(25); } if (!MOMENTS.hidden() && !leaving(dt)) ACTOR.update(dt, S.pet, { next: nextAct, land }); } MOMENTS.step(dt); PARTY.step(dt); coachT(dt); AGES.ready(); if (S.trip && SIM.tripCard(S) && G.cardFor !== S.trip.from) { G.cardFor = S.trip.from; UI.toast('trip', `${S.pet.name} needs your advice.`, 'A postcard!'); fx('wake'); UI.tray(); } if (G.song && A.act !== 'sing') { G.song = null; SND.stopSong(); } ballStep(dt); GUEST.step(dt); MATE.step(dt); CALL.step(dt); FIRST.step(dt); CARE.step(dt); SAGA.step(dt); if ((G.knockT = (G.knockT || 25) - dt) < 0) { G.knockT = 20; knock(); } if (!G.cine) { drawScene(dt); drawChange(dt); }
    const b = $('#bubble'); if (G.bub) { if (G.t > G.bub) hush(); else { const bedd = S.pet?.asleep, X = bedd ? 60 : G.petX || V.W / 2, Y = bedd ? WORLD.bedY() - 44 : G.petTop || V.ground - 60, w = b.offsetWidth / 2 + 6, W = V.W * G.px; b.style.left = Math.max(w, Math.min(W - w, X * G.px)) + 'px'; b.style.top = Math.max((V.top + 2) * G.px + b.offsetHeight, (Y - 3) * G.px) + 'px'; } }
    if (G.judge) { if (G.t > G.judge.until) { if ((G.judge.brat || G.judge.naughty) && S.pet) { S.pet.wild += .3; if (G.judge.naughty) S.pet.disc = SIM.clamp(S.pet.disc - 1); } noJudge(); } else { const j = $('#judge'), right = A.x < V.W / 2 + 4; j.style.top = V.bottom * G.px - 132 + 'px'; j.style.right = right ? '10px' : 'auto'; j.style.left = right ? 'auto' : '10px'; } }   // keep clear of the pet
    if (S.trip && now() >= S.trip.until && !G.sheet) { SIM.advance(S, now(), onEvent); const l = SIM.endTrip(S); if (l) { UI.tripBack(l); A.x = V.W / 2; react('celebrate'); changed(); UI.tray(); } }
  }
  show(); if (G.dirty && G.t - (G.saveT || 0) > 1.5) { G.saveT = G.t; save(); }
}
function drawCineSafe(dt) { if (!G.cine) G.cine = { k: 'title', t: 0 }; drawCine(dt); }

// ---- called by the phone ----
// Ticks off the phone check in Settings the first time each sensor really works.
function seen(k) { const s = G.S.seen ||= {}; if (!s[k]) { s[k] = now(); G.dirty = true; } UI.checked(); }
globalThis.Phone = {
  pause() { save(true); SND.pause(); }, resume() { SND.resume(); G.last = performance.now(); if (G.S && NATIVE) Phone.steps(NATIVE.steps()); },
  back() { if (G.sheet) { UI.close(); return true; } if (G.cine?.k === 'first') { FIRST.back(); return true; } if (G.game) { endGame(true); return true; } if (G.sub) { UI.sub(null); return true; } return false; },
  asked(ok) { UI.checked(ok); }, update(o) { UI.updated(o); },
  shake() { if (!G.S || G.t - G.shakeT < 2) return; G.shakeT = G.t; seen('shake'); if (G.sheet) return; if (G.S.egg) return warm(10); if (!here()) { if (alive() && G.S.pet.asleep) bed(); return; } MOMENTS.cancel(); react('dizzy'); fx('hit'); talk(any(['Whoa! Earthquake!', 'Woooah!', 'My brain is soup.'])); changed(); },
  heard(t) { UI.listening(false); if (t) { seen('heard'); UI.toast('mic', `"${t}"`); heard(t); } else UI.toast('mic', 'I did not catch that.'); },
  steps(n) { if (n > 0 && G.S) seen('steps'); if (n > 0 && G.S && !G.S.egg) { const c = SIM.steps(G.S, n); if (n > 150) UI.toast('steps', `${n.toLocaleString()} steps together, +${c} coins`); changed(); } },
  inset(t, b) { document.documentElement.style.setProperty('--notch', t + 'px'); document.documentElement.style.setProperty('--home', b + 'px'); resize(); },
};
document.addEventListener('visibilitychange', () => { if (NATIVE) return; document.hidden ? Phone.pause() : Phone.resume(); });
