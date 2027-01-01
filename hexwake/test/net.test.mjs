import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../src/main/assets/game/engine.js';
import { quickMove } from '../src/main/assets/game/ai.js';
import { create, tidyCode, newCode } from '../src/main/assets/game/net.js';

// A relay in memory that speaks the same MQTT. `lossy` loses some of what it should pass on, and hands packets over in pieces.
function relayWorld(loss = 0) {
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, socks = new Set(), passed = [];
  class Socket {
    constructor(url) { this.url = url; this.readyState = 0; this.topics = new Set(); setTimeout(() => { if (Socket.dead.has(url)) this.onerror?.(); else { this.readyState = 1; socks.add(this); this.onopen?.(); } }, 1); }
    give(b) { const cut = rnd() < .3 ? 1 + (rnd() * (b.length - 1) | 0) : b.length; for (const x of [b.slice(0, cut), b.slice(cut)]) if (x.length) setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: x.buffer.slice(x.byteOffset, x.byteOffset + x.length) }), 1); }
    send(b) {
      const kind = b[0] >> 4; let k = 1, n = 0, mul = 1, x; do { x = b[k++]; n += (x & 127) * mul; mul *= 128; } while (x & 128);
      assert.equal(b.length, k + n, 'the length of a packet is right'); const p = b.slice(k), str = at => new TextDecoder().decode(p.slice(at + 2, at + 2 + (p[at] << 8 | p[at + 1])));
      if (kind === 1) { assert.equal(str(0), 'MQTT'); this.give(new Uint8Array([0x20, 2, 0, 0])); }
      if (kind === 8) { assert.equal(b[0], 0x82); let at = 2; const ok = []; while (at < p.length) { const t = str(at); this.topics.add(t); at += 3 + (p[at] << 8 | p[at + 1]); ok.push(0); } this.give(new Uint8Array([0x90, 2 + ok.length, p[0], p[1], ...ok])); }
      if (kind === 10) this.topics.delete(str(2));
      if (kind === 12) this.give(new Uint8Array([0xd0, 0]));
      if (kind === 3) { passed.push(p); for (const s of socks) if (s.url === this.url && s.topics.has(str(0)) && rnd() >= loss) s.give(b); }
    }
    close() { this.readyState = 3; socks.delete(this); }
  }
  Socket.dead = new Set(); Socket.cut = () => { for (const s of [...socks]) { s.close(); s.onclose?.(); } };
  return { Socket, passed };
}
const TICK = 30, sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (f, what, ms = 6000) => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) assert.fail('never: ' + what); await sleep(5); } };
function phone(world, name, { version = '1', race = 0, disk = new Map() } = {}) {
  const store = { get: (k, d) => disk.has(k) ? JSON.parse(disk.get(k)) : d, set: (k, v) => v === null ? disk.delete(k) : disk.set(k, JSON.stringify(v)) }, heard = [];
  const on = Object.fromEntries(['room', 'game', 'act', 'out', 'ask', 'came', 'friends', 'link'].map(k => [k, (...a) => { if (k !== 'room' && k !== 'link') heard.push([k, ...a]); }]));
  const net = create({ store, version, relays: ['a', 'b', 'c'], Socket: world.Socket, on, tick: TICK, bot: s => quickMove(s, 1) });
  net.setMe({ name, race }); return { net, heard, disk };
}
// Plays this phone's turns the way the page does: one move after another, in order, on a game of its own.
async function sit(p, { after = 1e9 } = {}) {
  let s = null, at = 0, deals = -1;
  const dealt = () => p.heard.filter(x => x[0] === 'game').length;
  while (p.net.room && !p.stop) {
    if (dealt() !== deals || !s) { if (!p.net.state) { await sleep(3); continue; } deals = dealt(); s = p.net.state; at = p.net.count; }   // the page starts over too when it is dealt a game
    if (s.phase === 'over') break;
    if (p.net.count > at) { const a = p.net.act(at); if (!a) { s = null; continue; } E.apply(s, a); at++; continue; }
    if (s.turn === p.net.mine && at < after) p.net.play(at, quickMove(JSON.parse(JSON.stringify(s)), 1)); else await sleep(2);
  }
  return s;
}
const same = (a, b) => assert.deepEqual({ ...a, players: a.players }, { ...b, players: b.players });

test('codes are easy to read and to type', () => {
  for (let i = 0; i < 200; i++) assert.match(newCode(), /^[ACDEFHJKMNPRTVWXY2-9]{5}$/);
  assert.equal(tidyCode(' ak-c 2d9x'), 'AKC2D');
  assert.equal(tidyCode('bszgu'), '8526V', 'a letter read wrong is put right');
});

test('two people play a whole duel, with the cards of a duel', async () => {
  const w = relayWorld(), a = phone(w, 'Ana', { race: 1 }), b = phone(w, 'Bo', { race: 4 });
  await a.net.hostRoom({ short: true }); await b.net.join(a.net.room.code);
  await until(() => b.net.room.phase === 'lobby' && a.net.room.seats.length === 2, 'both in the room');
  a.net.start(); await until(() => b.net.state, 'the cards reach the guest');
  const ids = [...a.net.state.deck, ...a.net.state.players.flatMap(p => p.hand)]; assert.ok(ids.every(id => E.fits(E.CARDS[id], 2)), 'nothing about seats in a duel');
  const [x, y] = await Promise.all([sit(a), sit(b)]); assert.equal(x.phase, 'over'); same(x, y);
  b.net.settle(x.winner); assert.equal(b.net.friends()[0].name, 'Ana'); assert.equal(b.net.friends()[0].games, 1); assert.equal(a.net.friends()[0].name, 'Bo');
  for (const p of w.passed) assert.ok(!new TextDecoder().decode(p).includes('Ana'), 'a relay can read nothing');
  a.net.close(); b.net.close();
});

test('three people and two bots finish together, even when relays lose messages and one is down', async () => {
  const w = relayWorld(.35); w.Socket.dead.add('b');
  const P = ['Ana', 'Bo', 'Cy'].map((n, i) => phone(w, n, { race: i }));
  await P[0].net.hostRoom({ level: 0 }); await P[1].net.join(P[0].net.room.code); await P[2].net.join(P[0].net.room.code);
  await until(() => P[0].net.room.seats.length === 3 && P.every(p => p.net.room.phase === 'lobby'), 'three in the room');
  P[0].net.edit(r => r.seats.push({ bot: true, name: 'Moss', race: 3 }, { bot: true, name: 'Wren', race: -1 })); P[0].net.start();
  setTimeout(() => w.Socket.cut(), 400);   // and then every line drops at once
  const ends = await Promise.all(P.map(p => sit(p))); ends.forEach(s => assert.equal(s.phase, 'over')); same(ends[0], ends[1]); same(ends[0], ends[2]);
  assert.equal(new Set(ends[0].players.map(p => p.race)).size, 5, 'a random race is one nobody picked');
  P.forEach(p => p.net.close());
});

test('whoever closes the app comes back to the same game, the host too', async () => {
  const w = relayWorld(); let a = phone(w, 'Ana'), b = phone(w, 'Bo', { race: 2 });
  await a.net.hostRoom({}); await b.net.join(a.net.room.code); await until(() => a.net.room.seats.length === 2, 'in'); a.net.start(); await until(() => b.net.state, 'dealt');
  const sa = sit(a, { after: 9 }), sb = sit(b, { after: 9 }); await until(() => a.net.count >= 9 && b.net.count >= 9, 'nine moves');
  a.stop = b.stop = true; await Promise.all([sa, sb]); const was = a.net.state, code = a.net.room.code;
  a.net.close(); b.net.close();
  a = phone(w, 'Ana', { disk: a.disk }); b = phone(w, 'Bo', { race: 2, disk: b.disk });
  assert.equal(b.net.restore(), true); await sleep(100); assert.equal(b.net.state, null); assert.equal(a.net.restore(), true); assert.equal(a.net.room.code, code); same(a.net.state, was);
  await until(() => b.net.state, 'the guest gets the game back'); same(b.net.state, was);
  const [x, y] = await Promise.all([sit(a), sit(b)]); assert.equal(x.phase, 'over'); same(x, y);
  a.net.close(); b.net.close();
});

test('a bot takes over from someone who is gone, and gives the seat back', async () => {
  const w = relayWorld(), a = phone(w, 'Ana'); let b = phone(w, 'Bo');
  await a.net.hostRoom({}); await b.net.join(a.net.room.code); await until(() => a.net.room.seats.length === 2, 'in'); a.net.start(); await until(() => b.net.state, 'dealt');
  const sa = sit(a); await until(() => a.net.state.turn === 1, "Bo's turn"); b.net.close();
  await until(() => a.net.room.seats[1].off, 'the host notices'); const n = a.net.count; a.net.standIn(1); await until(() => a.net.count > n + 2, 'the game goes on');
  b = phone(w, 'Bo', { disk: b.disk }); b.net.restore(); await until(() => b.net.state && !a.net.room.seats[1].gone, 'Bo is back');
  const [x, y] = await Promise.all([sa, sit(b)]); same(x, y); a.net.close(); b.net.close();
});

test('the host lets in who fits, and says why not', async () => {
  const w = relayWorld(), a = phone(w, 'Ana'), old = phone(w, 'Old', { version: '0' }), bad = phone(w, 'Bad');
  await a.net.hostRoom({}); const code = a.net.room.code; await old.net.join(code); await until(() => old.heard.some(x => x[0] === 'out'), 'told'); assert.deepEqual(old.heard.at(-1), ['out', 'version', '1']);
  await bad.net.join(code); await until(() => a.net.room.seats.length === 2, 'in'); a.net.kick(1); await until(() => bad.heard.some(x => x[0] === 'out'), 'out'); assert.equal(bad.heard.at(-1)[1], 'kicked');
  a.net.edit(r => { for (let i = 1; i < 5; i++) r.seats.push({ bot: true, name: 'B' + i, race: i }); });
  const c = phone(w, 'Cy'); await c.net.join(code); await until(() => a.net.room.seats.some(x => x.name === 'Cy'), 'a person takes the place of a bot'); assert.equal(a.net.room.seats.length, 5);
  a.net.start(); const d = phone(w, 'Di'); await d.net.join(code); await until(() => d.heard.some(x => x[0] === 'out'), 'too late'); assert.equal(d.heard.at(-1)[1], 'playing');
  // Nobody can move for somebody else, or make an illegal move.
  const n = a.net.count, t = a.net.state; if (t.turn !== c.net.mine) assert.equal(c.net.play(n, E.legalActions(t)[0]), false);
  [a, old, bad, c, d].forEach(p => p.net.close());
});

test('friends see each other and can be invited', async () => {
  const w = relayWorld(), a = phone(w, 'Ana'), b = phone(w, 'Bo');
  await a.net.hostRoom({}); await b.net.join(a.net.room.code); await until(() => b.net.friends().length && a.net.friends().length, 'friends'); b.net.leave(); await until(() => a.net.room.seats.length === 1, 'gone');
  await b.net.wake(); await a.net.wake(); await sleep(20); a.net.invite(a.net.friends()[0].id); await until(() => b.heard.some(x => x[0] === 'ask'), 'asked');
  assert.deepEqual(b.heard.find(x => x[0] === 'ask')[1], { from: a.net.me().id, name: 'Ana', code: a.net.room.code });
  b.net.unfriend(a.net.me().id); assert.equal(b.net.friends().length, 0); a.net.close(); b.net.close();
});
