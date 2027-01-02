// Colours, icons and the paintings behind each card.
import { CARDS, isSpell, ELEMENTS, FORMS } from './engine.js';

// [ground, mid, light, ink] per element
export const HUE = [
  ['#b5261c', '#ea5a2a', '#ffc45c', '#4a0b0b'],
  ['#1b57a6', '#3c8fdc', '#bfe6ff', '#0a2450'],
  ['#4f5b23', '#8b9a3a', '#dfd68a', '#232a0c'],
  ['#4fa3a5', '#93d3cd', '#f3fff9', '#12494d'],
  ['#e2a21b', '#f8cd4b', '#fffbe0', '#6b3f00'],
  ['#3a2450', '#6c4a8c', '#d9b8ec', '#150a22'],
];
// The carved sigils all lie on one sheet, eight to a row: elements, forms, arcana, and the signs below. tools/art/sigils.mjs makes it.
export const SIGN = Object.fromEntries(['all', 'spell', 'twin', 'arcana', 'relic', 'heal', 'guard', 'antiheal', 'trick', 'order', 'seal', 'gear', 'back', 'find', 'next', 'warded', 'exposed', 'soul', 'blank', 'person', 'bot'].map((k, i) => [k, 49 + i]));
export const sigil = (n, cls = '') => `<i class="sig ${cls}" style="background-position:${(n % 8 / 7 * 100).toFixed(2)}% ${((n / 8 | 0) / 8 * 100).toFixed(2)}%" aria-hidden="true"></i>`;
export const elemIcon = e => sigil(e), formIcon = f => sigil(6 + f), arcIcon = k => sigil(17 + k), sign = (k, cls) => sigil(SIGN[k], cls);

// Arcana cards share one look: silver-white ground with one group colour
export const ARC_HUE = { heal: '#1d9e5c', guard: '#2b6fd0', antiheal: '#c81e50', trick: '#7d3fd0' };

// Paintings live in art/*.webp. tools/art/render.mjs makes them.
export const cardImage = (id, small) => { const c = CARDS[id]; return `art/${small ? 's-' : ''}${c.twin !== undefined ? 'twin-' + c.twin : isSpell(id) ? ELEMENTS[c.el].id + '-' + FORMS[c.form].id : 'arc-' + c.arcana}${id < 96 && id % 2 ? '-b' : ''}.webp`; };   // the second copy has its own picture; the small ones are for the hand and for lists (tools/art/small.py)
// A race of -1 is one still to be drawn at random.
export const portrait = race => typeof race === 'string' ? `<img class="face" src="art/${race}.webp" alt="" draggable="false" decoding="sync">` : `<img class="face" src="art/race-${race < 0 ? 'x' : race}.webp" alt="" draggable="false" decoding="sync">`;
export const logo = () => '<img class="logo" src="art/logo.webp" alt="" draggable="false">';

// Load everything once so cards never pop in half painted.
const kept = [];
export function preload() {
  const names = new Set(CARDS.map(c => cardImage(c.id, true)));
  for (const n of ['hex', 'race-x', 'frame', 'frame-arc', 'frame-relic', 'frame-s', 'frame-s-arc', 'frame-s-relic', 'panel', 'panel-red', 'sigils', 'rune', 'plate', 'plate-on', 'slab', 'slab-gold', 'slab-violet', 'slab-blue', 'face', 'face-gold', 'ring', 'ring-iron']) names.add(`art/${n}.webp`);
  for (let i = 0; i < 6; i++) names.add(`art/race-${i}.webp`);
  for (let i = 0; i < 7; i++) names.add(`art/boss-${i}.webp`);
  for (const n of names) { const i = new Image(); i.src = n; kept.push(i); }
}
