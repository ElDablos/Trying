// Tries the finished app on an Android phone (or an emulator):  node hexwake/test/phone.mjs Hexwake.apk
// It plays, then does to the game what a phone short of memory does, and expects it to come back every time. Needs adb with root.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const APP = 'com.eldablos.hexwake', sleep = s => new Promise(r => setTimeout(r, s * 1000));
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
const sh = c => { try { return adb('shell', c); } catch (e) { return String(e.stdout || '').trim(); } };
const shot = n => writeFileSync(`phone-${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const app = () => sh(`pidof ${APP}`);
// The page is drawn by a process of its own, which belongs to this app through its name or its parent's package.
const drawer = () => sh('ps -A -o PID,NAME').split('\n').filter(l => /webview.*sandboxed_process/.test(l)).map(l => l.trim().split(/\s+/)[0]).pop();
const gone = () => { try { return adb('get-state') !== 'device'; } catch { return true; } };
const until = async (what, test, s = 90) => { for (let t = Date.now(); Date.now() - t < s * 1000; await sleep(1)) { if (gone()) { await sleep(5); if (gone()) throw new Error('THE PHONE ITSELF IS GONE while waiting for ' + what); } try { const x = await test(); if (x) return x; } catch { /* not yet */ } } shot('failed'); console.log(sh('logcat -d -t 3000 | grep -iE "chromium|eldablos|webview|lowmemory|libc  |DEBUG" | tail -60')); throw new Error('never happened: ' + what); };
const check = (ok, what) => { if (!ok) { shot('failed'); throw new Error('wrong: ' + what); } console.log('ok  ' + what); };

// Asks the page itself, through the door Android keeps open for developers.
async function ask(code, method = 'Runtime.evaluate') {
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${app()}`);
  const list = await (await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(4000) })).json(), page = list.find(x => x.type === 'page' && x.url.includes('index.html'));
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  try {
    return await new Promise((done, fail) => {
      setTimeout(() => fail(new Error('no answer')), 20000); ws.onerror = () => fail(new Error('no line'));
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method, params: code ? { expression: code, returnByValue: true, awaitPromise: true } : {} }));
      ws.onmessage = m => { const x = JSON.parse(m.data); if (x.id === 1) done(x.result?.result?.value); };
    });
  } finally { ws.close(); }
}
// The app refuses to let the page leave itself, a reload included, so it is asked from outside.
const reload = async () => { await ask('', 'Page.reload').catch(() => {}); await sleep(2); await until('the menu', () => ask(see('.home'))); };
const see = q => `!!document.querySelector(${JSON.stringify(q)})`, press = q => `(() => { const b = document.querySelector(${JSON.stringify(q)}); b?.click(); return !!b; })()`;
const saved = `(() => { const g = JSON.parse(localStorage['hexwake.game'] || 'null'); return g && g.s.round + ':' + g.s.players.map(p => p.life).join(); })()`;
const sheetOpen = `!document.querySelector('#sheet').hidden && document.querySelector('#sheet').innerText`;
const note = x => console.log(new Date().toISOString().slice(14, 19), x);
const open = () => sh(`am start -W -n ${APP}/.MainActivity`);

adb('root'); await sleep(3); adb('wait-for-device');
// Google's own services keep a fresh emulator busy for minutes.
for (const p of ['com.google.android.gms', 'com.google.android.googlequicksearchbox', 'com.google.android.apps.messaging']) sh(`pm disable-user --user 0 ${p}`);
await until('a quiet phone', () => +sh('cat /proc/loadavg').split(' ')[0] < 4, 150).catch(e => { if (gone()) throw e; });
adb('install', '-r', process.argv[2]); open();
await until('the menu', () => ask(see('.home')), 120); console.log('WebView', sh('dumpsys webviewupdate | grep "Current WebView package"')); shot('1-menu');
await ask(`localStorage['hexwake.taught'] = 'true'; localStorage['hexwake.setup'] = JSON.stringify({ level: 1, pace: 0, sound: true, music: 2, lang: 'en', seats: [0, 1, 2, 3].map(i => ({ name: 'P' + i, race: -1, human: !i })) })`);
await reload();

// Start a good number of games in a row, which is where a phone was lost once.
const pid = app(), first = drawer();
for (let n = 0; n < 12; n++) {
  note('game ' + (n + 1));
  // One step at a time, looking first: a slow phone may still be busy with the last tap.
  await until('fate', async () => { if (await ask(see('#sheet:not([hidden]) .who'))) return true; await ask(`(${press('[data-do=start]')} || ${press('[data-do=setup]')})`); return false; }, 120); if (!n) { await sleep(3); shot('2-fate'); }
  await ask(press('#sheet [data-sheet]')); await sleep(n ? 1 : 4);
  if (n < 11) await reload();
}
check(app() === pid && drawer() === first, 'twelve games begun without a fall'); await sleep(2); shot('3-table');
console.log(sh(`dumpsys meminfo ${APP} | grep -E "TOTAL PSS|Graphics"`)); console.log('drawing process', sh(`grep -E "VmRSS|VmHWM" /proc/${first}/status`));

let was = await ask(saved);
sh(`kill -9 ${first}`);
const told = await until('the game to come back after its drawing process died', () => ask(sheetOpen)); shot('4-back');
check(app() === pid, 'the app stayed open when the drawing process was killed'); check(/memory|failed/.test(told), 'it says what happened: ' + told.replace(/\s+/g, ' '));
await ask(press('#sheet .doors [data-sheet="0"]')); await until('the table', () => ask(see('.table'))); await sleep(1); shot('5-on');
check((await ask(saved)).split(':')[0] === was.split(':')[0], 'the same game goes on, round ' + was.split(':')[0]);

// These three are told, but do not hold a release back: how Android behaves here differs from phone to phone.
const extra = async (what, f) => { try { await f(); console.log('ok  ' + what); } catch (e) { console.log('NOT ' + what + ': ' + e.message); open(); await sleep(3); } };
const goOn = async () => { await ask(press('#sheet .doors [data-sheet="0"]')); await until('the table', () => ask(see('.table'))); await sleep(1); };

await extra('a game stuck in a loop is opened again', async () => {
  const now = drawer(); await ask('void setTimeout(() => { for (;;); }, 1500)'); await sleep(2);   // nobody may be listening, or Android takes it for debugging
  for (let i = 0; i < 12 && drawer() === now; i++) { sh('input tap 300 900'); await sleep(3); }
  if (drawer() === now) { shot('stuck'); sh(`kill -9 ${now}`); await until('the game', () => ask(sheetOpen)); await goOn(); throw new Error('it stayed stuck'); }
  console.log('said:', String(await until('a word about it', () => ask(sheetOpen))).replace(/\s+/g, ' ').slice(0, 90)); shot('6-thawed'); if (app() !== pid) throw new Error('the app closed'); await goOn();
});
await extra('closed out of sight, it goes on without a word', async () => {
  const now = drawer(); sh('input keyevent KEYCODE_HOME'); await sleep(3); sh(`kill -9 ${now}`); await sleep(2); open();
  await until('the table after a visit elsewhere', () => ask(see('.table'))); shot('7-return'); if (await ask(sheetOpen)) throw new Error('it spoke');
});
await extra('after a fall of the whole app it says why', async () => {
  sh(`kill -SEGV ${app()}`); await sleep(5); open();
  console.log('said:', String(await until('a word about the fall', () => ask(sheetOpen))).replace(/\s+/g, ' ').slice(0, 400)); shot('8-after');
});
console.log('The phone is fine.');
