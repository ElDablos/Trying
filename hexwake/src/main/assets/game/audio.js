// Music and sound. Everything in sound/ is made by tools/audio.
const LEAD = .5;   // a loop file carries half a second of its other end on each side, so it joins without a click
const LOOP = {   // bars x beats x 60 / tempo, as in tools/audio/music.py
  menu: 40 * 3 * 60 / 88, game: 120, game2: 40 * 3 * 60 / 80, game3: 24 * 4 * 60 / 66,
  boss0: 56 * 3 * 60 / 184, boss1: 20 * 4 * 60 / 69, boss2: 24 * 4 * 60 / 100, boss3: 48 * 3.5 * 60 / 172, boss4: 24 * 4 * 60 / 84, boss5: 56 * 3 * 60 / 144, boss6: 40 * 4 * 60 / 132,
};
const FILE = { boss6: 'boss' }, LAYER = { game: 'danger', game2: 'danger2', game3: 'danger3' };   // the layer lies over its piece bar for bar
export const TUNES = Object.keys(LOOP), TABLE = Object.keys(LAYER);
const EFFECTS = ['tap', 'pick', 'page', 'fly', 'spin', 'deal', 'cast-0', 'cast-1', 'cast-2', 'cast-3', 'cast-4', 'cast-5', 'arcana', 'seal', 'guard', 'pass', 'hit', 'hurt', 'heal', 'fizzle', 'break', 'power', 'haunt', 'turn', 'round', 'toll', 'event', 'fall', 'storm'];
const LEVEL = [0, .34, .8];

let ac = null, music, duck, effects, level = 0, sound = false, want = 'quiet', playing = null, threat = 0, away = false, hold = 0;
const ready = new Map();
function wake() {
  if (!ac) {
    try { ac = new AudioContext({ latencyHint: 'interactive' }); } catch { return false; }   // silent is fine
    const out = ac.createDynamicsCompressor(); out.threshold.value = -8; out.ratio.value = 6; out.connect(ac.destination);
    duck = ac.createGain(); duck.connect(out); music = ac.createGain(); music.connect(duck); music.gain.value = LEVEL[level];
    effects = ac.createGain(); effects.gain.value = .85; effects.connect(out);
  }
  if (ac.state === 'suspended' && !away) ac.resume().catch(() => {});
  return true;
}
// One file is unpacked at a time, and by one decoder for each rate: several at once take a lot of memory just when a game starts.
const decoders = {}; let line = Promise.resolve();
const read = (name, rate, wanted = () => true) => {
  const job = line.then(async () => { if (!wanted()) throw 0; return (decoders[rate] ??= new OfflineAudioContext(1, 1, rate)).decodeAudioData(await (await fetch(`sound/${name}.ogg`)).arrayBuffer()); });
  line = job.catch(() => {}); return job;
};
const ramp = (g, to, s) => { const t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + s); };

export function setup(musicLevel, soundOn) {
  const first = soundOn && !sound; level = musicLevel; sound = soundOn;
  if (!level && !sound) { stop(.3); return; }
  if (!wake()) return;
  ramp(music.gain, LEVEL[level], .3);
  if (first) for (const n of EFFECTS) if (!ready.has(n)) ready.set(n, read(n, 48000).then(b => ready.set(n, b), () => ready.delete(n)));
  if (!level) stop(.3); else scene(want);
}
function stop(s) { const p = playing; playing = null; if (!p) return; const g = p.gain.gain; g.cancelScheduledValues(0); ramp(g, 0, s); for (const n of p.nodes) { n.onended = () => { n.disconnect(); n.buffer = null; }; n.stop(ac.currentTime + s + .05); } }

// Which music belongs here: one of TUNES, or quiet.
export function scene(name) {
  want = name;
  if (!level || playing?.name === name) return;
  stop(1.4);
  if (name === 'quiet' || !wake()) return;
  const me = playing = { name, nodes: [], gain: ac.createGain() }; me.gain.gain.value = 0; me.gain.connect(music);
  const quiet = Math.max(0, hold - ac.currentTime - 2.5) * 1000;   // under an overture there is time: let the table appear first
  setTimeout(() => read(FILE[name] || name, 32000, () => playing === me).then(buffer => {
    if (playing !== me) return;
    me.start = Math.max(ac.currentTime + .06, hold);   // an overture is let out first
    lay(me, buffer, me.start, LEAD);
    const g = me.gain.gain; g.setValueAtTime(0, me.start); g.linearRampToValueAtTime(1, me.start + (name.startsWith('boss') ? .4 : 2));
    if (threat) deepen();
  }, () => { if (playing === me) playing = null; }), quiet);
}
function lay(me, buffer, at, from, to = me.gain) {
  const src = ac.createBufferSource(); Object.assign(src, { buffer, loop: true, loopStart: LEAD, loopEnd: LEAD + LOOP[me.name] });
  src.connect(to); src.start(at, from); me.nodes.push(src);
}
// The drums and strings are only unpacked once somebody is in danger, and join the piece at the very bar it has reached.
function deepen() {
  const me = playing, name = me && LAYER[me.name]; if (!name || me.start === undefined || me.threat || me.asked) return;
  me.asked = true;
  read(name, 32000, () => playing === me).then(buffer => {
    if (playing !== me) return;
    const g = ac.createGain(), at = Math.max(ac.currentTime + .1, me.start); g.gain.value = 0; g.connect(me.gain);
    lay(me, buffer, at, LEAD + (at - me.start) % LOOP[me.name], g); me.threat = g.gain; ramp(g.gain, threat * 1.25, 2.5);
  }, () => { me.asked = false; });
}
// 0 calm .. 1 deadly: brings in the drums and strings that lie over the table music.
export function danger(x) { if (Math.abs(x - threat) < .01) return; threat = x; if (playing?.threat) ramp(playing.threat, x * 1.25, 2.5); else if (x) deepen(); }
function dip(s) { const g = duck.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.4, t + .05); g.setValueAtTime(.4, t + s * .5); g.linearRampToValueAtTime(1, t + s); }

const BIG = { hit: 1.8, power: 2, toll: 2.4, event: 2.4, fall: 2.6, heal: 1.6, storm: 2 };
export function play(name, { at = 0, vol = 1, rate = 1 } = {}) {
  const buffer = ready.get(name);
  if (!sound || !(buffer instanceof AudioBuffer) || !wake() || ac.state !== 'running') return;
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buffer; src.playbackRate.value = rate * (name === 'tap' || name === 'pick' ? .96 + Math.random() * .08 : 1); g.gain.value = vol;
  src.connect(g).connect(effects); src.start(ac.currentTime + at); if (BIG[name]) dip(BIG[name]);
}
// The short pieces that open and end a game. Whatever music comes next waits `rest` seconds.
export function finale(name, rest = 0) {
  scene('quiet'); if (!level && !sound || !wake()) return;
  hold = ac.currentTime + rest;
  read(name, 48000).then(buffer => { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buffer; g.gain.value = LEVEL[level] || .6; src.connect(g).connect(duck); src.start(); }, () => {});
}
// Silent while the game is out of sight, and ready again on the first touch.
export const hide = gone => { away = gone; if (ac) away ? ac.suspend() : level || sound ? ac.resume().catch(() => {}) : 0; };
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => hide(document.hidden));
  for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, () => { if (ac?.state === 'suspended' && (level || sound)) wake(); }, { passive: true, capture: true });
}
