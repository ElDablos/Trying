// Paints the portraits:  node hexwake/tools/art/busts.mjs [name filter] [out dir] [scale]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const here = new URL('.', import.meta.url), out = process.argv[3] ? new URL('file://' + process.argv[3] + '/') : new URL('../../src/main/assets/game/art/', here), X = +process.argv[4] || 2;
const jobs = [0, 1, 2, 3, 4, 5].map(i => ({ name: `race-${i}`, form: 100 + i, place: i, el: i, side: i % 2 ? 1 : -1, seed: 5 + i * 9 }));
jobs.push({ name: 'race-x', form: 106, place: 5, el: 4, own: [.95, .68, .30], side: 1, seed: 71 });
for (let i = 0; i < 6; i++) jobs.push({ name: `boss-${i}`, form: 110 + i, place: i, el: i, side: i % 2 ? -1 : 1, seed: 33 + i * 11 });
jobs.push({ name: 'boss-6', form: 116, place: 4, el: 0, own: [1, .10, .16], side: 0, seed: 17 });
// Objects: what a charm, a vow, a hidden card or a round event looks like. [place, element]
const set = (name, first, list) => list.forEach(([place, el, own], i) => jobs.push({ name: `${name}-${i}`, form: first + i, place, el, own, side: i % 2 ? -1 : 1, seed: first + i * 7 }));
set('charm', 200, [[0, 0], [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [4, 0, [1, .10, .16]]]);
set('vow', 210, [[2, 2], [5, 3, [.35, .62, 1]], [0, 0, [1, .10, .10]], [4, 4], [3, 3], [4, 4, [.25, .95, .60]], [5, 5]]);
set('secret', 220, [[2, 2, [.95, .72, .25]], [4, 0, [1, .06, .12]], [5, 5], [0, 0], [3, 4, [1, .62, .18]], [3, 3], [5, 1, [.38, .52, 1]]]);
set('event', 230, [[5, 0], [1, 1], [3, 3], [4, 5, [.55, .60, .75]], [5, 2, [.70, .95, .20]], [0, 0], [4, 4], [3, 4], [5, 5]]);
jobs.push({ name: 'dark', form: 239, place: 5, el: 5, own: [1, .20, .10], side: 1, seed: 47 });
set('menu', 240, [[4, 4], [5, 5], [2, 0, [1, .62, .22]], [4, 5], [5, 0, [1, .30, .16]], [3, 0, [.10, .80, .72]]]);
jobs.push({ name: 'logo', form: 250, place: 4, el: 0, own: [1, .13, .09], side: 0, seed: 9, cut: true }, { name: 'icon', form: 250, place: 4, el: 0, own: [1, .13, .09], side: 0, seed: 9 });
const todo = jobs.filter(j => !process.argv[2] || new RegExp(process.argv[2]).test(j.name));
const cards = readFileSync(new URL('cards.glsl', here), 'utf8'), a = cards.indexOf('float hero(vec3 p){'), z = cards.indexOf('float map(vec3 p){');
const src = '#define CARD\n#define BUST\n' + readFileSync(new URL('hall.glsl', here), 'utf8').split('//==')[0] + cards.slice(0, a) + '/*HERO*/' + cards.slice(z);
const bust = readFileSync(new URL('busts.glsl', here), 'utf8'), h0 = bust.indexOf('float hero(vec3 p){'), h1 = bust.indexOf('void dress('), things = bust.slice(0, h0) + readFileSync(new URL('treasures.glsl', here), 'utf8') + bust.slice(h1);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage();
pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
await pg.evaluate(([src, bust, things]) => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false });
  window.paint = (j, W, X) => {
    const P = gl.createProgram(), U = n => gl.getUniformLocation(P, n);
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(j.name, gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
    sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, `${j.cut ? '#define CUT\n' : j.name === 'icon' ? '#define ICON\n' : ''}#define FORM ${j.form}\n#define PLACE ${j.place}\n` + src.replace('/*HERO*/', j.form < 200 ? bust : things)); gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const w = Math.round(W * X), strip = 48, big = document.createElement('canvas'); big.width = big.height = w; cv.width = w; cv.height = strip; gl.viewport(0, 0, w, strip);
    gl.uniform2f(U('res'), w, w); gl.uniform3f(U('moon'), .6, .65, 1); gl.uniform3f(U('own'), ...(j.own || [-1, 0, 0])); for (const k of ['el', 'form', 'seed', 'side']) gl.uniform1f(U(k), j[k] || 0);
    const bx = big.getContext('2d'); for (let y = 0; y < w; y += strip) { gl.uniform2f(U('off'), 0, y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); bx.clearRect(0, w - y - strip, w, strip); bx.drawImage(cv, 0, w - y - strip); } gl.deleteProgram(P);
    const o = document.createElement('canvas'); o.width = o.height = W; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, W, W); return o.toDataURL('image/webp', .86).split(',')[1];
  };
}, [src, bust, things]);
const t = Date.now(); for (const j of todo) writeFileSync(j.name === 'icon' && !process.argv[3] ? new URL('../../src/main/res/drawable-nodpi/ic_launcher_art.webp', here) : new URL(j.name + '.webp', out), Buffer.from(await pg.evaluate(([j, W, X]) => paint(j, W, X), [j, j.name === 'logo' ? 640 : j.name === 'icon' ? 648 : j.form < 200 ? 512 : 448, X]), 'base64'));
await b.close(); console.log(todo.length, 'portraits', (Date.now() - t) / 1000 + ' s');
