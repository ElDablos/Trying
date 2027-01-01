// Lets the browser version open with no signal. Newest files first, saved copies when offline.
const NAME = 'blipkin', FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-180.png', 'fonts/font.css', 'js/data.js', 'js/sim.js', 'js/brain.js', 'js/talk.js', 'js/hd.js', 'js/art.js', 'js/world.js', 'js/audio.js', 'js/games.js', 'js/actor.js', 'js/main.js', 'js/moments.js', 'js/touch.js', 'js/meal.js', 'js/ages.js', 'js/nook.js', 'js/backup.js', 'js/walk.js', 'js/town.js', 'js/season.js', 'js/shops.js', 'js/booth.js', 'js/guest.js', 'js/mate.js', 'js/party.js', 'js/care.js', 'js/voice.js', 'js/sagas.js', 'js/firsts.js', 'js/calling.js', 'js/start.js', 'js/ui.js', 'js/web.js'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope) || e.request.url.includes('version.json')) return;
  e.respondWith(caches.open(NAME).then(async c => {
    const old = () => c.match(e.request, { ignoreSearch: true });
    try { const r = await fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout?.(4000) }); if (r.ok) c.put(e.request, r.clone()); return r.ok ? r : await old() || r; } catch (_) { return await old() || Response.error(); }
  }));
});
