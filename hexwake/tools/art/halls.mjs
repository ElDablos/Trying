// Paints the halls:  node hexwake/tools/art/halls.mjs [scale] [name filter] [out dir]
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url), out = process.argv[4] ? new URL('file://' + process.argv[4] + '/') : new URL('../../src/main/assets/game/art/', here), X = +process.argv[2] || 1.5;
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const fire = [1, .46, .13];   // moon: the light from the side windows, glass: the great window
const HALLS = [
  ['hall', [.40, .56, 1], [.66, .62, 1], fire, 12, 1],
  ['hall-0', [.52, .50, .74], [1, .56, .20], [1, .42, .10], 8, 1.5],       // the Ashen Widow: ash and embers
  ['hall-1', [.20, .52, .80], [.28, .88, .86], [.60, .95, .80], 10, 2.4],   // the Drowner: under green water
  ['hall-2', [.44, .56, .62], [.70, .86, .42], fire, 6, .8],                // the Gargoyle: moss and old stone
  ['hall-3', [.50, .66, .90], [.76, .90, 1], [.66, .84, 1], 16, 1.4],       // the Crow King: cold wind
  ['hall-4', [.50, .50, .78], [1, .84, .48], [1, .66, .28], 14, .9],        // the Abbess: gold
  ['hall-5', [.42, .34, .95], [.84, .44, 1], [.74, .44, 1], 9, 1.9],        // the Nightmother: violet dark
  ['hall-6', [.34, .36, .66], [1, .17, .20], [1, .36, .12], 13, 1.5],       // Hexwake: blood moon
];
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage();
pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
await pg.evaluate(src => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true }), P = gl.createProgram();
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
  sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, src); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(P, n), F = 64;
  window.start = (X, [, moon, glass, flame, petals, mist]) => {
    const W = 720 * X, H = 1440 * X; cv.width = W; cv.height = F; gl.viewport(0, 0, W, F); gl.uniform2f(U('res'), W, H);
    gl.uniform3f(U('moon'), ...moon); gl.uniform3f(U('glass'), ...glass); gl.uniform3f(U('flame'), ...flame); gl.uniform1f(U('petals'), petals); gl.uniform1f(U('mist'), mist); gl.uniform1f(U('seed'), petals);
    window.big = document.createElement('canvas'); big.width = W; big.height = H; window.bx = big.getContext('2d');
  };
  window.strip = y => { gl.uniform2f(U('off'), 0, y); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); bx.drawImage(cv, 0, big.height - y - F); };   // in strips, so no single draw takes long
  window.done = () => { const o = document.createElement('canvas'); o.width = 1080; o.height = 2160; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(big, 0, 0, 1080, 2160); return o.toDataURL('image/webp', .74).split(',')[1]; };
}, readFileSync(new URL('hall.glsl', here), 'utf8'));
for (const h of HALLS.filter(h => !process.argv[3] || new RegExp(process.argv[3]).test(h[0]))) {
  const t = Date.now(); await pg.evaluate(([X, h]) => start(X, h), [X, h]);
  for (let y = 0; y < 1440 * X; y += 64) await pg.evaluate(y => strip(y), y);
  const d = Buffer.from(await pg.evaluate(() => done()), 'base64'); writeFileSync(new URL(h[0] + '.webp', out), d); console.log(h[0], d.length, (Date.now() - t) / 1000 + ' s');
}
await b.close();
