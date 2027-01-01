// Achievements. Each one rewards a way of playing well, and none of them changes the rules.
// `pic` is the picture on the medal, `goal` how many different things it takes (races, bosses, wins).
import * as E from './engine.js';

export const GROUPS = ['Campaign', 'Clever plays', 'Milestones'];
export const FEATS = [
  { id: 'widow', g: 0, pic: 'boss-0', name: 'Out of the Ashes', text: 'Beat the Ashen Widow.' },
  { id: 'crow', g: 0, pic: 'boss-3', name: 'Scattered Feathers', text: 'Beat the Crow King.' },
  { id: 'end', g: 0, pic: 'boss-6', name: 'Hexbreaker', text: 'Beat Hexwake.' },
  { id: 'swift', g: 0, pic: 'air-pierce', name: 'Swift Justice', text: 'Beat a boss in 6 rounds or fewer.' },
  { id: 'whole', g: 0, pic: 'light-swell', name: 'Untouched', text: 'Beat a boss with more life than you started with.' },
  { id: 'spare', g: 0, pic: 'shadow-judge', name: 'Straight to the Throne', text: 'Beat a boss while a servant still stands.' },
  { id: 'bare', g: 0, pic: 'boss-2', name: 'Bare Hands', text: 'Beat the second boss or a later one without a charm.' },
  { id: 'heroes', g: 0, pic: 'race-4', goal: 6, name: 'Six Heroes', text: 'Beat bosses with all six races.' },
  { id: 'purist', g: 0, pic: 'boss-5', goal: 7, name: 'No Charm Needed', text: 'Beat all seven bosses without a charm.' },

  { id: 'last', g: 1, pic: 'arc-11', name: 'The Last Word', text: 'Weave the final strand, harm a rival with it and lose nothing yourself.' },
  { id: 'gift', g: 1, pic: 'light-invert', name: 'How Kind', text: 'Heal 12 or more from a hex that you turned with Invert.' },
  { id: 'quench', g: 1, pic: 'water-nova', name: 'Put Out the Sun', text: 'Quench a hex of 7 or more down to nothing.' },
  { id: 'weak', g: 1, pic: 'fire-judge', name: 'The Weak Spot', text: 'Fell a rival with the element they are exposed to.' },
  { id: 'double', g: 1, pic: 'fire-chain', name: 'Two at Once', text: 'Fell two rivals with a single hex.' },
  { id: 'thief', g: 1, pic: 'arc-6', name: 'Grand Larceny', text: 'Take 10 or more life at once with Stolen Grace.' },
  { id: 'cup', g: 1, pic: 'arc-7', name: 'To Your Health', text: 'Fell a rival with Poisoned Cup.' },
  { id: 'back', g: 1, pic: 'arc-4', name: 'Return to Sender', text: 'Fell the last weaver with Mirror Skin, Coat of Thorns or Last Breath.' },
  { id: 'wall', g: 1, pic: 'race-2', name: 'Not a Scratch', text: 'Stop 6 or more harm completely with your guard.' },
  { id: 'hush', g: 1, pic: 'arc-9', name: 'Broken Silence', text: 'Break two seals with one Hush.' },
  { id: 'ashes', g: 1, pic: 'arc-3', name: 'Second Life', text: 'Win a game in which Phoenix Seal saved you.' },
  { id: 'edge', g: 1, pic: 'shadow-pierce', name: 'By a Thread', text: 'Win with 5 life or less.' },
  { id: 'plain', g: 1, pic: 'earth-swell', name: 'Pure Weaving', text: 'Win without playing an arcana.' },
  { id: 'hundred', g: 1, pic: 'arc-2', name: 'In Full Bloom', text: 'Reach 100 life.' },
  { id: 'giant', g: 1, pic: 'fire-swell', name: 'Cataclysm', text: 'Take 40 or more life from a rival with one hex.' },

  { id: 'first', g: 2, pic: 'fire-nova', name: 'First Victory', text: 'Win a game.' },
  { id: 'ten', g: 2, pic: 'twin-6', goal: 10, count: true, name: 'Seasoned', text: 'Win 10 games.' },
  { id: 'fifty', g: 2, pic: 'twin-1', goal: 50, count: true, name: 'Master of the Hex', text: 'Win 50 games.' },
  { id: 'five', g: 2, pic: 'air-chain', name: 'Full Table', text: 'Win a game with five players.' },
  { id: 'arch', g: 2, pic: 'race-5', name: 'Outwitted', text: 'Win against three or more Archmages.' },
  { id: 'races', g: 2, pic: 'race-0', goal: 6, name: 'Of Every Blood', text: 'Win games with all six races.' },
  { id: 'veteran', g: 2, pic: 'boss-3', goal: 25, count: true, name: 'Night Watch', text: 'Win 25 boss fights.' },
  { id: 'souls', g: 2, pic: 'shadow-leech', goal: 500, count: true, name: 'Soul Keeper', text: 'Gather 500 souls.' },
  { id: 'sworn', g: 2, pic: 'light-judge', goal: E.VOWS.length, count: true, name: 'Fully Sworn', text: 'Take every vow to its last rank.' },
  { id: 'score', g: 0, pic: 'arc-5', name: 'Settled Score', text: 'Beat a boss that has beaten you three times.' },
  { id: 'stand', g: 0, pic: 'earth-judge', name: 'Still Standing', text: 'Win a fight in which Last Stand saved you.' },
  { id: 'mortal', g: 0, pic: 'race-x', name: 'Only Mortal', text: 'Beat Hexwake without a single vow or charm.' },
  { id: 'night2', g: 0, pic: 'shadow-nova', name: 'The Second Night', text: 'Beat Hexwake on Night II.' },
  { id: 'night5', g: 0, pic: 'shadow-swell', name: 'The Longest Night', text: 'Beat Hexwake on Night V.' },
  { id: 'signed', g: 1, pic: 'fire-brand', name: 'Signed and Sealed', text: 'Harm a rival with a hex that carries three brands.' },
  { id: 'hidden', g: 0, pic: 'twin-8', goal: E.SECRETS.length, count: true, name: 'Keeper of Secrets', text: 'Find every hidden card.' },
  { id: 'powers', g: 2, pic: 'race-3', goal: 6, name: 'Fully Awake', text: 'Use the power of every race.' },
];
const byId = Object.fromEntries(FEATS.map(f => [f.id, f]));

// What one move earned for `me`. `before` is the table as it was, `ev` what happened, `s` the table now.
// `run` remembers this game between moves. `wins` counts this game too, `level` is how good the bots are.
export function watch(run, before, a, ev, s, me, { wins = 1, level = 0, lost = 0, fights = 1 } = {}) {
  const out = [], mine = before.turn === me, was = before.players[me], now = s.players[me];
  const foe = i => E.rivals(s, i, me), fell = ev.filter(e => e.t === 'fall' && foe(e.p)).map(e => e.p), hit = (e, i) => e.hits.find(h => h.p === i)?.n || 0;
  if (mine && a.type === 'arcana') { run.arcana = true; if (ev.filter(e => e.t === 'broken').length > 1) out.push('hush'); }
  if (mine && a.type === 'power') out.push(['powers', was.race]);
  if (now.life >= 100) out.push('hundred');
  const land = ev.find(e => e.t === 'land'), seal = k => ev.filter(e => e.t === 'seal' && e.p === me && k.includes(e.id));
  if (ev.some(e => e.t === 'fizzle' && e.p === me) && before.spell?.amt >= 7) out.push('quench');
  if (seal([E.PHOENIX]).length) run.phoenix = true;
  if (land) {
    const sp = land.spell, own = sp.last === me, got = hit(land, me);
    const bitten = own && !sp.heal ? land.hits.filter(h => foe(h.p) && sp.targets.includes(h.p) && h.n < 0) : [];
    if (sp.strands >= E.finalStrand(before) && bitten.length && got >= 0) out.push('last');
    if (own && sp.heal && sp.form === E.INVERT && got >= 12) out.push('gift');
    if (bitten.some(h => h.n <= -40)) out.push('giant');
    if (bitten.length && sp.brands.length > 2) out.push('signed');
    const felled = fell.filter(i => bitten.some(h => h.p === i));
    if (felled.length > 1) out.push('double');
    if (felled.some(i => before.players[i].omen.kind === 'exposed' && before.players[i].omen.el === sp.el)) out.push('weak');
    if (seal([E.THIEF]).length && got >= 10) out.push('thief');
    if (seal([E.CUP]).some(e => fell.includes(e.victim))) out.push('cup');
    if (seal([E.MIRROR, E.THORNS, E.BREATH]).some(e => fell.includes(e.victim))) out.push('back');
    if (!sp.heal && sp.targets.includes(me) && !got && !seal([E.MIRROR, E.THORNS]).length) {
      const open = -E.impact({ ...before, players: before.players.map((p, i) => i === me ? { ...p, guard: 0 } : p) }, sp, me);
      if (open >= 6 && now.alive) out.push('wall');
    }
  }
  if (s.phase === 'over' && before.phase !== 'over' && s.winner === me) {
    if (run.phoenix) out.push('ashes');
    if (now.life <= 5) out.push('edge');
    if (!run.arcana) out.push('plain');
    if (s.boss) {
      const k = s.boss.k, bare = (now.charm ?? -1) < 0;
      if (k === E.WIDOW) out.push('widow'); if (k === E.CROWS) out.push('crow'); if (k === E.LAST) out.push('end');
      if (k === E.LAST && bare && !now.vows?.some(Boolean)) out.push('mortal');
      if (k === E.LAST && s.boss.night > 1) out.push('night2'); if (k === E.LAST && s.boss.night > 4) out.push('night5');
      if (lost > 2) out.push('score'); if (now.stood) out.push('stand');
      out.push(['veteran', fights]);
      if (s.round <= 6) out.push('swift');
      if (now.life > now.max) out.push('whole');
      if (s.players.some((p, i) => i > 1 && p.alive)) out.push('spare');
      if (k > 0 && bare) out.push('bare');
      if (bare) out.push(['purist', k]);
      out.push(['heroes', now.race]);
    } else {
      out.push('first', ['ten', wins], ['fifty', wins], ['races', now.race]);
      if (s.players.length === 5) out.push('five');
      if (level === 2 && s.players.length > 3) out.push('arch');
    }
  }
  return out;
}

// Hidden cards found with this move: the deeds behind the riddles in E.SECRETS. Only boss fights count. `lost` is how many were lost before.
export function discover(run, before, a, ev, s, me, { lost = 0 } = {}) {
  const out = []; if (!s.boss) return out;
  const boss = s.boss.seat, now = s.players[me], won = s.phase === 'over' && s.winner === me, land = ev.find(e => e.t === 'land');
  if (now.alive && now.life <= 10) run.candle = true;
  if (before.turn === me && a.type === 'power') run.woke = true;
  if (s.phase === 'over' && !won && lost >= 2) out.push(E.GOODS);
  if (won && run.candle) out.push(E.DEBT);
  if (ev.some(e => e.t === 'seal' && e.p === me && [E.MIRROR, E.THORNS].includes(e.id) && e.victim === boss)) out.push(E.GLASS);
  if (land && !land.spell.heal && land.spell.last === me && land.hits.some(h => h.p === boss && h.n <= -25)) out.push(E.MASS);
  if (won && run.woke) out.push(E.SECOND);
  if (won && s.boss.k === E.CROWS) out.push(E.EYE);
  if (ev.some(e => e.t === 'fizzle' && e.p === me)) out.push(E.MOONLESS);
  return out;
}

// How far along one achievement is, from 0 to its goal.
export const progress = (book, f) => book.done?.[f.id] ? f.goal || 1 : f.count ? Math.min(f.goal, book.got?.[f.id] || 0) : (book.got?.[f.id] || []).length;
// Writes what was earned into the book and returns the achievements completed just now.
export function record(book, earned) {
  const fresh = []; book.done ||= {}; book.got ||= {};
  for (const x of earned) {
    const [id, key] = Array.isArray(x) ? x : [x, 0], f = byId[id];
    if (book.done[id]) continue;
    if (f.count) book.got[id] = Math.max(book.got[id] || 0, key);
    else if (!(book.got[id] ||= []).includes(key)) book.got[id].push(key);
    if (progress(book, f) >= (f.goal || 1)) { book.done[id] = true; delete book.got[id]; fresh.push(f); }
  }
  return fresh;
}
