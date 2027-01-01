// Paints the spell cards:  node hexwake/tools/art/cards.mjs [name filter] [out dir] [scale]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { TWINS } from '../../src/main/assets/game/engine.js';
const here = new URL('.', import.meta.url), out = process.argv[3] ? new URL('file://' + process.argv[3] + '/') : new URL('../../src/main/assets/game/art/', here), X = +process.argv[4] || 1.5, W = 432, H = 600;
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const jobs = [], els = ['fire', 'water', 'earth', 'air', 'light', 'shadow'], forms = ['bolt', 'nova', 'shift', 'swell', 'invert', 'brand', 'chain', 'pierce', 'leech', 'judge', 'trade'];
const side = (j, i) => (i * 5 + j * 3) % 4 < 2 ? 1 : -1;   // which way a picture leans
// What each card shows: 0 caster, 1 star, 2 gate, 3 king, 4 hourglass, 5 skull, 6 chained orb, 7 sword, 8 claw, 9 angel, 10 pact, 11 dragon, 12 kraken,
// 13 bell, 14 throne, 15 coffin, 16 reaper, 17 raven, 18 tree, 19 spider, 21 chalice, 22 tower, 23 eye, 24 crown, 25 cage. No subject stands twice in the same place.
const SHOWS = [
  [0, 17, 2, 11, 4, 5, 6, 7, 21, 14, 10],
  [11, 12, 13, 3, 21, 5, 6, 16, 8, 9, 15],
  [16, 18, 2, 3, 15, 19, 12, 7, 8, 13, 10],
  [17, 1, 22, 11, 4, 23, 6, 0, 8, 9, 25],
  [0, 1, 2, 24, 21, 5, 13, 7, 19, 9, 14],
  [16, 1, 22, 18, 4, 23, 25, 19, 15, 24, 10],
];
// The stronger copy of each common spell has a picture of its own.
const ALSO = [
  [9, 18, 22, 3, 15, 8],
  [0, 1, 2, 24, 25, 23],
  [0, 1, 25, 14, 4, 5],
  [7, 12, 14, 3, 21, 5],
  [17, 11, 10, 3, 4, 23],
  [17, 11, 2, 3, 9, 5],
];
const PAIRS = [[11, 2], [1, 0], [24, 0], [23, 0], [18, 1], [2, 3], [4, 1], [12, 5], [9, 2], [22, 2], [6, 4], [16, 3]];   // the twins: [subject, place]
els.forEach((e, i) => forms.forEach((f, j) => jobs.push({ name: `${e}-${f}`, el: i, place: i, form: SHOWS[i][j], seed: 3 + i * 7 + j * 13, side: side(j, i) })));
els.forEach((e, i) => ALSO[i].forEach((form, j) => jobs.push({ name: `${e}-${forms[j]}-b`, el: i, place: i, form, seed: 47 + i * 11 + j * 17, side: -side(j, i) })));
for (let p = 0; p < 6; p++) { const here = [...SHOWS[p], ...ALSO[p], ...PAIRS.filter(x => x[1] === p).map(x => x[0])]; if (new Set(here).size < here.length) throw Error('a subject stands twice in ' + els[p]); }
TWINS.forEach(([a, b], i) => jobs.push({ name: `twin-${i}`, el: a, two: b + 1, place: PAIRS[i][1], form: PAIRS[i][0], seed: 101 + i * 9, side: i % 2 ? 1 : -1 }));
// Where the arcana lie: the same six places in the colour of their kind. render.mjs sets the relics in front.
[['heal', [.10, .85, .42]], ['guard', [.16, .46, 1]], ['antiheal', [1, .07, .20]], ['trick', [.58, .26, 1]]].forEach(([k, own], i) => [[2, 4, 1], [3, 5, 1], [0, 5, 2], [4, 5, 3]][i].forEach((place, n) => jobs.push({ name: `altar-${k}-${n}`, el: place, place, form: 20, seed: 11 + i * 6 + n * 5, side: n % 2 ? 1 : -1, own })));
const todo = jobs.filter(j => !process.argv[2] || new RegExp(process.argv[2]).test(j.name));
const src = '#define CARD\n' + readFileSync(new URL('hall.glsl', here), 'utf8').split('//==')[0] + readFileSync(new URL('cards.glsl', here), 'utf8');
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage();
pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
await pg.evaluate(src => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true }); let P, was = '';
  const build = key => {   // one program for each subject in each place
    if (key === was) return; was = key; if (P) gl.deleteProgram(P); P = gl.createProgram(); const [form, place] = key.split(' ');
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(key, gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
    sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, `#define FORM ${form}\n#define PLACE ${place}\n` + src); gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  };
  const U = n => gl.getUniformLocation(P, n);
  window.paint = (j, W, H, X) => {
    build(j.form + ' ' + j.place); const w = W * X, h = H * X, big = document.createElement('canvas'); big.width = w; big.height = h; cv.width = w; cv.height = 100; gl.viewport(0, 0, w, 100);
    gl.uniform2f(U('res'), w, h); gl.uniform3f(U('moon'), .6, .65, 1); gl.uniform3f(U('own'), ...(j.own || [-1, 0, 0])); for (const k of ['el', 'two', 'form', 'seed', 'side']) gl.uniform1f(U(k), j[k] || 0);
    const bx = big.getContext('2d'); for (let y = 0; y < h; y += 100) { gl.uniform2f(U('off'), 0, y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); bx.drawImage(cv, 0, h - y - 100); }
    const o = document.createElement('canvas'); o.width = W; o.height = H; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, W, H); return o.toDataURL('image/webp', .78).split(',')[1];
  };
}, src);
const t = Date.now(); let n = 0;
for (const j of todo) { const d = Buffer.from(await pg.evaluate(([j, W, H, X]) => paint(j, W, H, X), [j, W, H, X]), 'base64'); n += d.length; writeFileSync(new URL(j.name + '.webp', j.own ? here : out), d); }
await b.close(); console.log(todo.length, 'cards', n, (Date.now() - t) / 1000 + ' s');
