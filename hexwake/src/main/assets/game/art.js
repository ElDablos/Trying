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
  c => `<g fill="none" stroke="${c}" stroke-width="5.5"><rect x="3" y="15" width="24" height="18" rx="9" transform="rotate(-35 15 24)"/><rect x="21" y="15" width="24" height="18" rx="9" transform="rotate(-35 33 24)"/></g>`,
  c => `<path d="M45 3L42 21L35 14L12 37L16 41L11 46L7 41L2 36L7 32L11 36L34 13L27 6Z" fill="${c}"/>`,
  c => `<path d="M5 6Q24 14 43 6L38 20L33 42L26 21H22L15 42L10 20Z" fill="${c}"/>`,
  c => `<path d="M2 24Q12 8 24 8T46 24Q36 40 24 40T2 24Z M24 14Q17 24 24 34Q31 24 24 14Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<g fill="none" stroke="${c}" stroke-width="5"><path d="M8 27A16 16 0 0 1 35 13M40 21A16 16 0 0 1 13 35"/></g><path d="M40 4V19H26Z M8 44V29H22Z" fill="${c}"/>`,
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
  c => `<g fill="${c}"><ellipse cx="24" cy="12" rx="17" ry="7"/><path d="M7 18Q24 29 41 18V25Q24 36 7 25Z M7 30Q24 41 41 30V37Q24 48 7 37Z"/></g>`,
  c => `<path d="M12 24A9 9 0 0 1 12 9A13 13 0 0 1 36 9A9 9 0 0 1 36 24Z M13 29L9 41M25 29L21 45M37 29L33 41" fill="${c}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`,
  c => `<path d="M24 2Q39 5 39 23Q39 36 45 46L34 41L24 46L14 41L3 46Q9 36 9 23Q9 5 24 2Z M24 10Q15 13 16 23Q17 31 24 34Q31 31 32 23Q33 13 24 10Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M24 1L29 11L38 6L37 17L47 20L39 28L44 38L33 37L24 47L15 37L4 38L9 28L1 20L11 17L10 6L19 11Z" fill="${c}"/>`,
  c => `<path d="M26 2Q38 14 31 23Q40 21 38 14Q48 27 38 38Q32 46 24 46Q14 46 10 37Q6 27 15 19Q15 26 20 26Q17 14 26 2Z" fill="${c}"/>`,
  c => `<path d="M24 6A18 18 0 1 1 7 18" fill="none" stroke="${c}" stroke-width="6"/><path d="M24 -2V14L12 6Z M21 15H27V27H21Z" fill="${c}"/>`,
  c => `<path d="M3 15L15 4V11H42V19H15V26Z M45 33L33 44V37H6V29H33V22Z" fill="${c}"/>`,
  c => `<g fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"><path d="M14 15Q20 24 14 33M24 9Q34 24 24 39M34 4Q48 24 34 44"/></g><circle cx="6" cy="24" r="4" fill="${c}"/>`,
  c => `<path d="M16 15Q2 17 4 3Q18 2 20 12H28Q30 2 44 3Q46 17 32 15L36 24L31 27L27 43Q24 47 21 43L17 27L12 24Z" fill="${c}"/>`,
  c => `<path d="M8 21H12V15A12 12 0 0 1 36 15V21H40V46H8Z M18 21H30V15A6 6 0 0 0 18 15Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M10 4H38A6 6 0 0 1 44 10V38A6 6 0 0 1 38 44H10A6 6 0 0 1 4 38V10A6 6 0 0 1 10 4Z M14 10A4 4 0 1 0 14 18A4 4 0 1 0 14 10Z M34 10A4 4 0 1 0 34 18A4 4 0 1 0 34 10Z M24 20A4 4 0 1 0 24 28A4 4 0 1 0 24 20Z M14 30A4 4 0 1 0 14 38A4 4 0 1 0 14 30Z M34 30A4 4 0 1 0 34 38A4 4 0 1 0 34 30Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M13 46L29 8" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M6 12Q26 -4 45 24Q29 13 9 18Z" fill="${c}"/>`,
  c => `<path d="M3 24A21 20 0 0 1 45 24L39 24L36 32L31 20L27 30H21L17 20L12 32L9 24Z M6 32H42A19 15 0 0 1 6 32Z" fill="${c}"/>`,
  c => `<path d="M5 46V17A13 14 0 0 1 31 17V46H25V17A7 8 0 0 0 11 17V46Z" fill="${c}"/><path d="M17 27H33V20L46 31L33 42V35H17Z" fill="${c}"/>`,
  c => `<path d="M24 1A7 7 0 0 1 31 8L38 14H10L17 8A7 7 0 0 1 24 1Z M12 17H36L40 40H8Z M24 20Q17 28 19 33Q21 37 24 37Q27 37 29 33Q31 28 24 20Z M8 42H40V47H8Z" fill-rule="evenodd" fill="${c}"/>`,
  c => `<path d="M24 1L46 18H2Z M5 20H10V40H5Z M21.5 20H26.5V40H21.5Z M38 20H43V40H38Z M2 41H46V47H2Z" fill="${c}"/><circle cx="16" cy="30" r="4" fill="${c}"/><circle cx="32" cy="30" r="4" fill="${c}"/>`,
  c => `<path d="M27 2L14 26H21L17 46L34 20H26Z" fill="${c}"/><path d="M11 12L1 9Q1 22 11 27Z M37 12L47 9Q47 22 37 27Z" fill="${c}"/>`,
  c => `<path d="M6 36L2 12L14 22L24 5L34 22L46 12L42 36Z M6 39H42V45H6Z" fill="${c}"/>`,
];

const svg = (vb, inner, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
export const formIcon = (f, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', FORM[f](c), cls);
export const elemIcon = (e, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ELEM[e](c), cls);
export const arcIcon = (k, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ARC[k](c), cls);

// Arcana cards share one look: silver-white ground with one group colour
export const ARC_HUE = { heal: '#1d9e5c', guard: '#2b6fd0', antiheal: '#c81e50', trick: '#7d3fd0' };

// Paintings live in art/*.webp. tools/art/render.mjs makes them.
export const cardImage = id => { const c = CARDS[id]; return `art/${c.twin !== undefined ? 'twin-' + c.twin : isSpell(id) ? ELEMENTS[c.el].id + '-' + FORMS[c.form].id : 'arc-' + c.arcana}${id < 96 && id % 2 ? '-b' : ''}.webp`; };   // the second copy has its own picture
// A race of -1 is one still to be drawn at random.
export const portrait = race => typeof race === 'string' ? `<img class="face" src="art/${race}.webp" alt="" draggable="false">` : `<img class="face" src="art/race-${race < 0 ? 'x' : race}.webp" alt="" draggable="false">`;
export const logo = () => '<img class="logo" src="art/logo.webp" alt="" draggable="false">';

// Load everything once so cards never pop in half painted.
const kept = [];
export function preload() {
  const names = new Set(CARDS.map(c => cardImage(c.id)));
  for (const n of ['hex', 'race-x', 'frame', 'frame-arc', 'frame-s', 'frame-s-arc', 'panel', 'panel-red']) names.add(`art/${n}.webp`);
  for (let i = 0; i < 6; i++) names.add(`art/race-${i}.webp`);
  for (let i = 0; i < 7; i++) names.add(`art/boss-${i}.webp`);
  for (const n of names) { const i = new Image(); i.src = n; kept.push(i); }
}
