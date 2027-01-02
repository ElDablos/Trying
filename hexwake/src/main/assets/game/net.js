// Playing with friends, each on their own phone. There is no server of our own and nobody signs up for anything:
// messages travel through free public relays (MQTT over WebSocket), always through all of them at once, so one may be down.
// What is sent is encrypted with a key made from the room code, and a relay only ever sees noise.
//
// The host's phone decides the order of the moves. Every phone holds the whole game and plays the same moves on it, so what
// travels is tiny, and a phone that missed something asks for it again. Nothing here touches the page, so it can be tested alone.
import * as E from './engine.js';

export const RELAYS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const LETTERS = 'ACDEFHJKMNPRTVWXY23456789';   // no two that look alike
const ALIKE = { B: '8', S: '5', Z: '2', G: '6', U: 'V' };     // and whoever reads one wrong gets in all the same
export const CODE = 5, SEATS = 5;
export const tidyCode = t => String(t).toUpperCase().split('').map(c => ALIKE[c] || c).filter(c => LETTERS.includes(c)).join('').slice(0, CODE);
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
const some = n => crypto.getRandomValues(new Uint8Array(n));
export const newCode = () => Array.from(some(CODE), x => LETTERS[x % LETTERS.length]).join('');
const enc = new TextEncoder(), dec = new TextDecoder();
const plain = t => String(t).replace(/[<>&"'`\\]/g, '');   // nothing from another phone can become part of the page
const clone = x => JSON.parse(JSON.stringify(x));
const tag = s => `${s.rng}.${s.round}.${s.turn}.${s.players.map(p => p.life).join('.')}`;   // equal on every phone that has played the same moves

// ---------- one relay: as much MQTT 3.1.1 as the game needs
const text = t => { const b = enc.encode(t); return [b.length >> 8, b.length & 255, ...b]; };
function packet(head, ...parts) {
  const n = parts.reduce((a, p) => a + p.length, 0), size = []; let k = n;
  do { size.push(k % 128 | (k > 127 ? 128 : 0)); k >>= 7; } while (k);
  const out = new Uint8Array(1 + size.length + n); out[0] = head; out.set(size, 1);
  let at = 1 + size.length; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
class Relay {
  constructor(url, Socket, { topics, heard, changed }) { Object.assign(this, { url, Socket, topics, heard, changed, up: false, tries: 0, rest: new Uint8Array(0), ws: null, off: false }); this.open(); }
  open() {
    if (this.off || this.ws) return;
    clearTimeout(this.timer); let ws;
    try { ws = this.ws = new this.Socket(this.url, 'mqtt'); } catch { this.ws = null; this.later(); return; }
    ws.binaryType = 'arraybuffer'; this.rest = new Uint8Array(0);
    this.slow = setTimeout(() => !this.up && this.ws === ws && this.drop(), 12000);
    ws.onopen = () => ws.send(packet(0x10, text('MQTT'), [4, 2, 0, 40], text('hexwake' + hex(some(8)))));
    ws.onmessage = e => { if (this.ws === ws) this.read(new Uint8Array(e.data)); };
    ws.onclose = ws.onerror = () => { if (this.ws === ws) this.drop(); };
  }
  drop() {
    const ws = this.ws, was = this.up; this.ws = null; this.up = false; clearInterval(this.beat); clearTimeout(this.slow);
    if (ws) { ws.onclose = ws.onerror = ws.onmessage = ws.onopen = null; try { ws.close(); } catch { /* it is gone already */ } }
    if (was) this.changed();
    this.later();
  }
  later() { if (!this.off) this.timer = setTimeout(() => this.open(), Math.min(20000, 700 * 1.8 ** this.tries++)); }
  read(b) {
    const all = new Uint8Array(this.rest.length + b.length); all.set(this.rest); all.set(b, this.rest.length);
    let at = 0;
    for (;;) {   // one message may hold several packets, or half of one
      let n = 0, k = 1, mul = 1, x; if (all.length < at + 2) break;
      do { x = all[at + k++]; if (x === undefined) break; n += (x & 127) * mul; mul *= 128; } while (x & 128);
      if (x === undefined || all.length < at + k + n) break;
      this.take(all[at], all.subarray(at + k, at + k + n)); at += k + n;
    }
    this.rest = all.slice(at); this.last = Date.now();
  }
  take(head, b) {
    const kind = head >> 4;
    if (kind === 2) {
      if (b[1]) { this.drop(); return; }
      this.up = true; this.tries = 0; clearTimeout(this.slow); this.last = Date.now(); this.subscribe([...this.topics()]);
      this.beat = setInterval(() => { if (Date.now() - this.last > 45000) this.drop(); else this.send(packet(0xc0)); }, 15000);
      this.changed();
    } else if (kind === 3) { const n = b[0] << 8 | b[1]; this.heard(dec.decode(b.subarray(2, 2 + n)), b.slice(2 + n)); }
  }
  send(b) { try { if (this.ws?.readyState === 1) this.ws.send(b); } catch { this.drop(); } }
  subscribe(list) { if (this.up && list.length) this.send(packet(0x82, [0, 1], ...list.map(t => [...text(t), 0]))); }
  forget(t) { if (this.up) this.send(packet(0xa2, [0, 2], text(t))); }
  say(t, body) { if (this.up) this.send(packet(0x30, text(t), body)); }
  again() { this.tries = 0; if (!this.ws) this.open(); else if (Date.now() - (this.last || 0) > 20000) { this.drop(); this.tries = 0; clearTimeout(this.timer); this.open(); } }
  close() { this.off = true; clearTimeout(this.timer); this.drop(); }
}

// ---------- rooms and friends
// store: { get, set } that lasts. bot(state, level) answers with a move. on: what the page wants to hear about.
export function create({ store, bot, version = '', relays = RELAYS, Socket = globalThis.WebSocket, on = {}, tick = 2000 }) {
  const me = () => { let x = store.get('self', null); if (!x?.id) { x = { id: hex(some(16)), name: '', race: 0 }; store.set('self', x); } return x; };
  const lines = new Map();   // topic: { key, take }
  const seen = new Set(), here = new Map();   // messages already handled; friends heard from lately
  let wires = [], timer = null;
  const fire = (name, ...a) => on[name]?.(...a);
  const up = () => wires.filter(w => w.up).length;

  async function line(name, take) {   // a name both sides know becomes an address and a key
    const d = async x => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('hexwake ' + x + ' ' + name)));
    return { topic: 'hexwake/' + hex((await d('place')).slice(0, 12)), key: await crypto.subtle.importKey('raw', await d('key'), 'AES-GCM', false, ['encrypt', 'decrypt']), take };
  }
  async function say(to, msg) {
    const iv = some(12), body = enc.encode(JSON.stringify({ ...msg, id: hex(some(6)), from: me().id }));
    const shut = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, to.key, body)), all = new Uint8Array(12 + shut.length); all.set(iv); all.set(shut, 12);
    for (const w of wires) w.say(to.topic, all);
  }
  async function heard(topic, b) {
    const l = lines.get(topic); if (!l) return;
    let m; try { m = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, l.key, b.slice(12))), (k, v) => typeof v === 'string' ? plain(v) : v); } catch { return; }   // not one of ours
    if (m.from === me().id || seen.has(m.id) || lines.get(topic) !== l) return;
    seen.add(m.id); if (seen.size > 600) seen.delete(seen.values().next().value);
    l.take(m);
  }
  function connect() {
    if (wires.length) { wires.forEach(w => w.again()); return; }
    wires = relays.map(u => new Relay(u, Socket, { topics: () => lines.keys(), heard, changed: () => { beat(); fire('link', up()); } }));
  }
  const listen = l => { lines.set(l.topic, l); wires.forEach(w => w.subscribe([l.topic])); return l; };
  const hush = l => { if (!l) return; lines.delete(l.topic); wires.forEach(w => w.forget(l.topic)); };

  // ----- friends: everybody you have shared a room with
  const friends = () => store.get('friends', []);
  const keepFriends = f => { store.set('friends', f); fire('friends'); };
  function befriend(seats) {
    const f = friends(); let fresh = false;
    for (const x of seats) {
      if (!x.pid || x.pid === me().id) continue;
      here.set(x.pid, Date.now()); const old = f.find(y => y.id === x.pid);
      if (!old) { f.push({ id: x.pid, name: x.name, race: x.race, games: 0, wins: 0 }); fresh = true; }
      else if (old.name !== x.name || old.race !== x.race) { old.name = x.name; old.race = x.race; fresh = true; }
    }
    if (fresh) keepFriends(f);
  }
  let inbox = null, opening = null;
  const mail = async (id, msg) => say(await line('friend ' + id), { ...msg, name: me().name });
  const wakeInbox = () => opening ||= line('friend ' + me().id, m => {
    if (!friends().some(f => f.id === m.from)) return;   // only from people you know
    here.set(m.from, Date.now());
    if (m.t === 'ping') mail(m.from, { t: 'pong' });
    if (m.t === 'ask') fire('ask', { from: m.from, name: String(m.name).slice(0, 12), code: tidyCode(m.code) }); else fire('friends');
  }).then(l => { inbox = listen(l); });
  const isHere = id => Date.now() - (here.get(id) || 0) < 40000;

  // ----- the room
  let room = null, wire = null, truth = null, acts = [], base = 0, waits = [], heardHost = 0, moved = 0, sent = new Map(), working = false;
  const count = () => base + acts.length, isHost = () => !!room && room.host === me().id;
  const keepRoom = () => store.set('net', room && { room, truth, n: count(), at: Date.now() });
  const shownRoom = () => ({ code: room.code, host: room.host, gid: room.gid, phase: room.phase, opts: room.opts, seats: room.seats.map(({ pid, name, race, bot, off, gone, drawn }) => ({ pid, name, race, bot, off, gone, drawn })) });
  const tell = () => { if (isHost()) say(wire, { t: 'room', v: version, room: shownRoom(), n: count(), tag: truth && tag(truth) }); };
  const changed = () => { keepRoom(); tell(); fire('room'); };
  const seatOf = pid => room.seats.findIndex(x => x.pid === pid);

  function beat() {   // every couple of seconds: the host says how things stand, everybody else says they are still there
    if (!room || !wire) return;
    if (isHost()) {
      let other = false; const now = Date.now();
      for (const x of room.seats) if (x.pid && x.pid !== me().id) { const off = now - (x.seen || 0) > tick * 6; if (off !== !!x.off) { x.off = off; other = true; } }
      if (room.phase === 'lobby') { const left = room.seats.filter(x => !(x.off && now - x.seen > tick * 30)); if (left.length !== room.seats.length) { room.seats = left; other = true; } }
      tell(); if (other) { keepRoom(); } fire('room'); think();
    } else { const x = me(); say(wire, { t: 'hi', v: version, name: x.name, race: x.race, gid: truth ? room.gid : 0, have: count() }); fire('room'); }
  }
  async function enter(r) {
    connect(); clearInterval(timer); hush(wire); wire = null; room = r; sent = new Map(); heardHost = 0;
    const mine = room, l = await line('room ' + r.code, m => room === mine && take(m)); if (room !== mine) return;
    wire = listen(l); timer = setInterval(beat, tick); beat();
  }
  const host = opts => { const x = me(); reset(); const r = { code: newCode(), host: x.id, gid: 0, phase: 'lobby', opts, seats: [{ pid: x.id, name: x.name, race: x.race }] }; const p = enter(r); keepRoom(); return p; };
  const join = code => { reset(); return enter({ code, host: '', gid: 0, phase: 'joining', opts: {}, seats: [] }); };
  const reset = () => { truth = null; acts = []; base = 0; waits.splice(0).forEach(f => f(null)); };
  function leave(silent) {
    if (!room) return;
    if (!silent && wire) say(wire, { t: 'bye' });
    const l = wire; setTimeout(() => wire !== l && hush(l), 1000); wire = null; room = null; clearInterval(timer); reset(); store.set('net', null);
  }
  // A game that was going on when the app was closed.
  const saved = () => { const g = store.get('net', null); return g?.room && Date.now() - g.at < 12 * 36e5 ? g : null; };
  function restore() {
    const g = saved(); if (!g || room) return false;
    reset(); if (g.room.host === me().id) { truth = g.truth; base = g.n; moved = Date.now(); g.room.seats.forEach(x => { x.seen = Date.now(); }); enter(g.room); if (truth) fire('game', clone(truth), base); } else { enter({ ...g.room, phase: 'joining', gid: 0 }); }
    return true;
  }

  // Moves, in the order the host gives them.
  function add(a) { E.apply(truth, a); acts.push(a); moved = Date.now(); waits.splice(0).forEach(f => f()); fire('act', count() - 1); }
  function deal(s, n) { truth = clone(s); acts = []; base = n; moved = Date.now(); waits.splice(0).forEach(f => f(null)); keepRoom(); fire('game', clone(truth), n); }
  const order = a => { const n = count(); add(a); if (truth.phase === 'over') room.phase = 'over'; keepRoom(); say(wire, { t: 'act', gid: room.gid, n, a }); think(); };
  const plays = x => x && (x.bot || x.gone);   // the host's phone plays for bots, and for people who left
  function think() {
    if (working || !isHost() || !truth || truth.phase === 'over' || !plays(room.seats[truth.turn])) return;
    working = true; const r = room, t = truth;
    setTimeout(() => { working = false; if (room === r && truth === t && plays(room.seats[t.turn]) && t.phase !== 'over') order(bot(clone(t), room.opts.level ?? 1)); }, 60);
  }
  // What this phone plays. False if the game has moved on meanwhile.
  function play(n, a) {
    if (!room || !truth || n !== count() || room.seats[truth.turn]?.pid !== me().id || !E.isLegal(truth, a)) return false;
    if (isHost()) { order(a); return true; }
    add(a); keepRoom(); say(wire, { t: 'act', gid: room.gid, n, a }); return true;
  }
  const act = n => acts[n - base];
  const next = async n => { while (room && n >= count() && n >= base) if (await new Promise(r => waits.push(r)) === null) return null; return act(n) ?? null; };

  function start() {
    if (!isHost()) return false;
    room.seats = room.seats.filter(x => !x.gone);   // whoever left does not get cards again
    if (room.seats.length < 2) { lobby(); return false; }
    const left = E.shuffle({ rng: some(4).reduce((a, x) => a * 256 + x, 0) | 0 }, E.RACES.map((_, k) => k).filter(k => !room.seats.some(x => x.race === k)));
    const o = room.opts, seats = room.seats.map(x => ({ name: x.name, race: x.race < 0 ? left.pop() ?? 0 : x.race }));
    room.seats.forEach(x => { x.gone = false; });
    room.gid = hex(some(4)); room.phase = 'play'; room.names = seats;
    deal(E.newGame(seats, some(4).reduce((a, x) => a * 256 + x, 0) | 0, { ghosts: o.ghosts !== false, short: !!o.short, events: o.events !== false, house: o.house || null }), 0);
    say(wire, { t: 'game', room: shownRoom(), n: 0, s: truth }); tell(); think(); return true;
  }
  function lobby() { if (!isHost()) return; room.phase = 'lobby'; room.gid = 0; reset(); room.seats = room.seats.filter(x => !x.gone); changed(); }
  function edit(f) { if (isHost() && room.phase === 'lobby') { f(room); changed(); } }
  function kick(i) { const x = room?.seats[i]; if (!isHost() || !x || x.pid === me().id) return; if (x.pid) { (room.out ||= []).push(x.pid); say(wire, { t: 'no', to: x.pid, why: 'kicked' }); } edit(r => r.seats.splice(i, 1)); }
  function standIn(i) {   // somebody is gone or has fallen asleep: a bot plays for them
    const x = room?.seats[i]; if (!isHost() || !truth || truth.turn !== i || !x?.pid || x.pid === me().id) return;
    if (x.off) { x.gone = true; changed(); think(); } else order(bot(clone(truth), room.opts.level ?? 1));
  }
  const setMe = x => { if (x.name) x = { ...x, name: plain(x.name) }; store.set('self', { ...me(), ...x }); if (!room) return; if (isHost()) edit(r => Object.assign(r.seats[0], { name: me().name, race: me().race })); else beat(); };

  function take(m) {
    if (isHost()) { if (m.t === 'hi') greet(m); else if (m.t === 'act') asked(m); else if (m.t === 'mine') for (const [n, a] of m.list) asked({ ...m, n, a }); else if (m.t === 'bye') { const i = seatOf(m.from); if (i < 0) return; if (room.phase === 'lobby') room.seats.splice(i, 1); else Object.assign(room.seats[i], { gone: true, off: true }); changed(); think(); } return; }
    if (m.t === 'no' && m.to === me().id) { const v = m.v; leave(true); fire('out', m.why, v); return; }
    if (m.t === 'room' || m.t === 'game') {
      if (room.host && m.from !== room.host) return;
      const first = room.phase === 'joining', was = room.gid; heardHost = Date.now();
      if (!m.room.seats.some(x => x.pid === me().id)) { if (!first) beat(); return; }   // not let in yet
      const { code } = room; Object.assign(room, m.room, { code }); befriend(room.seats);
      if (m.t === 'game') { if (!truth || was !== room.gid || m.n > count() || m.again) deal(m.s, m.n); }
      else if (room.phase === 'lobby') { if (truth) reset(); }
      else if (truth && was === room.gid) {
        if (m.n === count() && m.tag !== tag(truth)) ask();   // the phones disagree, and the host is right
        else if (m.n < count() && m.n >= base) say(wire, { t: 'mine', gid: room.gid, list: acts.slice(m.n - base).map((a, k) => [m.n + k, a]) });   // moves of mine got lost, maybe several of one turn
        else if (m.n > count()) beat();
      } else { truth = null; beat(); }
      keepRoom(); fire('room', first); return;
    }
    if (m.from !== room.host || !truth || m.gid !== room.gid) return;
    heardHost = Date.now();
    for (const [n, a] of m.t === 'acts' ? m.list : m.t === 'act' ? [[m.n, m.a]] : []) {
      if (n < count()) { if (act(n) && JSON.stringify(act(n)) !== JSON.stringify(a)) { ask(); return; } continue; }   // the host had already let a bot move
      if (n > count()) { beat(); return; }
      try { add(a); } catch { ask(); return; }
    }
    keepRoom();
  }
  const ask = () => say(wire, { t: 'hi', v: version, name: me().name, race: me().race, gid: 0, have: 0 });   // send me the whole game
  function greet(m) {
    const no = why => say(wire, { t: 'no', to: m.from, why, v: version });
    if (m.v !== version) return no('version');
    if (room.out?.includes(m.from)) return no('kicked');
    let x = room.seats[seatOf(m.from)]; const name = String(m.name).slice(0, 12) || '?', race = m.race >= -1 && m.race < E.RACES.length ? m.race | 0 : 0;
    if (!x) {
      if (room.phase !== 'lobby') return no('playing');
      x = { pid: m.from, name, race, seen: Date.now() };
      if (room.seats.length < SEATS) room.seats.push(x); else { const b = room.seats.findLastIndex(y => y.bot); if (b < 0) return no('full'); room.seats[b] = x; }
      befriend([x]); changed(); fire('came', x); return;
    }
    const back = x.off || x.gone; x.seen = Date.now(); x.off = false; x.gone = false;
    if (room.phase === 'lobby') { if (x.name !== name || x.race !== race) { x.name = name; x.race = race; befriend([x]); changed(); } else if (back) changed(); return; }
    if (back) changed();
    if (!truth) return;
    const n = count(), last = sent.get(m.from) || 0; if (Date.now() - last < tick * .6) return;
    if (m.gid !== room.gid || m.have < base) { sent.set(m.from, Date.now()); say(wire, { t: 'game', room: shownRoom(), n, s: truth, again: true }); }
    else if (m.have < n) { sent.set(m.from, Date.now()); say(wire, { t: 'acts', gid: room.gid, list: acts.slice(m.have - base).map((a, k) => [m.have + k, a]) }); }
  }
  function asked(m) {
    if (!truth || m.gid !== room.gid) return;
    const x = room.seats[seatOf(m.from)]; if (!x) return; x.seen = Date.now(); x.off = x.gone = false;
    if (m.n < count()) { const a = act(m.n); if (a) say(wire, { t: 'act', gid: room.gid, n: m.n, a }); return; }
    if (m.n === count() && room.seats[truth.turn]?.pid === m.from && E.isLegal(truth, m.a)) order(m.a);
  }
  function settle(winner) {   // who won, counted for each friend at the table
    if (!room || room.settled === room.gid) return;   // once for each game
    room.settled = room.gid; keepRoom();
    const f = friends(), mine = seatOf(me().id);
    for (const x of room.seats) { const y = f.find(z => z.id === x.pid); if (y) { y.games++; if (winner === mine) y.wins++; } }
    keepFriends(f);
  }

  return {
    get room() { return room; }, get host() { return isHost(); }, get up() { return up(); }, get count() { return count(); }, get over() { return room?.phase === 'over' || truth?.phase === 'over'; },
    get hostLost() { return !!room && !isHost() && room.phase !== 'joining' && Date.now() - heardHost > tick * 6; }, get idle() { return Date.now() - moved; },
    get mine() { return room ? seatOf(me().id) : -1; }, get state() { return truth && clone(truth); },
    me, setMe, connect, hostRoom: host, join, leave, saved, restore, start, lobby, edit, kick, standIn, play, act, next, settle,
    friends, isHere, wake: () => { connect(); return wakeInbox(); }, unfriend: id => keepFriends(friends().filter(f => f.id !== id)),
    ping: () => friends().forEach(f => mail(f.id, { t: 'ping' })), invite: id => room && mail(id, { t: 'ask', code: room.code }),
    hide() { /* the line stays open for as long as the phone allows, so the host can share the code */ }, show() { if (wires.length) { connect(); beat(); } },
    close() { clearInterval(timer); wires.forEach(w => w.close()); wires = []; },
  };
}
