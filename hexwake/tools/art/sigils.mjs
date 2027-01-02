// Carves the sigils into one sheet and the frames of the menus:  node hexwake/tools/art/sigils.mjs [out dir]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { ARCANA } from '../../src/main/assets/game/engine.js';
import { sigils } from './glyphs.mjs';
const { chromium } = createRequire(process.env.PW_ROOT || '/opt/node-tools/')('playwright');
const out = process.argv[2] ? new URL('file://' + process.argv[2] + '/') : new URL('../../src/main/assets/game/art/', import.meta.url);
const all = sigils(ARCANA.map(k => k.group)), COLS = 8, ROWS = Math.ceil(all.length / COLS), Z = 192;
const frag = `precision highp float;uniform vec2 res;uniform float kind,shape,seed;uniform vec3 hue;uniform sampler2D tex;
#define PI 3.14159265
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float h1(vec2 p){p=fract(p*vec2(123.34,456.21)+seed*.13);p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ns(p);p=rot(.62)*p*2.03+17.1;a*=.5;}return v;}
bool S(float k){return abs(shape-k)<.5;} bool K(float k){return abs(kind-k)<.5;}
float lobes(float a,float n){float s=2.*PI/n;return abs(mod(a+s*.5,s)-s*.5)/s*2.;}   // 0 at a tip, 1 between
float bx(vec2 p,vec2 b){vec2 q=abs(p)-b;return length(max(q,0.))+min(max(q.x,q.y),0.);}
vec2 P;   // half size in units, short side = 1
float edge(vec2 p){float r=length(p),a=atan(p.y,p.x);
 if(K(0.)){
  if(S(0.)){float l=lobes(a+.10*sin(r*9.),12.);return r-.82-.15*pow(1.-l,2.2);}          // tongues of fire
  if(S(1.))return r-.89-.050*cos(a*10.);                                                 // waves
  if(S(2.)){float s=PI/4.,k=mod(a+PI/8.,s)-s*.5;return r*cos(k)-.885+.018*ns(p*9.);}      // cut stone
  if(S(3.)){float l=fract(a/(2.*PI)*9.);return r-.80-.16*pow(l,1.6);}                     // feathers in a wheel
  if(S(4.)){float l=lobes(a,16.);float b=step(.5,fract(a/(2.*PI)*8.+.25));return r-.80-.165*max(0.,1.-l*1.5);}   // rays
  if(S(5.)){float l=lobes(a+PI/2.,7.);return r-.93+.13*pow(1.-l,2.)*.9;}                   // crescents bitten out
  if(S(6.)){float l=lobes(a,4.),q=1e3;for(int i=0;i<4;i++){float g=float(i)*PI*.5;q=min(q,length(p-.44*vec2(cos(g),sin(g)))-.49);}return max(min(q,bx(rot(PI/4.)*p,vec2(.58))),r-.95);}   // gothic quatrefoil
  if(S(7.)){float s=PI/3.,k=mod(a,s)-s*.5;return min(r*cos(k)-.80,r-.80-.17*pow(1.-lobes(a,6.),3.));}   // six points
  if(S(8.)){vec2 q=vec2(abs(p.x),p.y);float d=max(q.x-.82,abs(q.y-.10)-.78);d=max(d,dot(q-vec2(.82,-.25),normalize(vec2(.85,-1.))));d=max(d,-(length(q-vec2(.90,.98))-.24));return d;}   // a shield
  return r-.93;}
 if(K(1.))return abs(r-.83)-.095-.075*pow(1.-lobes(a,8.),5.);                             // ring for medals
 if(K(2.)){vec2 q=abs(p)-P+.05;float d=max(q.y,q.x+abs(p.y)*.42);return max(d,-(length(vec2(q.x+.30,abs(p.y)-1.04))-.14));}   // pointed plate
 if(K(3.)){vec2 q=abs(p)-P+.05;float d=max(q.x,q.y);d=max(d,-(length(q)-.17));return d;}  // slab, corners bitten out
 vec2 q=abs(p)-P+.03;float d=max(q.x,q.y);float c=length(q+.10)-.13;return max(min(d,c),-(max(q.x,q.y)+.20));}   // frame for a portrait
float inner(){return K(0.)?.115:K(2.)?.10:K(3.)?.075:.2;}
float H(vec2 p){float e=-edge(p),w=inner();
 if(K(1.)||K(4.)){float m=K(1.)?.095:.10;float h=sqrt(clamp(1.-pow(1.-min(e/m,1.),2.),0.,1.))*.16;if(K(1.)){float a=atan(p.y,p.x);h+=.05*smoothstep(.055,.02,length(vec2(lobes(a+PI/8.,8.)*PI/8.*.83,length(p)-.83)));h-=.03*smoothstep(.02,.0,abs(length(p)-.77));}else{vec2 q=abs(p)-P+.03;h-=.045*smoothstep(.03,.0,abs(max(q.x,q.y)+.10));h+=.12*smoothstep(.12,.0,length(q+.10));}return h;}
 float t=clamp(e/w,0.,1.),rim=.17*sin(t*PI);if(t>=1.)rim=0.;float h=rim+(t>=1.?.02-.05*smoothstep(0.,.35,e-w):0.);
 rim=smoothstep(w+.035,w,e);h-=.03*smoothstep(.02,.0,abs(e-w-.045));
 if(K(0.)){float a=atan(p.y,p.x),n=S(6.)?4.:S(7.)?6.:S(8.)?0.:8.;if(n>0.&&!S(9.)){float l=lobes(a+PI/n,n)*PI/n*length(p);h+=.07*smoothstep(.065,.01,length(vec2(l,e-w*.5)));}
  vec3 g=texture2D(tex,p*.5+.5).rgb;float in1=smoothstep(w,w+.1,e);h+=in1*(.10*smoothstep(.25,.75,g.r)+.16*smoothstep(.15,1.,g.g));}
 if(K(3.)){vec2 q=abs(p)-P+.05;vec2 z=q+.20;float f=min(length(z)-.045,min(length(z+vec2(.13,.0))-.028,length(z+vec2(0.,.13))-.028));h+=.10*smoothstep(.02,-.03,f);}
 if(K(2.)){vec2 q=abs(p)-P+.05;h+=.10*smoothstep(.08,.0,length(vec2(q.x+.40,p.y)));}
 return h;}
vec3 env(vec3 r){vec3 c=mix(vec3(.05,.045,.06),vec3(.34,.35,.44),smoothstep(-.3,.9,r.y));c+=vec3(1.1,1.1,1.2)*smoothstep(.25,.05,abs(r.x+.40))*smoothstep(-.1,.35,r.y);return c+vec3(1.,.55,.22)*.8*smoothstep(-.05,-.7,r.y)*smoothstep(.9,.2,abs(r.x-.25));}
void main(){vec2 p=(gl_FragCoord.xy*2.-res)/min(res.x,res.y);P=res/min(res.x,res.y);float e=-edge(p),w=inner(),px=2./min(res.x,res.y),al=smoothstep(-px,px,e);
 vec2 d=vec2(.008,0.);vec3 n=normalize(vec3((H(p-d)-H(p+d)),(H(p-d.yx)-H(p+d.yx)),.016*1.15));float h=H(p),ao=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=.012*float(i)+.02;ao+=max(0.,H(p+r*vec2(cos(a),sin(a)))-h);}ao=clamp(1.-ao*.65,.25,1.);
 vec3 l=normalize(vec3(-.55,.72,.55)),v=vec3(0,0,1);float df=max(0.,dot(n,l)),sp=max(0.,dot(n,normalize(l+v))),gr=fbm(p*9.),fi=fbm(p*34.);
 bool gold=K(0.)?(S(4.)||S(7.)||S(8.)):K(1.)?shape<.5:shape>.5;vec3 gm=vec3(1.,.72,.30),ir=vec3(.52,.50,.58);vec3 mt=gold?gm:mix(ir,hue,K(0.)&&shape<5.5?.25:0.);if(shape>1.5&&!K(0.)&&shape<2.5)mt=vec3(.68,.52,1.);if(shape>2.5&&!K(0.))mt=vec3(.45,.78,1.);
 vec3 metal=mt*(.65+.5*gr)*(df*1.15+.14)*ao+mt*env(reflect(-v,n))*(1.1+.6*fi)*ao+mix(mt,vec3(1.),.5)*(pow(sp,38.)*1.7+pow(sp,8.)*.22);
 vec3 c=metal;
 if(!K(1.)&&!K(4.)){float in1=smoothstep(w+.005,w+.03,e);vec3 f;
  if(K(0.)){vec3 g=texture2D(tex,p*.5+.5).rgb;float gl=smoothstep(.30,.62,g.r);float r=length(p-vec2(-.05,.14));
   f=hue*(.95*smoothstep(1.0,.0,r)+.10)*(.55+.75*fbm(p*3.+3.))*(.6+.5*df);f+=hue*g.b*.75;f*=ao;f+=vec3(1.)*.16*pow(max(0.,1.-length(p-vec2(-.22,.46))*1.9),2.);f*=1.-.55*smoothstep(.05,.5,texture2D(tex,(p+vec2(-.045,.06))*.5+.5).g)*(1.-gl);
   vec3 lt=shape>5.5?mix(vec3(.96,.93,.88),hue,S(6.)||S(9.)?.06:.14):mix(vec3(1.,.97,.90),hue,.22);
   vec3 gm2=lt*(.55+.55*df+.20*gr)*mix(.72,1.,ao)+lt*env(reflect(-v,n))*.55+vec3(1.)*pow(sp,24.)*.5;f=mix(f,gm2,gl);}
  else if(K(2.)){f=(shape<.5?vec3(.075,.068,.09):hue*(.50+.35*smoothstep(-1.,1.,p.y)))*(.7+.6*gr);f+=vec3(1.)*.05*smoothstep(.2,1.,p.y);if(e-w>.0){vec2 q=abs(p)-P+.05;f=mix(f,metal,smoothstep(.085,.07,length(vec2(q.x+.40,p.y))));}}
  else {f=mix(vec3(.060,.053,.072),hue,.10)*(.75+.5*gr)*(.85+.25*smoothstep(-1.,1.,p.y));f+=hue*.10*smoothstep(.45,.0,e-w);vec2 q=abs(p)-P+.25;float k=min(length(q)-.045,min(length(q+vec2(.13,0.))-.028,length(q+vec2(0.,.13))-.028));f=mix(f,metal,smoothstep(.012,-.012,k));al*=mix(1.,.95,in1);}
  c=mix(metal,f,in1);}
 c=pow(clamp(c,0.,1.),vec3(.92));gl_FragColor=vec4(c,al);}`;
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await b.newPage();
pg.on('console', m => m.text().includes('GPU stall') || console.log(m.text())); pg.on('pageerror', e => console.log(e.message));
await pg.evaluate(src => {
  const cv = document.createElement('canvas'), gl = cv.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false }), P = gl.createProgram();
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.log(gl.getShaderInfoLog(x)); gl.attachShader(P, x); };
  sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0,1);}'); sh(gl.FRAGMENT_SHADER, src); gl.linkProgram(P); gl.useProgram(P);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(P, n), tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const N = 512;
  const glyph = async (g, size, dy) => {   // red: the cut, green: its bevel, blue: its glow
    const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="${N}" height="${N}">${g}</svg>`); await i.decode();
    const at = blur => { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, N, N); x.filter = `blur(${blur}px)`; const s = N * size; x.drawImage(i, (N - s) / 2, (N - s) / 2 + N * dy, s, s); return x.getImageData(0, 0, N, N).data; };
    const [r, e, l] = [at(2), at(11), at(34)], o = new ImageData(N, N); for (let k = 0; k < N * N * 4; k += 4) { o.data[k] = r[k]; o.data[k + 1] = e[k]; o.data[k + 2] = l[k]; o.data[k + 3] = 255; }
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o);
  };
  const paint = (kind, shape, hue, w, h, seed) => { const X = 3; cv.width = w * X; cv.height = h * X; gl.viewport(0, 0, w * X, h * X); gl.uniform2f(U('res'), w * X, h * X); gl.uniform1f(U('kind'), kind); gl.uniform1f(U('shape'), shape); gl.uniform1f(U('seed'), seed); gl.uniform3f(U('hue'), ...hue); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish(); };
  const middle = Z => {   // how far a plate has to move to lie exactly in the middle of its place
    const t = document.createElement('canvas'); t.width = t.height = Z; const x = t.getContext('2d'); x.drawImage(cv, 0, 0, Z, Z); const d = x.getImageData(0, 0, Z, Z).data; let l = Z, r = 0, u = Z, b = 0;
    for (let j = 0; j < Z; j++) for (let i = 0; i < Z; i++) if (d[(j * Z + i) * 4 + 3] > 110) { l = Math.min(l, i); r = Math.max(r, i + 1); u = Math.min(u, j); b = Math.max(b, j + 1); }
    return [(Z - l - r) / 2, (Z - u - b) / 2];
  };
  window.sheet = async (all, COLS, ROWS, Z) => {
    const o = document.createElement('canvas'); o.width = COLS * Z; o.height = ROWS * Z; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high';
    for (let i = 0; i < all.length; i++) { const a = all[i]; await glyph(a.g, a.shape === 8 ? .54 : a.shape === 6 ? .58 : a.shape === 9 ? .60 : .585, a.shape === 8 ? -.02 : 0); paint(0, a.shape, a.hue, Z, Z, i + 3); const [dx, dy] = middle(Z); c.drawImage(cv, i % COLS * Z + dx, Math.floor(i / COLS) * Z + dy, Z, Z); }
    return o.toDataURL('image/webp', .9).split(',')[1];
  };
  window.frame = (kind, shape, hue, w, h) => { paint(kind, shape, hue, w, h, 5); const o = document.createElement('canvas'); o.width = w; o.height = h; const c = o.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(cv, 0, 0, w, h); return o.toDataURL('image/webp', .92).split(',')[1]; };
}, frag);
const save = (n, d) => writeFileSync(new URL(n + '.webp', out), Buffer.from(d, 'base64'));
save('sigils', await pg.evaluate(a => sheet(...a), [all, COLS, ROWS, Z]));
for (const [n, ...a] of [['ring', 1, 0, [0, 0, 0], 336, 336], ['ring-iron', 1, 1, [0, 0, 0], 336, 336], ['plate', 2, 0, [0, 0, 0], 400, 192], ['plate-on', 2, 1, [.62, .05, .07], 400, 192],
  ['slab', 3, 0, [.5, .5, .6], 320, 320], ['slab-gold', 3, 1, [.9, .55, .15], 320, 320], ['slab-violet', 3, 2, [.55, .3, 1], 320, 320], ['slab-blue', 3, 3, [.2, .6, 1], 320, 320], ['face', 4, 0, [0, 0, 0], 288, 288], ['face-gold', 4, 1, [0, 0, 0], 288, 288]]) save(n, await pg.evaluate(a => frame(...a), a));
await b.close(); console.log(all.length, 'sigils', COLS, ROWS);
