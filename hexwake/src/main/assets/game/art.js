// All artwork, drawn as SVG strings so the game ships with no image files.
import { CARDS, isSpell, ELEMENTS, RACES } from './engine.js';

// [ground, mid, light, ink] per element
export const HUE = [
  ['#b5261c', '#ea5a2a', '#ffc45c', '#4a0b0b'],
  ['#1b57a6', '#3c8fdc', '#bfe6ff', '#0a2450'],
  ['#4f5b23', '#8b9a3a', '#dfd68a', '#232a0c'],
  ['#4fa3a5', '#93d3cd', '#f3fff9', '#12494d'],
  ['#e2a21b', '#f8cd4b', '#fffbe0', '#6b3f00'],
  ['#3a2450', '#6c4a8c', '#d9b8ec', '#150a22'],
];
export const PAPER = '#f8efda', INK = '#1d1a20';

const rays = (cx, cy, r1, r2, n, w, fill) => Array.from({ length: n }, (_, i) => {
  const a = i / n * 6.2832, p = (r, d) => `${(cx + r * Math.cos(a + d)).toFixed(1)} ${(cy + r * Math.sin(a + d)).toFixed(1)}`;
  return `<path d="M${p(r1, -w)}L${p(r2, 0)}L${p(r1, w)}Z" fill="${fill}"/>`;
}).join('');

// 100 x 90 scene for each element
const SCENE = [
  h => `<path d="M0 90V52Q10 30 6 12Q24 28 22 46Q34 26 30 2Q54 20 52 44Q62 34 62 18Q80 34 76 52Q88 42 90 24Q100 38 100 60V90Z" fill="${h[1]}"/><path d="M0 90V72Q12 62 12 46Q28 58 28 72Q42 58 44 38Q62 56 60 72Q74 66 78 50Q92 62 100 78V90Z" fill="${h[2]}"/>`,
  h => `<circle cx="74" cy="20" r="11" fill="${h[2]}"/><path d="M0 40Q12 28 25 40T50 40T75 40T100 40V90H0Z" fill="${h[1]}"/><path d="M0 58Q12 46 25 58T50 58T75 58T100 58V90H0Z" fill="${h[2]}" opacity=".55"/><path d="M0 76Q12 64 25 76T50 76T75 76T100 76V90H0Z" fill="${h[0]}"/><path d="M0 40Q12 28 25 40T50 40T75 40T100 40" fill="none" stroke="${h[2]}" stroke-width="2.5"/>`,
  h => `<path d="M-4 90L24 26L36 44L58 8L104 90Z" fill="${h[1]}"/><path d="M58 8L70 30L60 36L52 28L46 28Z" fill="${h[2]}"/><path d="M58 8L104 90H66L58 50Z" fill="${h[3]}" opacity=".3"/><path d="M0 72Q30 58 56 72T100 68V90H0Z" fill="${h[2]}" opacity=".7"/>`,
  h => `<g fill="none" stroke-linecap="round" stroke-width="6"><path d="M-4 30H58A13 13 0 1 0 45 17" stroke="${h[1]}"/><path d="M-4 48H78A14 14 0 1 1 64 62" stroke="${h[2]}"/><path d="M-4 66H36A9 9 0 1 1 27 75" stroke="${h[1]}"/><path d="M70 32H104" stroke="${h[2]}"/></g>`,
  h => `${rays(50, 48, 26, 78, 14, .13, h[1])}<circle cx="50" cy="48" r="27" fill="${h[2]}"/>`,
  h => `<circle cx="50" cy="44" r="36" fill="${h[1]}"/><circle cx="50" cy="44" r="36" fill="none" stroke="${h[2]}" stroke-width="2.5"/><circle cx="58" cy="40" r="31" fill="${h[3]}"/>${[[10, 14], [88, 10], [92, 74], [8, 72], [24, 84]].map(([x, y]) => `<path d="M${x} ${y - 5}Q${x} ${y} ${x + 5} ${y}Q${x} ${y} ${x} ${y + 5}Q${x} ${y} ${x - 5} ${y}Q${x} ${y} ${x} ${y - 5}" fill="${h[2]}"/>`).join('')}`,
];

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
];

const svg = (vb, inner, cls = '') => `<svg class="${cls}" viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
export const formIcon = (f, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', FORM[f](c), cls);
export const elemIcon = (e, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ELEM[e](c), cls);
export const arcIcon = (k, c = 'currentColor', cls = 'ic') => svg('0 0 48 48', ARC[k](c), cls);
export const scene = e => svg('0 0 100 90', `<rect width="100" height="90" fill="${HUE[e][0]}"/>${SCENE[e](HUE[e])}`, 'scene');

// Arcana cards share one look: silver-white ground with one group colour
export const ARC_HUE = { heal: '#1f8a5b', guard: '#1b57a6', antiheal: '#a3174f', trick: '#4b2c6f' };

export function cardArt(id) {
  const c = CARDS[id];
  if (!isSpell(id)) return '';
  const h = HUE[c.el];
  return svg('0 0 100 90', `<rect width="100" height="90" fill="${h[0]}"/>${SCENE[c.el](h)}
    <circle cx="50" cy="46" r="27" fill="${h[3]}"/><circle cx="50" cy="46" r="27" fill="none" stroke="${PAPER}" stroke-width="2"/>
    <g transform="translate(31 27) scale(.79)">${FORM[c.form](PAPER)}</g>`, 'scene');
}

// Portraits: 100 x 100 busts, light from the upper left
const FACE = {
  emberkin: h => `<path d="M50 4Q62 18 60 30Q72 22 72 10Q86 30 80 52H20Q14 32 28 14Q28 26 38 30Q38 16 50 4Z" fill="${h[2]}"/><path d="M12 100Q16 76 38 74H62Q84 76 88 100Z" fill="${h[3]}"/><path d="M26 46Q26 28 50 28T74 46Q74 78 50 84Q26 78 26 46Z" fill="#7a2016"/><path d="M50 28Q74 28 74 46Q74 78 50 84Z" fill="#561110"/><path d="M33 50L46 54L34 58Z M67 50L54 54L66 58Z" fill="#fff1a8"/><path d="M40 70Q50 75 60 70" stroke="#ffc45c" stroke-width="3" fill="none"/><path d="M38 32L42 42L37 47M62 60L66 66" stroke="#ff8a3a" stroke-width="2.5" fill="none"/>`,
  tidefolk: h => `<path d="M10 100Q14 78 38 76H62Q86 78 90 100Z" fill="${h[3]}"/><path d="M26 50L4 36L12 54L2 60L24 68Z M74 50L96 36L88 54L98 60L76 68Z" fill="${h[1]}"/><path d="M24 46Q24 14 50 14T76 46Q76 78 50 86Q24 78 24 46Z" fill="#6fc3d8"/><path d="M50 14Q76 14 76 46Q76 78 50 86Z" fill="#479fbd"/><path d="M50 2Q60 14 56 34H44Q40 14 50 2Z" fill="${h[1]}"/><ellipse cx="38" cy="50" rx="7" ry="8" fill="#0a2450"/><ellipse cx="62" cy="50" rx="7" ry="8" fill="#0a2450"/><circle cx="36" cy="47" r="2.5" fill="#fff"/><circle cx="60" cy="47" r="2.5" fill="#fff"/><path d="M42 70Q50 74 58 70" stroke="#0a2450" stroke-width="3" fill="none"/>`,
  stoneborn: h => `<path d="M2 100L10 76L34 68H66L90 76L98 100Z" fill="${h[3]}"/><path d="M22 28L36 12L62 10L78 26L82 58L68 82L34 84L18 60Z" fill="#a8a07c"/><path d="M62 10L78 26L82 58L68 82L50 83L56 46Z" fill="#7c7655"/><path d="M22 28L36 12L62 10L52 22L32 28Z" fill="${h[1]}"/><path d="M24 42L46 46V52L26 50Z M76 42L54 46V52L74 50Z" fill="#3b3820"/><circle cx="37" cy="53" r="4" fill="#ffe27a"/><circle cx="63" cy="53" r="4" fill="#ffe27a"/><path d="M36 70H64" stroke="#3b3820" stroke-width="5"/>`,
  galewing: h => `<path d="M12 100Q18 80 40 78H60Q82 80 88 100Z" fill="${h[3]}"/><path d="M28 44Q2 34 4 8Q18 22 34 24Z M72 44Q98 34 96 8Q82 22 66 24Z" fill="#fff"/><path d="M26 44Q26 16 50 16T74 44Q72 66 50 88Q28 66 26 44Z" fill="#f4e6cf"/><path d="M50 16Q74 16 74 44Q72 66 50 88Z" fill="#dcc5a4"/><path d="M50 4L58 22L50 34L42 22Z" fill="${h[0]}"/><path d="M40 58L50 54L60 58L50 80Z" fill="#e2872a"/><path d="M50 54L60 58L50 80Z" fill="#b9601a"/><circle cx="37" cy="46" r="6" fill="#12494d"/><circle cx="63" cy="46" r="6" fill="#12494d"/><circle cx="35" cy="44" r="2" fill="#fff"/><circle cx="61" cy="44" r="2" fill="#fff"/>`,
  dawnsworn: h => `<circle cx="50" cy="42" r="40" fill="${h[2]}"/><circle cx="50" cy="42" r="40" fill="none" stroke="${h[0]}" stroke-width="3"/><path d="M10 100Q14 78 38 76H62Q86 78 90 100Z" fill="#fff"/><path d="M50 76H62Q86 78 90 100H50Z" fill="#e8d9b0"/><path d="M22 60Q18 16 50 14T78 60L74 78H26Z" fill="#fff"/><path d="M30 46Q30 26 50 26T70 46Q70 72 50 78Q30 72 30 46Z" fill="#9b6138"/><path d="M50 26Q70 26 70 46Q70 72 50 78Z" fill="#7b4826"/><path d="M34 49Q39 45 44 49M56 49Q61 45 66 49" stroke="#331a08" stroke-width="3" fill="none"/><path d="M43 65Q50 69 57 65" stroke="#331a08" stroke-width="3" fill="none"/><path d="M50 28L54 35L50 42L46 35Z" fill="${h[1]}"/>`,
  umbral: h => `<path d="M4 100Q6 34 50 4Q94 34 96 100Z" fill="${h[3]}"/><path d="M50 4Q94 34 96 100H64Q80 50 50 4Z" fill="#0b0513"/><path d="M24 58Q24 26 50 20T76 58Q72 84 50 90Q28 84 24 58Z" fill="${h[1]}"/><path d="M50 20Q76 26 76 58Q72 84 50 90Z" fill="#4c3168"/><path d="M30 54Q40 48 46 58Q36 62 30 54Z M70 54Q60 48 54 58Q64 62 70 54Z" fill="#f4e3ff"/><path d="M40 74H60" stroke="#150a22" stroke-width="3"/><path d="M50 26A7 7 0 1 0 57 36A6 6 0 0 1 50 26Z" fill="${h[2]}"/>`,
};
export function portrait(race) {
  const r = RACES[race], h = HUE[r.el];
  return svg('0 0 100 100', `<rect width="100" height="100" fill="${h[r.el === 5 ? 2 : 0]}"/>${FACE[r.id](h)}`, 'face');
}

export const logo = () => svg('0 0 360 300', `
  <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc45c"/><stop offset="1" stop-color="#ea5a2a"/></linearGradient></defs>
  ${ELEMENTS.map((e, i) => { const a = (i * 60 - 90) * Math.PI / 180, x = 180 + 112 * Math.cos(a), y = 150 + 112 * Math.sin(a);
    return `<path d="M180 150L${x.toFixed(0)} ${y.toFixed(0)}" stroke="${HUE[i][1]}" stroke-width="7"/>`; }).join('')}
  <path d="M180 38L277 94V206L180 262L83 206V94Z" fill="none" stroke="${PAPER}" stroke-width="3"/>
  ${rays(180, 150, 50, 92, 12, .16, '#ea5a2a')}
  <circle cx="180" cy="150" r="56" fill="url(#lg)"/><circle cx="188" cy="146" r="46" fill="#4a0b0b"/>
  <g transform="translate(140 108) scale(1.75)">${FORM[0](PAPER)}</g>
  ${ELEMENTS.map((e, i) => { const a = (i * 60 - 90) * Math.PI / 180, x = 180 + 112 * Math.cos(a), y = 150 + 112 * Math.sin(a);
    return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="26" fill="${HUE[i][0]}" stroke="${PAPER}" stroke-width="3"/><g transform="translate(${(x - 15).toFixed(1)} ${(y - 15).toFixed(1)}) scale(.625)">${ELEM[i](HUE[i][2])}</g>`; }).join('')}`, 'logo');
