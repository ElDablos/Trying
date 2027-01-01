// Paints every picture in the game:  node hexwake/tools/art/render.mjs [name filter]
// Needs Playwright with Chromium. Output goes to src/main/assets/game/art/*.webp
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { shapes } from './shapes.mjs';
const here = new URL('.', import.meta.url), out = new URL('../../src/main/assets/game/art/', here);
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
mkdirSync(out, { recursive: true });
const jobs = shapes.map(x => ({ seed: 1, ...x }));   // spells are painted by cards.mjs, the halls by halls.mjs
// The second copy of an arcana lies in another place, turned and closer.
for (const x of jobs.filter(x => /^arc-(\d|1[01])$/.test(x.name))) { const n = +x.name.slice(4); jobs.push({ ...x, name: x.name + '-b', place: (n + 1) % 3, turn: n % 2 ? .22 : -.22 }); }
const backs = Object.fromEntries(['heal', 'guard', 'antiheal', 'trick'].flatMap(k => [0, 1, 2].map(n => k + '-' + n)).map(k => [k, 'data:image/webp;base64,' + readFileSync(new URL(`altar-${k}.webp`, here)).toString('base64')]));
const pick = process.argv[2], dir = process.argv[3] ? new URL('file://' + process.argv[3] + '/') : out, todo = jobs.filter(j => !pick || new RegExp(pick).test(j.name));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
await Promise.all([0, 1, 2, 3].map(async lane => {
  const pg = await b.newPage(); pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
  await pg.evaluate(src => {
    const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true }), P = gl.createProgram();
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
    sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, src); gl.linkProgram(P); gl.useProgram(P);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/svg+xml,' + encodeURIComponent(s); });
    window.paint = async j => {
      const S = 1.5, W = Math.round(j.w * S), H = Math.round(j.h * S); cv.width = W; cv.height = H; gl.viewport(0, 0, W, H);
      const U = n => gl.getUniformLocation(P, n); gl.uniform2f(U('res'), W, H);
      for (const k of ['el', 'two', 'form', 'seed', 'kind', 'gild']) gl.uniform1f(U(k), j.u[k] || 0);
      gl.uniform3f(U('tint'), ...(j.tint || [1, 1, 1]));
      if (j.height) {   // red = height, green = glow, blue = mask
        const t = document.createElement('canvas'); t.width = W; t.height = H; const x = t.getContext('2d', { willReadFrequently: true });
        const px = async (svg, blur) => { x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.fillStyle = '#000'; x.fillRect(0, 0, W, H); const im = await load(svg); x.globalCompositeOperation = 'lighter'; for (const [b, a] of blur) { x.filter = `blur(${b * S}px)`; x.globalAlpha = a; x.save(); if (j.turn) { x.translate(W / 2, H * .46); x.rotate(j.turn); x.scale(1.13, 1.13); x.translate(-W / 2, -H * .46); } x.drawImage(im, 0, 0, W, H); x.restore(); } x.globalAlpha = 1; return x.getImageData(0, 0, W, H).data; };
        const h = await px(j.height, j.soft || [[.8, .4], [4, .6]]), g = await px(j.glow, [[1, .8], [7, .8], [22, .6]]), m = await px(j.mask, [[.6, 1]]);
        const d = new ImageData(W, H); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = h[i]; d.data[i + 1] = g[i]; d.data[i + 2] = m[i]; d.data[i + 3] = 255; }
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d);
        for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.uniform1i(U('back'), 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      if (j.back) { const im = new Image(); im.src = j.src; await im.decode(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish();
      const o = document.createElement('canvas'); o.width = j.w; o.height = j.h; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, j.w, j.h);
      if (j.cut) { c.globalCompositeOperation = 'destination-in'; c.drawImage(await load(j.mask.replace('<rect width="100%" height="100%" fill="#000"/>', '')), 0, 0, j.w, j.h); }
      return o.toDataURL('image/webp', j.q || .8).split(',')[1];
    };
  }, readFileSync(new URL('scene.glsl', here), 'utf8'));
  for (let i = lane; i < todo.length; i += 4) { const d = Buffer.from(await pg.evaluate(j => window.paint(j), { ...todo[i], src: backs[todo[i].back + '-' + (todo[i].place ?? todo[i].name.replace(/\D/g, '') % 3)] }), 'base64'); writeFileSync(todo[i].name === 'icon' ? new URL('../../src/main/res/drawable-nodpi/ic_launcher_art.webp', here) : new URL(todo[i].name + '.webp', dir), d); }
}));
await b.close(); console.log(todo.length, 'pictures');
