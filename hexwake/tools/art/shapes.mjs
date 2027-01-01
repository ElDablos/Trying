// Height maps for everything that looks carved: relics, busts, frames.
// White is high, black is low. The shader turns them into lit stone and metal.
let n = 0;
const doc = (vb, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="720" height="${Math.round(720 * vb.split(' ')[3] / vb.split(' ')[2])}" preserveAspectRatio="none"><rect width="100%" height="100%" fill="#000"/><defs>${defs}</defs>${body}</svg>`;
const g = v => { const x = Math.round(v * 255); return `rgb(${x},${x},${x})`; };
// a rounded form: high at one point, falling to its edges
const defs = [];
const dome = (hi, lo, cx = 50, cy = 40, r = 65) => { const id = 'g' + n++; defs.push(`<radialGradient id="${id}" cx="${cx}%" cy="${cy}%" r="${r}%"><stop offset="0" stop-color="${g(hi)}"/><stop offset="1" stop-color="${g(lo)}"/></radialGradient>`); return `url(#${id})`; };
const P = (d, fill, x = '') => `<path d="${d}" fill="${fill}" ${x}/>`;
const L = (d, v, w) => `<path d="${d}" fill="none" stroke="${g(v)}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const mir = s => s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;
const white = s => s.replace(/fill="(?!none)[^"]*"/g, 'fill="#fff"').replace(/stroke="[^"]*"/g, 'stroke="#fff"');
const take = () => defs.join('');

// ---- arcana relics, 72 x 100 field
const T = { heal: [.16, .95, .5], guard: [.25, .55, 1], antiheal: [1, .10, .28], trick: [.66, .35, 1] };
const relic = (name, tint, body, glow = '', seed = 1) => { const d = take(), h = doc('0 0 72 100', body, d); return { name, w: 360, h: 500, tint, u: { kind: 1, seed }, height: h, mask: doc('0 0 72 100', white(body)), glow: doc('0 0 72 100', glow || white(body)) }; };
const W = (d, w = 1.6) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`, dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
const heart = 'M36 66C16 53 12 42 15 33C18 23 31 22 36 32C41 22 54 23 57 33C60 42 56 53 36 66Z';
const half = s => s + `<g transform="translate(72 0) scale(-1 1)">${s}</g>`;
const relics = [
  relic('arc-0', T.heal, P(heart, dome(.95, .35)) + L('M36 32V24M31 27Q30 18 24 15M41 27Q43 17 50 14M36 24Q35 16 38 11', .7, 4) + L('M22 34Q28 40 25 50M50 34Q43 41 48 49M36 40Q32 48 37 58', .25, 1.4), W('M22 34Q28 40 25 50M50 34Q43 41 48 49M36 40Q32 48 37 58') + dot(36, 45, 5), 3),
  relic('arc-1', T.heal, P('M36 10L41 20L39 52H33L31 20Z', dome(.95, .5)) + P('M22 50H50L48 56H24Z', dome(.9, .4)) + P('M33 56H39V72H33Z', g(.55)) + P('M36 70L42 75L36 81L30 75Z', dome(1, .4)) + L('M33 60H39M33 64H39M33 68H39', .25, 1), W('M36 14V48', 1.6) + dot(36, 53, 2.6) + dot(28, 66, 1.6) + dot(45, 62, 1.8) + dot(46, 71, 1.2), 5),
  relic('arc-2', T.heal, [0, 60, 120, 180, 240, 300].map(a => `<g transform="rotate(${a} 36 40)">${P('M36 40Q24 28 36 13Q48 28 36 40Z', dome(.9, .35))}${L('M36 36V19', .3, .8)}</g>`).join('') + `<circle cx="36" cy="40" r="7" fill="${dome(1, .5)}"/>` + L('M36 66Q38 74 34 82M36 72Q44 68 49 72M35 77Q28 73 23 77', .6, 2.4), dot(36, 40, 6) + [0, 60, 120, 180, 240, 300].map(a => `<g transform="rotate(${a} 36 40)">${W('M36 32V20', .8)}</g>`).join(''), 7),
  relic('arc-3', T.guard, P('M36 24L40 14L44 18L41 26Q47 34 68 14Q69 34 58 42Q66 44 67 48Q56 53 46 50L52 74L42 66L36 84L30 66L20 74L26 50Q16 53 5 48Q6 44 14 42Q3 34 4 14Q25 34 32 27Z', dome(.95, .3)) + half(L('M44 38Q56 34 64 22M45 43Q55 42 61 37M41 55L46 66', .3, 1.1)) + L('M36 32V56', 1, 2), dot(41, 19, 1.6) + W('M36 34V58', 2) + half(W('M46 40Q56 36 63 24', .8)), 9),
  relic('arc-4', T.guard, `<ellipse cx="36" cy="36" rx="21" ry="27" fill="${dome(.6, .9)}"/><ellipse cx="36" cy="36" rx="15" ry="21" fill="${dome(.35, .15)}"/>` + P('M33 62H39L41 84H31Z', dome(.9, .5)) + P('M36 4L41 11L36 15L31 11Z', dome(1, .5)) + half(`<circle cx="14" cy="36" r="3" fill="${g(.95)}"/><circle cx="20" cy="17" r="3" fill="${g(.95)}"/><circle cx="20" cy="55" r="3" fill="${g(.95)}"/>`) + L('M30 22L36 32L31 40L40 52M36 32L46 28M31 40L23 44', .7, 1.1), W('M30 22L36 32L31 40L40 52M36 32L46 28M31 40L23 44', 1.3) + `<ellipse cx="36" cy="36" rx="13" ry="19" fill="#444"/>`, 11),
  relic('arc-5', T.antiheal, P('M36 10C56 10 60 28 57 40C56 46 51 48 50 53L49 64H23L22 53C21 48 16 46 15 40C12 28 16 10 36 10Z', dome(.95, .45)) + half(P('M41 36Q49 32 53 39Q52 47 44 46Q39 43 41 36Z', g(.06))) + P('M36 44L40 53H32Z', g(.06)) + L('M27 58V65M31.5 58V66M36 58V66M40.5 58V66M45 58V65', .2, 1.3) + L('M36 11L33 18L38 23L35 28', .2, 1.1) + P('M24 67H48L45 76H27Z', dome(.8, .35)), half(dot(47, 40, 3.4)) + W('M36 11L33 18L38 23L35 28', .9), 13),
  relic('arc-6', T.antiheal, L('M22 82Q20 66 22 56M50 82Q52 66 50 56', .5, 10) + P('M15 58Q14 40 19 40Q23 40 23 50L24 30Q28 27 30 31L31 46L33 24Q37 21 39 25L40 46L43 28Q47 25 49 30L48 50Q53 40 57 43Q58 50 50 62Q45 70 36 70Q20 70 15 58Z', dome(.95, .4, 50, 70)) + `<circle cx="36" cy="55" r="7" fill="${g(.12)}"/>` + P('M14 72H58V82H14Z', dome(.9, .4)), dot(36, 55, 6) + W('M36 20V8M27 24L22 13M45 24L50 13', .9), 15),
  relic('arc-7', T.antiheal, P('M14 14H58Q58 42 40 47L40 62Q50 65 52 73H20Q22 65 32 62L32 47Q14 42 14 14Z', dome(.95, .4, 38, 30)) + `<ellipse cx="36" cy="15" rx="22" ry="5" fill="${g(.12)}"/>` + `<circle cx="36" cy="54" r="5" fill="${dome(1, .5)}"/>` + `<circle cx="36" cy="31" r="6" fill="${dome(.3, .9)}"/>` + half(L('M16 20Q6 22 9 32Q11 38 19 36', .75, 3)), `<ellipse cx="36" cy="15" rx="20" ry="4" fill="#fff"/>` + dot(36, 31, 3.4) + W('M50 16Q55 30 51 40', 1.8) + dot(51, 46, 1.6) + W('M30 11Q27 5 31 1M41 11Q45 5 40 0', 1), 17),
  relic('arc-8', T.trick, ['M26 26A15 15 0 1 0 26 56A15 15 0 1 0 26 26Z', 'M46 26A15 15 0 1 0 46 56A15 15 0 1 0 46 26Z'].map((d, i) => L(d, .5, 8) + L(d, .95, 3)).join('') + L('M22 27A15 15 0 0 1 40 46', .95, 6) + half(P('M4 38L-2 41L4 44Z', g(.8))) + P('M36 62L40 74L36 86L32 74Z', dome(1, .4)) + L('M36 56V62', .7, 2), W('M36 30Q30 41 36 52Q42 41 36 30', 1.4) + dot(36, 74, 2.4), 19),
  relic('arc-9', T.trick, P('M36 8Q58 10 57 36Q56 60 36 74Q16 60 15 36Q14 10 36 8Z', dome(.95, .4)) + half(P('M41 30Q49 25 54 31Q48 37 41 34Z', g(.08))) + P('M36 28L40 46H32Z', dome(1, .6)) + P('M27 53Q36 49 45 53Q36 59 27 53Z', g(.4)) + L('M30 48V60M36 47V61M42 48V60', 1, 1.8) + L('M36 9V24M24 14Q26 22 22 26M48 14Q46 22 50 26', .35, 1.1), half(dot(47.5, 31.5, 2.4)) + W('M30 48V60M36 47V61M42 48V60', .8), 21),
  relic('arc-10', T.trick, P('M17 12H55V20H17Z M17 66H55V74H17Z', dome(1, .5)) + half(P('M19 20H23V66H19Z', g(.7)) + `<circle cx="21" cy="43" r="3.4" fill="${g(1)}"/>`) + P('M26 20H46Q46 36 38 43Q46 50 46 66H26Q26 50 34 43Q26 36 26 20Z', dome(.55, .9)) + P('M29 66Q30 56 36 52Q42 56 43 66Z', g(1)), P('M29 66Q30 57 36 53Q42 57 43 66Z', '#fff') + P('M30 28H42Q41 36 36 41Q31 36 30 28Z', '#bbb') + W('M36 41V54', 1), 23),
  relic('arc-11', T.trick, L('M30 12A6 6 0 0 1 42 12', .8, 3.4) + P('M36 12Q50 15 51 34Q52 50 60 58V63H12V58Q20 50 21 34Q22 15 36 12Z', dome(.95, .35, 40, 30)) + P('M12 60H60V66H12Z', g(.95)) + `<circle cx="36" cy="71" r="6" fill="${dome(1, .5)}"/>` + L('M22 44H50M23 39H49', .3, 1.2) + P('M36 21L39 29L36 36L33 29Z', g(.15)), P('M36 22L38.5 29L36 35L33.5 29Z', '#fff') + dot(36, 71, 3) + half(W('M8 40Q4 50 8 60M3 36Q-3 50 3 64', 1.1)), 25),
];

// ---- race busts, 100 x 100
const bust = (name, el, tint, body, glow, seed) => { const d = take(); return { name, w: 300, h: 300, tint, q: .84, u: { kind: 3, el, seed }, height: doc('0 0 100 100', body, d), mask: doc('0 0 100 100', white(body)), glow: doc('0 0 100 100', glow), soft: [[.5, .35], [2.6, .65]] }; };
const socket = (x, y, rx, ry, rotA = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${g(.05)}" transform="rotate(${rotA} ${x} ${y})"/>`;
const busts = [
  bust('race-0', 0, [1, .36, .12],
    mir(P('M50 78Q22 74 4 86L0 100H50Z', dome(.6, .25)) + P('M8 84L2 66L18 80Z M20 80L16 62L30 77Z', dome(.9, .4))) + P('M38 60H62L64 84H36Z', g(.35)) +
    mir(P('M34 30Q14 32 9 12Q8 4 14 2Q15 16 28 17Q38 18 40 26Z', dome(.95, .4)) + L('M13 10L18 8M15 17L20 13M22 22L25 16', .3, 1)) +
    P('M50 18Q70 18 71 40L66 58L56 74L50 77L44 74L34 58L29 40Q30 18 50 18Z', dome(.95, .4)) + mir(P('M52 41L70 34L68 42L55 46Z', dome(1, .6)) + socket(60, 47, 6.5, 3.4, -18) + P('M58 54L67 50L62 62Z', g(.45))) + P('M50 40L54 57H46Z', dome(1, .65)) + P('M41 64Q50 60 59 64Q50 71 41 64Z', g(.12)) + L('M44 63V67M48 62V68M52 62V68M56 63V67', .85, 1.1),
    mir(P('M54 49L65 44L62 50Z', '#fff')) + W('M50 20L47 28L52 34M50 88L46 80M30 92L36 84M72 90L66 84', .9) + W('M43 65Q50 62 57 65', 1.1) + W('M36 58L41 54M64 58L59 54', .6), 3),
  bust('race-1', 1, [.22, .66, 1],
    mir(P('M50 80Q26 78 10 90L6 100H50Z', dome(.6, .25)) + P('M31 46L6 20L10 36L0 38L10 50L2 58L14 62L10 72L33 64Z', dome(.75, .3)) + L('M31 48L8 24M31 51L4 40M31 55L6 57M32 60L13 69', .95, 1.3)) + P('M40 62H60L64 86H36Z', g(.4)) +
    P('M50 2Q58 16 55 34H45Q42 16 50 2Z', dome(1, .4)) + P('M50 14Q74 16 72 44Q70 66 50 80Q30 66 28 44Q26 16 50 14Z', dome(.95, .4)) + mir(socket(61, 45, 7.5, 6, -20) + L('M60 34Q68 33 71 39', .95, 2.2) + L('M63 68L68 62M60 72L66 66', .2, 1.2)) + P('M50 42L52.5 57H47.5Z', dome(.95, .7)) + L('M43 67Q50 64 57 67', .15, 1.8) + L('M50 14V30M44 17Q42 24 44 30M56 17Q58 24 56 30', .5, 1),
    mir(`<ellipse cx="61" cy="45" rx="4.6" ry="3.4" fill="#fff" transform="rotate(-20 61 45)"/>` + dot(66, 56, .8) + dot(63, 59, .7) + dot(40, 24, .8)) + dot(50, 24, 1.8) + mir(W('M12 27L24 40M8 41L22 47', .5)), 5),
  bust('race-2', 2, [.72, .78, .28],
    mir(P('M50 74L30 70L6 78L-2 100H50Z', dome(.6, .3)) + P('M4 80L10 62L28 64L30 76Z', dome(.9, .45)) + P('M14 60L20 50L27 62Z', dome(.8, .4))) + P('M34 60H66L70 82H30Z', g(.35)) +
    P('M30 18L44 8L60 10L72 22L76 50L68 72L52 80L36 74L25 54Z', g(.55)) + P('M30 18L44 8L46 30L28 38Z', g(.85)) + P('M44 8L60 10L58 30L46 30Z', g(.98)) + P('M60 10L72 22L74 40L58 30Z', g(.7)) + P('M26 40L46 34L48 42L28 48Z', g(1)) + P('M54 42L56 34L75 41L74 48Z', g(.92)) + socket(38, 50, 7, 4, 6) + socket(63, 50, 7, 4, -6) + P('M46 40H56L58 58L44 58Z', g(.95)) + P('M27 56L42 60L40 74L34 70Z', g(.78)) + P('M75 54L60 60L62 74L68 70Z', g(.62)) + P('M40 64L62 64L58 78L52 80L44 77Z', g(.88)) + L('M41 66H61', .1, 2.4),
    `<ellipse cx="38" cy="50" rx="3.6" ry="2" fill="#fff"/><ellipse cx="63" cy="50" rx="3.6" ry="2" fill="#fff"/>` + W('M50 12L47 20L52 26L49 33M70 26L65 32M30 60L35 66L33 71M20 84L26 90L22 97M78 82L74 90L80 96', .8), 7),
  bust('race-3', 3, [.5, .95, .92],
    [0, 1, 2].map(k => mir(Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${20 + i * 19 - k * 7} 50 ${66 + k * 3})">${P(`M50 ${66 + k * 3}Q44 ${88 - k * 5} 50 ${112 - k * 9}Q56 ${88 - k * 5} 50 ${66 + k * 3}Z`, dome(.5 + k * .15, .2 + k * .1))}</g>`).join(''))).join('') +
    P('M50 4Q80 8 78 44Q76 64 66 72H34Q24 64 22 44Q20 8 50 4Z', dome(.7, .3)) + mir(L('M55 6Q72 14 72 40Q71 56 64 68', .85, 1.8)) + P('M50 14Q68 18 68 40Q68 52 60 58H40Q32 52 32 40Q32 18 50 14Z', dome(.8, .35)) +
    P('M38 44Q50 36 62 44Q60 62 50 92Q40 62 38 44Z', dome(1, .45, 40, 25)) + L('M50 42Q51 64 50 88', .4, 1) + mir(`<circle cx="61" cy="38" r="8" fill="${dome(1, .7)}"/><circle cx="61" cy="38" r="5.4" fill="${g(.05)}"/>` + dot(57, 50, .1) + L('M56 52L55 58', .2, 1)) + P('M50 14L53 30H47Z', dome(1, .5)),
    mir(dot(61, 38, 4)) + W('M50 16V26', .9), 9),
  bust('race-4', 4, [1, .8, .36],
    Array.from({ length: 24 }, (_, i) => `<g transform="rotate(${i * 15} 50 38)">${P(i % 2 ? 'M48.5 4H51.500L50 -6Z' : 'M47.5 4H52.500L50 -14Z', g(.85))}</g>`).join('') + `<circle cx="50" cy="38" r="35" fill="none" stroke="${g(.6)}" stroke-width="5"/><circle cx="50" cy="38" r="35" fill="none" stroke="${g(1)}" stroke-width="1.5"/>` +
    mir(P('M50 72Q24 72 8 88L4 100H50Z', dome(.7, .3)) + L('M30 78Q24 88 24 100M40 76Q37 88 38 100', .3, 1.4)) + P('M50 12Q76 14 74 48Q74 64 82 80H18Q26 64 26 48Q24 14 50 12Z', dome(.85, .4)) + mir(L('M56 15Q71 22 69 48Q69 62 75 78', .35, 1.3)) + P('M50 23Q66 25 65 44Q64 62 50 73Q36 62 35 44Q34 25 50 23Z', dome(1, .5)) +
    mir(L('M53.5 44Q59 40 63 44', .85, 1.6) + socket(58, 47, 4.8, 2.4, 0) + L('M53.5 48Q58 51 62.5 47', .75, 1)) + P('M50 42L52.5 56H47.500Z', dome(1, .75)) + P('M44.5 62Q50 59 55.5 62Q50 66.5 44.5 62Z', g(.55)) + P('M33 27L36 12L42 21L50 6L58 21L64 12L67 27Q50 20 33 27Z', dome(1, .55)),
    mir(W('M55 47.500Q58 49.5 61.5 47', 1.2) + W('M58.5 50L58 60', .7)) + dot(50, 17, 2) + `<circle cx="50" cy="38" r="35" fill="none" stroke="#999" stroke-width="1"/>`, 11),
  bust('race-x', 5, [.95, .78, .5],
    mir(P('M50 60Q24 66 6 86L0 100H50Z', dome(.6, .2)) + L('M34 72Q22 84 20 100M42 74Q36 86 37 100', .75, 2.2)) + P('M50 -2Q84 14 82 56Q80 74 70 84Q50 94 30 84Q20 74 18 56Q16 14 50 -2Z', dome(.85, .3, 50, 20)) + mir(L('M52 0Q77 16 75 54Q74 70 66 80', .95, 2.4)) + P('M50 14Q68 24 67 52Q66 70 50 80Q34 70 33 52Q32 24 50 14Z', g(.04)) + L('M41 40Q41 29 50 29Q60 29 60 39Q60 46 50 50V58', .9, 5) + `<circle cx="50" cy="67" r="3.6" fill="${g(.9)}"/>`,
    W('M41 40Q41 29 50 29Q60 29 60 39Q60 46 50 50V58', 3.4) + dot(50, 67, 2.8), 17),
  bust('race-5', 5, [.74, .34, 1],
    mir(P('M50 60Q24 66 6 86L0 100H50Z', dome(.6, .2)) + L('M34 72Q22 84 20 100M42 74Q36 86 37 100', .75, 2.2)) + P('M50 -2Q84 14 82 56Q80 74 70 84Q50 94 30 84Q20 74 18 56Q16 14 50 -2Z', dome(.85, .3, 50, 20)) + mir(L('M52 0Q77 16 75 54Q74 70 66 80', .95, 2.4) + L('M58 6Q82 28 79 60', .35, 1.2)) + P('M50 14Q68 24 67 52Q66 70 50 80Q34 70 33 52Q32 24 50 14Z', g(.04)) +
    P('M50 34Q62 38 61 54Q59 68 50 74Q41 68 39 54Q38 38 50 34Z', dome(.42, .06)) + mir(socket(56, 50, 4.5, 3, -14)) + P('M50 54L52 61H48Z', g(.05)) + L('M44 66V70M47 67V72M50 67V73M53 67V72M56 66V70', .3, 1) + P('M50 84L56 91L50 98L44 91Z', dome(1, .5)),
    mir(`<ellipse cx="56" cy="50" rx="3.4" ry="1.7" fill="#fff" transform="rotate(-14 56 50)"/>`) + dot(50, 91, 2.6) + W('M28 60Q22 74 26 86M74 62Q80 74 73 88', .5), 13),
];

// ---- metal frames. "cut" keeps only the metal, so the picture behind shows through.
const metal = (name, w, h, vb, body, tint = [.62, .6, .66], q = .86, seed = 4, glow = '') => { const d = take(); return { name, w, h, q, cut: true, tint, u: { kind: 1, seed }, height: doc(vb, body, d), mask: doc(vb, white(body)), glow: doc(vb, glow), soft: [[.4, .6], [1.6, .4]] }; };
const win = 'M22 404V178C24 104 98 60 180 24C262 60 336 104 338 178V404Q338 412 330 412H30Q22 412 22 404Z';
const half36 = s => s + `<g transform="translate(360 0) scale(-1 1)">${s}</g>`;
const frameBody = P(`M14 0H346Q360 0 360 14V486Q360 500 346 500H14Q0 500 0 486V14Q0 0 14 0Z ${win}`, g(.42), 'fill-rule="evenodd"') +
  L('M14 5H346Q355 5 355 14V486Q355 495 346 495H14Q5 495 5 486V14Q5 5 14 5Z', .95, 5) + L(win, .95, 6) + L('M13 404V176C15 96 92 50 180 12C268 50 345 96 347 176V404', .7, 2.5) +
  half36([[30, 150, -60], [52, 116, -45], [86, 84, -36], [124, 58, -28]].map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})">${P('M-9 2Q-8 -12 0 -15Q8 -12 9 2Q0 -4 -9 2Z', dome(1, .5))}</g>`).join('') +
    L('M14 236Q22 250 14 264M14 300Q22 314 14 328', .9, 3) + `<circle cx="14" cy="282" r="5" fill="${dome(1, .5)}"/>`) +
  P('M180 2L192 20L180 40L168 20Z', dome(1, .45)) + P('M14 420H346V486H14Z', g(.16)) + L('M16 420H344V484H16Z', .9, 4) + half36(P('M14 420L36 452L14 484Z', dome(.95, .5))) +
  half36(`<circle cx="50" cy="52" r="47" fill="${g(.55)}"/><circle cx="50" cy="52" r="44" fill="none" stroke="${g(1)}" stroke-width="5"/><circle cx="50" cy="52" r="36" fill="${g(.08)}"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => `<g transform="rotate(${a} 50 52)">${P('M46 7L50 -3L54 7Z', g(.95))}</g>`).join(''));
// The small hand card: a plain, heavy border. Its numbers are drawn by the game so they stay readable.
const winS = 'M26 474V150C28 96 104 62 180 26C256 62 332 96 334 150V474Z';
const frameS = P(`M16 0H344Q360 0 360 16V484Q360 500 344 500H16Q0 500 0 484V16Q0 0 16 0Z ${winS}`, g(.4), 'fill-rule="evenodd"') +
  L('M16 7H344Q353 7 353 16V484Q353 493 344 493H16Q7 493 7 484V16Q7 7 16 7Z', 1, 8) + L(winS, 1, 9) + half36(P('M6 300L30 322L6 344Z', dome(1, .5)) + P('M70 104Q66 74 88 62Q96 80 118 74Q104 96 70 104Z', dome(1, .4)) + P('M130 72Q130 48 150 42Q152 54 166 50Q156 68 130 72Z', dome(1, .4))) + P('M180 0L200 26L180 58L160 26Z', dome(1, .45));
const hexPts = r => Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3 - Math.PI / 2; return [200 + r * Math.cos(a), 200 + r * Math.sin(a)]; });
const hexD = r => 'M' + hexPts(r).map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
const hexBody = P(hexD(182) + hexD(150), g(.42), 'fill-rule="evenodd"') + L(hexD(180), .95, 6) + L(hexD(152), .95, 5) + L(hexD(166), .2, 4) +
  Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 200 200)">${P('M200 0L211 24L228 38L200 62L172 38L189 24Z', dome(1, .4))}${P('M160 48Q180 30 200 34Q220 30 240 48Q220 44 200 58Q180 44 160 48Z', dome(.8, .4))}</g>`).join('');
const panelBody = P('M8 0H112L120 8V112L112 120H8L0 112V8Z', g(.12)) + L('M10 3H110L117 10V110L110 117H10L3 110V10Z', .9, 3.4) + L('M16 9H104L111 16V104L104 111H16L9 104V16Z', .5, 1.6) +
  [0, 90, 180, 270].map(a => `<g transform="rotate(${a} 60 60)">${P('M1 1H26Q16 6 14 14Q6 16 1 26Z', dome(1, .5))}<circle cx="8" cy="8" r="3.2" fill="${g(.1)}"/></g>`).join('');
const logoBody = P(hexD(150) + hexD(128), g(.4), 'fill-rule="evenodd"') + L(hexD(150), .95, 6) + L(hexD(130), .9, 4) + Array.from({ length: 6 }, (_, i) => `<g transform="rotate(${i * 60} 200 200)">${P('M200 4L214 46L200 74L186 46Z', dome(1, .4))}${L('M200 74V118', .6, 4)}</g>`).join('') +
  `<circle cx="200" cy="200" r="84" fill="none" stroke="${g(.5)}" stroke-width="16"/><circle cx="200" cy="200" r="91" fill="none" stroke="${g(1)}" stroke-width="4"/><circle cx="200" cy="200" r="76" fill="none" stroke="${g(1)}" stroke-width="4"/><circle cx="200" cy="200" r="74" fill="${g(0)}"/>` +
  P('M228 60L150 214H192L168 338L258 180H212Z', dome(1, .45));
const logoGlow = P('M226 70L152 212H194L172 326L255 182H210Z', '#fff');
const frames = [
  metal('frame', 360, 500, '0 0 360 500', frameBody), metal('frame-arc', 360, 500, '0 0 360 500', frameBody, [.95, .66, .3]),
  metal('frame-s', 360, 500, '0 0 360 500', frameS), metal('frame-s-arc', 360, 500, '0 0 360 500', frameS, [.95, .66, .3]),
  metal('hex', 400, 400, '0 0 400 400', hexBody),
  { ...metal('panel', 240, 240, '0 0 120 120', panelBody, [.36, .35, .42]) }, { ...metal('panel-red', 240, 240, '0 0 120 120', panelBody, [1, .16, .12]) },
  metal('logo', 480, 480, '0 0 400 400', logoBody, [.75, .12, .1], .86, 4, logoGlow),
  { ...metal('icon', 432, 432, '-100 -100 600 600', logoBody, [1, .2, .14], .9, 6, logoGlow), cut: false },
];
export const shapes = [...relics, ...busts, ...frames];
