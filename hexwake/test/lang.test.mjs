import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as E from '../src/main/assets/game/engine.js';
import { LEVELS, quickMove } from '../src/main/assets/game/ai.js';
import * as F from '../src/main/assets/game/feats.js';
import { LT, T, count, describeLT, setLang } from '../src/main/assets/game/lang.js';

const read = f => readFileSync(new URL('../src/main/assets/game/' + f, import.meta.url), 'utf8');
const sets = () => [...E.ELEMENTS, ...E.SPARKS, ...E.FORMS, ...E.BRANDS, ...E.ARCANA, ...E.RACES, ...E.POWERS, ...E.CARDS, ...E.EVENTS, ...E.BOSSES, ...E.CHARMS, ...E.SHIELDS, ...E.VOWS, ...E.NIGHTS, ...E.SECRETS, ...F.FEATS, ...LEVELS];

test('every sentence in the game has a Lithuanian version', () => {
  const ui = read('ui.js'), keys = new Set();
  for (const m of ui.matchAll(/\bT\((?:sp\.heal \? )?('(?:[^'\\]|\\.)*'|"[^"]*")(?: : ('[^']*'))?/g)) for (const k of [m[1], m[2]]) if (k) keys.add(k.slice(1, -1));
  const lessons = ui.slice(ui.indexOf('const LESSONS'), ui.indexOf('function teach('));
  for (const m of lessons.matchAll(/\b(?:name|text|tip): '([^']+)'/g)) keys.add(m[1]);
  for (const m of ui.slice(ui.indexOf('const TIPS'), ui.indexOf('];', ui.indexOf('const TIPS'))).matchAll(/^  '([^']+)'/gm)) keys.add(m[1]);
  for (const m of ui.slice(ui.indexOf('const NEWS'), ui.indexOf('function home(')).matchAll(/^  '([^']+)'/gm)) keys.add(m[1]);
  assert.ok(keys.size > 150, `found ${keys.size}`);
  assert.deepEqual([...keys].filter(k => !(k in LT)), []);
  assert.deepEqual(Object.keys(LT).filter(k => !keys.has(k)), [], 'translations nothing uses');
  for (const [k, v] of Object.entries(LT)) if (typeof v === 'string') for (const h of k.match(/\{\d\}/g) || []) assert.ok(v.includes(h), `${k} loses ${h}`);
});

test('switching language changes every name and text, and back again', () => {
  const words = () => sets().flatMap(x => [x.name, x.text, x.short, x.boon, x.flaw, x.riddle]), en = words();
  setLang('lt'); const lt = words();
  en.forEach((w, i) => { if (w && w !== 'Nova' && w !== 'Hexwake') assert.notEqual(lt[i], w); });
  assert.equal(new Set(E.RACES.map(r => r.name)).size, 6);
  setLang('en'); assert.deepEqual(words(), en);
});

test('Lithuanian counting', () => {
  const g = n => count(n, 'a', 'b', 'c').split(' ')[1];
  assert.deepEqual([1, 2, 9, 10, 11, 12, 19, 20, 21, 22, 31, 111].map(g), [...'abbcccccabac']);
});

test('the Lithuanian rulebook quotes the same numbers and names', () => {
  const en = read('rules.md'), lt = read('rules.lt.md');
  const shape = t => t.trim().split(/\n\s*\n/).map(b => /^#+/.exec(b)?.[0] ?? (b[0] === '|' ? 'table' + b.split('\n').length : /^(- |\d+\. )/.test(b) ? 'list' + b.split('\n').length : 'p'));
  assert.deepEqual(shape(lt), shape(en));
  const nums = t => t.split(/\n\s*\n/).map(b => (b.match(/\d+/g) || []).sort().join());
  const a = nums(en), b = nums(lt);
  a.forEach((n, i) => assert.equal(b[i], n, lt.split(/\n\s*\n/)[i].slice(0, 80)));
  setLang('lt');
  for (const x of [...E.EVENTS, ...E.BOSSES, ...E.CHARMS, ...E.VOWS, ...E.NIGHTS.slice(1), ...E.SECRETS, ...E.ARCANA, ...E.RACES, ...E.FORMS, ...E.BRANDS, ...E.SPARKS, ...E.POWERS]) assert.ok(lt.includes(`| ${x.name} |`), x.name);
  setLang('en');
});

test('every event of whole games reads well in Lithuanian', () => {
  setLang('lt'); const seen = new Set();
  for (let g = 0; g < 120; g++) {
    const s = g % 3 ? E.newGame([0, 1, 2, 3].map(i => ({ name: 'P' + i, race: (g + i) % 6 })), g, { ghosts: true }) : E.newFight(g % 7, { name: 'P0', race: g % 6, vows: [0, 0, 0, 0, g % 2, 0, 0], secret: g % 7 }, g);
    const o = { nm: i => i ? 'P' + i : 'tu', Nm: i => i ? 'P' + i : 'Tu', is: (i, a, b) => i ? a : b, cardName: id => E.CARDS[id].name };
    while (s.phase !== 'over') for (const e of E.apply(s, quickMove(s, 2))) {
      const t = describeLT(e, o); seen.add(e.t);
      assert.ok(t && !/undefined|NaN|\bthe\b|\{/.test(t), `${e.t}: ${t}`);
    }
  }
  for (const t of ['cast', 'spark', 'power', 'pass', 'rooted', 'arcana', 'broken', 'seal', 'fizzle', 'brand', 'gain', 'burn', 'bloom', 'fall', 'win', 'haunt', 'land', 'round', 'toll', 'steal', 'trim', 'rise', 'rest', 'secret', 'stand']) assert.ok(seen.has(t), t);
  setLang('en'); assert.equal(T('Pass'), 'Pass');
});

test('every file of the game can be read', () => {
  const dir = new URL('../src/main/assets/game/', import.meta.url);
  for (const f of readdirSync(dir).filter(x => x.endsWith('.js'))) {
    const r = spawnSync(process.execPath, ['--input-type=module', '--check'], { input: readFileSync(new URL(f, dir)) });
    assert.equal(r.status, 0, f + ': ' + r.stderr);
  }
});
