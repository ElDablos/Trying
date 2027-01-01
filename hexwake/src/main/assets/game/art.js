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
const rays = (cx, cy, r1, r2, n, w, fill) => Array.from({ length: n }, (_, i) => {
  const a = i / n * 6.2832, p = (r, d) => `${(cx + r * Math.cos(a + d)).toFixed(1)} ${(cy + r * Math.sin(a + d)).toFixed(1)}`;
  return `<path d="M${p(r1, -w)}L${p(r2, 0)}L${p(r1, w)}Z" fill="${fill}"/>`;
}).join('');

// 48 x 48 glyphs. c = fill colour, k = knock-out colour
const FORM = [
  c => `<path d="M29 2L10 27H21L16 46L38 19H26Z" fill="${c}"/>`,
  c => `${rays(24, 24, 12, 23, 8, .3, c)}<circle cx="24" cy="24" r="7" fill="${c}"/>`,
  c => `<path d="M3 17L15 6V12H34V22H15V28Z M45 32L33 21V27H14V37H33V43Z" fill="${c}"/>`,
  c => `<path d="M24 3L43 21H33L24 13L15 21H5Z M24 17L43 35H33L24 27L15 35H5Z M24 31L38 45H10Z" fill="${c}"/>`,
  c => `<circle cx="24" cy="24" r="20" fill="none" stroke="${c}" stroke-width="4"/><path d="M24 4A20 20 0 0 1 24 44A10 10 0 0 1 24 24A10 10 0 0 0 24 4Z" fill="${c}"/>`,
  c => `<path d="M24 2L42 10V25Q42 39 24 46Q6 39 6 25V10Z M24 12L20 21H11L18 27L15 36L24 30L33 36L30 27L37 21H28Z" fill-rule="evenodd" fill="${c}"/>`,
];
const ELEM = [
  c => `<path d="M24 2Q40 16 40 30A16 16 0 0 1 8 30Q8 22 15 16Q16 22 20 23Q26 14 24 2Z" fill="${c}"/>`,
  c => `<path d="M24 2Q40 22 40 31A16 15 0 0 1 8 31Q8 22 24 2Z" fill="${c}"/>`,
  c => `<path d="M2 42L18 10L26 24L31 16L46 42Z" fill="${c}"/>`,
  c => `<g fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"><path d="M4 18H29A7 7 0 1 0 22 11"/><path d="M4 31H36A7 7 0 1 1 29 38"/></g>`,
  c => `${rays(24, 24, 13, 23, 8, .32, c)}<circle cx="24" cy="24" r="10" fill="${c}"/>`,
  c => `<path d="M32 4A21 21 0 1 0 44 32A18 18 0 0 1 32 4Z" fill="${c}"/>`,
];
const ARC = [
  c => `<path d="M24 44Q2 28 5 15Q8 4 18 7Q23 9 24 14Q25 9 30 7Q40 4 43 15Q46 28 24 44Z" fill="${c}"/>`,
  c => `<path d="M24 2Q40 22 40 31A16 15 0 0 1 8 31Q8 22 24 2Z M21 23H27V29H33V35H27V41H21V35H15V29H21Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<g fill="${c}"><circle cx="24" cy="10" r="8"/><circle cx="37" cy="19" r="8"/><circle cx="32" cy="34" r="8"/><circle cx="16" cy="34" r="8"/><circle cx="11" cy="19" r="8"/></g><circle cx="24" cy="23" r="6" fill="#fff"/>`,
  c => `<path d="M24 12L28 4L31 10L27 15Q30 22 46 8Q46 28 31 32L36 46L24 38L12 46L17 32Q2 28 2 8Q18 22 21 15Z" fill="${c}"/>`,
  c => `<path d="M24 2A15 19 0 0 1 24 40A15 19 0 0 1 24 2Z M24 8A9 13 0 0 0 24 34Z" fill-rule="evenodd" fill="${c}"/><path d="M20 38H28V47H20Z" fill="${c}"/>`,
  c => `<path d="M24 3A18 17 0 0 1 36 33V44H12V33A18 17 0 0 1 24 3Z M16 17A5 5 0 1 0 16 27A5 5 0 1 0 16 17Z M32 17A5 5 0 1 0 32 27A5 5 0 1 0 32 17Z M24 28L21 34H27Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M4 24Q12 8 24 8T44 24Q36 40 24 40T4 24Z M24 15A9 9 0 1 0 24 33A9 9 0 1 0 24 15Z" fill-rule="evenodd" fill="${c}"/><path d="M24 19A5 5 0 1 1 19 24Z" fill="${c}"/>`,
  c => `<path d="M8 4H40Q40 24 27 27V38H36V45H12V38H21V27Q8 24 8 4Z" fill="${c}"/>`,
  c => `<g fill="none" stroke="${c}" stroke-width="6"><circle cx="16" cy="24" r="12"/><circle cx="32" cy="24" r="12"/></g>`,
  c => `<path d="M6 18H15L27 7V41L15 30H6Z" fill="${c}"/><path d="M33 17L44 31M44 17L33 31" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`,
  c => `<path d="M9 3H39V9H35Q35 19 28 24Q35 29 35 39H39V45H9V39H13Q13 29 20 24Q13 19 13 9H9Z M18 39H30Q29 32 24 29Q19 32 18 39Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M24 3Q36 5 37 20Q37 30 43 35V39H5V35Q11 30 11 20Q12 5 24 3Z M18 41H30Q29 47 24 47T18 41Z" fill="${c}"/>`,
];

const svg = (vb, inner, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
export const formIcon = (f, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', FORM[f](c), cls);
export const elemIcon = (e, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ELEM[e](c), cls);
export const arcIcon = (k, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ARC[k](c), cls);

// Arcana cards share one look: silver-white ground with one group colour
export const ARC_HUE = { heal: '#1d9e5c', guard: '#2b6fd0', antiheal: '#c81e50', trick: '#7d3fd0' };

// Paintings live in art/*.webp. tools/art/render.mjs makes them.
export const cardImage = id => { const c = CARDS[id]; return `art/${isSpell(id) ? ELEMENTS[c.el].id + '-' + FORMS[c.form].id : 'arc-' + c.arcana}.webp`; };
// A race of -1 is one still to be drawn at random.
export const portrait = race => `<img class="face" src="art/race-${race < 0 ? 'x' : race}.webp" alt="" draggable="false">`;
export const logo = () => '<img class="logo" src="art/logo.webp" alt="" draggable="false">';

// Load everything once so cards never pop in half painted.
const kept = [];
export function preload() {
  const names = new Set(CARDS.map(c => cardImage(c.id)));
  for (const n of ['hex', 'race-x', 'frame', 'frame-arc', 'frame-s', 'frame-s-arc', 'panel', 'panel-red']) names.add(`art/${n}.webp`);
  for (let i = 0; i < 6; i++) names.add(`art/race-${i}.webp`);
  for (const n of names) { const i = new Image(); i.src = n; kept.push(i); }
}
