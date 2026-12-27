const V = 'spotta-b237';
const SHELL = ['./', '/map', '/settings', '/support', '/legal', 'i18n.js', 'theme.js', 'ui.js', 'towns.js', 'ui.css', 'testdata.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/emoji/speedtrap.svg', 'vendor/emoji/animals.svg', 'vendor/emoji/cam.svg', 'vendor/emoji/mic.svg', 'vendor/emoji/aud.svg', 'vendor/emoji/break_in.svg', 'vendor/emoji/crash.svg', 'vendor/emoji/fire.svg', 'vendor/emoji/flood.svg', 'vendor/emoji/gbv_response.svg', 'vendor/emoji/hazard.svg', 'vendor/emoji/hijacking.svg', 'vendor/emoji/lights_out.svg', 'vendor/emoji/other.svg', 'vendor/emoji/outage.svg', 'vendor/emoji/pothole.svg', 'vendor/emoji/roadblock.svg', 'vendor/emoji/roadworks.svg', 'vendor/emoji/robbery.svg', 'vendor/emoji/stalled.svg', 'vendor/emoji/stoning.svg', 'vendor/emoji/riot.svg', 'vendor/emoji/storm.svg', 'vendor/emoji/suspicious.svg', 'vendor/emoji/traffic.svg', 'fonts/fredoka-400.woff2', 'fonts/fredoka-500.woff2', 'fonts/fredoka-600.woff2', 'fonts/fredoka-700.woff2', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V && k !== TILES).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Shell: show the cached copy at once and refresh it in the background (fast start, also offline).
// Map tiles: cached on the phone (cache first) so panning back and repeat visits are instant. API and admin are never cached.
const TILES = 'spotta-tiles';
async function trim(c, max) { const ks = await c.keys(); for (let i = 0; i < ks.length - max; i++) await c.delete(ks[i]); }
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/tiles/')) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(e.request); if (hit) return hit;
      const r = await fetch(e.request); if (r.ok) { c.put(e.request, r.clone()); if (Math.random() < 0.02) trim(c, 1500); } return r;
    }));
    return;
  }
  if (u.pathname.startsWith('/api/') || u.pathname.endsWith('admin.html')) return;
  if (e.request.mode === 'navigate') { // pages: show the cached copy at once and refresh it in the background; a redirected copy can never be served to a navigation, so those go to the network
    e.respondWith((async () => {
      const c = await caches.open(V), hit = await c.match(e.request);
      const net = fetch(e.request).then(r => { if (r.ok && !r.redirected) c.put(e.request, r.clone()); return r; }).catch(() => null);
      if (hit && !hit.redirected) { e.waitUntil(net); return hit; }
      return (await net) || (await caches.match('./')) || Response.error();
    })());
    return;
  }
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(e.request);
    const net = fetch(e.request).then(r => { if (r.ok && !r.redirected) c.put(e.request, r.clone()); return r; }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match('./')) || Response.error();
  }));
});

// Background alerts (Web Push). The payload carries only a title and a short line, never a person or an exact spot.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.t || 'Spottaz alert', { body: d.b || 'Tap to see it on the map.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'spotta-alert', renotify: true, data: { u: d.u || '/map' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { for (const c of cs) { if ('focus' in c) { c.navigate(e.notification.data.u); return c.focus(); } } return self.clients.openWindow(e.notification.data.u); }));
});
