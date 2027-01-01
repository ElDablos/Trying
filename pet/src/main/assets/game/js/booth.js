// The photo booth: choose a place, a pose, some company and a frame, drag everybody about, then send the picture.
(() => {
  const SCENES = [['living', 'Living room'], ['kitchen', 'Kitchen'], ['bath', 'Bathroom'], ['bedroom', 'Bedroom'], ['garden', 'Garden'], ['park', 'Pocket Park', 'w'], ['beach', 'Pixel Beach', 'w'], ['woods', 'Whisper Woods', 'w'], ['ruins', 'Star Ruins', 'w'], ['burst', 'Superstar'], ['space', 'Outer space'], ['love', 'Valentine']];
  const POSES = [['Wave', { arms: 'wave', eye: 'happy', mouth: 'open' }], ['Hooray', { arms: 'up', eye: 'happy', mouth: 'open' }], ['In love', { arms: 'hold', eye: 'love', mouth: 'cat', blush: 1 }], ['Cheeky', { arms: 'out', eye: 'happy', mouth: 'tongue', blush: 1 }], ['Sit nicely', { sit: 1, eye: 'open', mouth: 'smile', arms: 'down' }], ['Wow', { arms: 'up', eye: 'wide', mouth: 'o' }], ['Grumpy', { arms: 'hold', eye: 'angry', mouth: 'frown' }], ['Dizzy', { arms: 'out', eye: 'dizzy', mouth: 'flat' }], ['Fast asleep', { sit: 1, eye: 'closed', mouth: 'flat', arms: 'down' }]];
  const FRAMES = ['Polaroid', 'Hearts', 'Stars', 'Film', 'None'], N = 144, fit = (v, a, b) => Math.max(a, Math.min(b, +v || 0)), at = (l, i) => l[((+i || 0) % l.length + l.length) % l.length];
  const crew = () => { const S = G.S, l = [null]; if (S.mate) l.push({ name: S.mate.name, species: S.mate.species, g: S.mate.g, stage: S.mate.stage, hat: SIM.mateWear(S) }); for (const f of S.friends) l.push({ name: f.name, species: f.species, g: f.g }); return l; };

  function backdrop(x, k, w, t) {
    if (w) return WALK.backdrop(x, k, t, N, N);
    if (k === 'burst') { x.save(); x.translate(N / 2, N * .6); for (let i = 0; i < 16; i++) { x.rotate(Math.PI / 8); x.fillStyle = i & 1 ? '#ffc145' : '#ff8a5e'; x.beginPath(); x.moveTo(0, 0); x.lineTo(220, -44); x.lineTo(220, 44); x.fill(); } x.restore(); return; }
    if (k === 'space') { x.fillStyle = '#171233'; x.fillRect(0, 0, N, N); for (let i = 0; i < 90; i++) { x.fillStyle = i % 6 ? '#cfd0f5' : '#ffe27a'; const s = i % 9 ? 1 : 2; x.fillRect(SIM.hash01('bx' + i) * N | 0, SIM.hash01('by' + i) * N | 0, s, s); } x.fillStyle = '#b487f0'; x.beginPath(); x.arc(112, 32, 15, 0, 7); x.fill(); x.fillStyle = '#8a5fd0'; x.fillRect(100, 36, 24, 4); x.fillStyle = '#ffe27a'; x.fillRect(90, 31, 44, 2); x.fillStyle = '#4a4170'; x.beginPath(); x.ellipse(N / 2, N + 14, 110, 36, 0, 0, 7); x.fill(); return; }
    if (k === 'love') { x.fillStyle = '#ffc2d4'; x.fillRect(0, 0, N, N); for (let i = 0; i < 26; i++) { const X = i % 6 * 27 + (i / 6 | 0) % 2 * 13, Y = (i / 6 | 0) * 30 + 4; heart(x, X, Y, 2, '#ff9ab5'); } return; }
    const c = document.createElement('canvas'); c.width = V.W; c.height = V.H; const q = c.getContext('2d'); q.imageSmoothingEnabled = false; const s = WORLD.room(q, k, G.S, t, 3); WORLD.light(q, k, { ...G.S, light: true }, s, 3); const z = Math.min(V.W, V.H); x.drawImage(c, 0, Math.max(0, Math.min(V.H - z, V.ground + 12 - z)), z, z, 0, 0, N, N);
  }
  function heart(x, X, Y, s, c) { x.fillStyle = c; ['01010', '11111', '11111', '01110', '00100'].forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '1') x.fillRect(X + i * s, Y + j * s, s, s); }); }
  function star(x, X, Y, s, c) { x.fillStyle = c; ['00100', '01110', '11111', '01110', '01010'].forEach((r, j) => { for (let i = 0; i < 5; i++) if (r[i] === '1') x.fillRect(X + i * s, Y + j * s, s, s); }); }

  // Drawn again from the saved choices each time, at any size. scale 1 is one art pixel.
  function render(f, scale = 1) {
    const b = f.b, fr = at(FRAMES, b.frame), P = fr === 'Polaroid' ? [8, 8, 8, 30] : fr === 'Film' ? [14, 4, 14, 4] : fr === 'None' ? [0, 0, 0, 0] : [9, 9, 9, 9], W = N + P[0] + P[2], H = N + P[1] + P[3], c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.scale(scale, scale);
    x.fillStyle = { Polaroid: '#fffaf0', Hearts: '#ff6f91', Stars: '#4b3566', Film: '#1b1426', None: '#000' }[fr]; x.fillRect(0, 0, W, H);
    const p = document.createElement('canvas'); p.width = p.height = N; const y = p.getContext('2d'), sc = at(SCENES, b.scene); y.imageSmoothingEnabled = false; backdrop(y, sc[0], sc[2], f.t);
    const put = (o, q, pose, flip) => { const X = fit(q?.[0], 0, N), Y = fit(q?.[1], 40, N + 10); y.fillStyle = 'rgba(42,26,56,.25)'; y.beginPath(); y.ellipse(X, Y, 15, 3, 0, 0, 7); y.fill(); const im = ART.portrait(o.species, o.g, { stage: o.stage, hat: o.hat, ...pose }); y.save(); y.translate(Math.round(X), Math.round(Y)); if (flip) y.scale(-1, 1); y.drawImage(im, -40, -ART.GROUND); y.restore(); };
    const two = b.who && [() => put(b.who, b.q, at(POSES, b.pose2)[1], b.f2)], one = () => put(f, b.p, at(POSES, b.pose)[1], b.f1); if (two && b.q[1] > b.p[1]) { one(); two[0](); } else { two && two[0](); one(); } x.drawImage(p, P[0], P[1]);
    if (fr === 'Hearts') for (let i = 0; i < 12; i++) { heart(x, 2 + i * 13.6, 2, 1, '#fff'); heart(x, 2 + i * 13.6, H - 7, 1, '#fff'); if (i && i < 11) { heart(x, 2, 2 + i * 13.6, 1, '#fff'); heart(x, W - 7, 2 + i * 13.6, 1, '#fff'); } }
    if (fr === 'Stars') for (let i = 0; i < 12; i++) { const k = i & 1 ? '#ffe27a' : '#b487f0'; star(x, 2 + i * 13.6, 2, 1, k); star(x, 2 + i * 13.6, H - 7, 1, k); if (i && i < 11) { star(x, 2, 2 + i * 13.6, 1, k); star(x, W - 7, 2 + i * 13.6, 1, k); } }
    if (fr === 'Film') { x.fillStyle = '#fff3dc'; for (let i = 0; i < 11; i++) { x.fillRect(4, 5 + i * 13.6, 6, 7); x.fillRect(W - 10, 5 + i * 13.6, 6, 7); } }
    if (fr === 'Polaroid') { x.fillStyle = '#4b3566'; x.textAlign = 'center'; let z = 12; const t = b.who ? `${f.name} & ${b.who.name}` : f.name; do x.font = `600 ${z}px GamePixel, monospace`; while (x.measureText(t).width > W - 14 && --z > 6); x.fillText(t, W / 2, N + 22); x.font = '400 7px GamePixel, monospace'; x.fillStyle = '#9a7ba3'; x.fillText(`${new Date(f.t).toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' })}  -  Blipkin`, W / 2, N + 33); }
    return c;
  }

  let cur = null, whoI = 0, last = null;
  function start() { const S = G.S, p = S.pet, room = SCENES.findIndex(s => s[0] === G.room); cur = { t: now(), g: p.g, species: p.species, stage: p.stage, hat: SIM.outfit(S), name: p.name, b: { ...(last || { pose: 0, pose2: 1, frame: 0 }), scene: Math.max(0, room), who: null, p: [N / 2, N - 14], q: [N * .7, N - 14] } }; whoI = 0; show(); }
  const label = k => k === 'scene' ? at(SCENES, cur.b.scene)[1] : k === 'pose' ? at(POSES, cur.b.pose)[0] : k === 'pose2' ? at(POSES, cur.b.pose2)[0] : k === 'frame' ? at(FRAMES, cur.b.frame) : cur.b.who?.name || 'Just me';
  function show() {
    const S = G.S, rows = [['scene', 'Place'], ['pose', S.pet.name], ['who', 'With'], ['pose2', 'Friend'], ['frame', 'Frame']];
    UI.open('Photo booth', `<div id="bwrap"><canvas id="booth" aria-label="Photo preview"></canvas></div><p class="soft" style="text-align:center;margin:6px 0">Drag anybody to move them. Tap to turn them round.</p><div id="brows">${rows.map(([k, n]) => `<div class="pick" data-r="${k}"><span>${UI.esc(n)}</span><button data-do="n:${k}:-1" aria-label="Previous">&lt;</button><b></b><button data-do="n:${k}:1" aria-label="Next">&gt;</button></div>`).join('')}</div><button class="btn" data-do="snap" style="margin-top:10px">Take the photo</button>`, {
      n: a => { const [k, d] = a.split(':'), b = cur.b; if (k === 'who') { const l = crew(); whoI = (whoI + +d + l.length) % l.length; if (l.length < 2) UI.toast('love', 'Nobody to pose with yet. Make some friends first.'); b.who = l[whoI]; b.p[0] = b.who ? N * .3 : N / 2; b.q = [N * .7, N - 14]; } else b[k] = (b[k] + +d + 1000 * 180) % ({ scene: SCENES, pose: POSES, pose2: POSES, frame: FRAMES }[k].length); fx('tap'); paint(); }, snap,
    }, { quiet: 1 }); fx('tap'); paint(); drag();
  }
  function paint() { const c = document.querySelector('#booth'); if (!c) return; const im = render(cur, 3); c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); for (const r of document.querySelectorAll('#brows .pick')) { r.querySelector('b').textContent = label(r.dataset.r); r.hidden = r.dataset.r === 'pose2' && !cur.b.who; } }
  function drag() {
    const c = document.querySelector('#booth'); let d = null; const off = () => at(FRAMES, cur.b.frame) === 'Polaroid' ? [8, 8] : at(FRAMES, cur.b.frame) === 'Film' ? [14, 4] : at(FRAMES, cur.b.frame) === 'None' ? [0, 0] : [9, 9], pos = e => { const r = c.getBoundingClientRect(), k = c.width / 3 / r.width, o = off(); return [(e.clientX - r.left) * k - o[0], (e.clientY - r.top) * k - o[1]]; };
    c.onpointerdown = e => { const [x, y] = pos(e), b = cur.b, gap = q => Math.hypot(x - q[0], y - (q[1] - 24)); d = { k: b.who && gap(b.q) < gap(b.p) ? 'q' : 'p', m: 0, l: [x, y] }; try { c.setPointerCapture(e.pointerId); } catch (_) { /* synthetic */ } };
    c.onpointermove = e => { if (!d) return; const [x, y] = pos(e), q = cur.b[d.k]; d.m += Math.abs(x - d.l[0]) + Math.abs(y - d.l[1]); cur.b[d.k] = [fit(q[0] + x - d.l[0], 8, N - 8), fit(q[1] + y - d.l[1], 56, N + 4)]; d.l = [x, y]; if (!d.q) { d.q = 1; requestAnimationFrame(() => { if (d) d.q = 0; if (cur) paint(); }); } };
    c.onpointerup = c.onpointercancel = () => { if (d && d.m < 4) { const k = d.k === 'p' ? 'f1' : 'f2'; cur.b[k] = cur.b[k] ? 0 : 1; fx('tap'); } d = null; paint(); };
  }
  function snap() {
    const S = G.S, f = cur; f.t = now(); last = { pose: f.b.pose, pose2: f.b.pose2, frame: f.b.frame }; (S.photos ||= []).unshift(JSON.parse(JSON.stringify(f))); S.photos.length = Math.min(16, S.photos.length); S.count.photos = (S.count.photos || 0) + 1; if (S.count.photos >= 5) SIM.award(S, 'photo'); fx('clap'); buzz(30); changed(); save(); look(S.photos[0], 1);
  }
  const image = (f, s) => f.b ? render(f, s) : big(WALK.photo(f), s), big = (c, s) => { const o = document.createElement('canvas'); o.width = c.width * s; o.height = c.height * s; const x = o.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  const title = f => f.b ? 'Photo booth' : DATA.TRIPS[f.place][0];
  function look(f, fresh) {
    UI.open(fresh ? 'Lovely!' : title(f), `<img src="${image(f, 4).toDataURL()}" alt="Photo of ${UI.esc(f.name)}" class="shot"><p class="soft" style="text-align:center;margin:8px 0">Kept in your field notes.</p><div class="btns"><button class="btn" data-do="send">Send it</button><button class="btn alt" data-do="again">${fresh ? 'Take another' : 'All photos'}</button></div>${fresh ? '' : '<button class="btn dim" data-do="bin" style="margin-top:8px">Throw away</button>'}`, { send: () => send(f), again: () => fresh ? start() : UI.notes(), bin: () => { G.S.photos = G.S.photos.filter(o => o !== f); changed(); UI.notes(); } }, { quiet: 1 });
  }
  async function send(f) {
    const url = image(f, 6).toDataURL('image/png'), data = url.split(',')[1], n = `Blipkin-${(f.name || 'pet').replace(/[^\w-]+/g, '') || 'pet'}.png`; if (NATIVE) { if (NATIVE.sharePicture) NATIVE.sharePicture(data); return; }
    const file = new File([Uint8Array.from(atob(data), c => c.charCodeAt(0))], n, { type: 'image/png' }); try { if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = url; a.download = n; a.click(); UI.toast('gift', 'Saved. If not, press and hold the picture to keep it.');
  }
  globalThis.BOOTH = { start, render, look, title, thumb: f => image(f, 1), SCENES, get cur() { return cur; } };
})();
