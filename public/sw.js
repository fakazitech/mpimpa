const V = 'siza-b045';
const SHELL = ['./', 'index.html', 'map.html', 'i18n.js', 'theme.js', 'chat.html', 'ui.js', 'ui.css', 'vendor/leaflet.js', 'vendor/leaflet.css', 'vendor/emoji/animals.svg', 'vendor/emoji/cam.svg', 'vendor/emoji/mic.svg', 'vendor/emoji/aud.svg', 'vendor/emoji/break_in.svg', 'vendor/emoji/crash.svg', 'vendor/emoji/fire.svg', 'vendor/emoji/flood.svg', 'vendor/emoji/gbv_response.svg', 'vendor/emoji/hazard.svg', 'vendor/emoji/hijacking.svg', 'vendor/emoji/lights_out.svg', 'vendor/emoji/other.svg', 'vendor/emoji/outage.svg', 'vendor/emoji/pothole.svg', 'vendor/emoji/roadblock.svg', 'vendor/emoji/roadworks.svg', 'vendor/emoji/robbery.svg', 'vendor/emoji/stalled.svg', 'vendor/emoji/suspicious.svg', 'vendor/emoji/traffic.svg', 'manifest.json', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Network first, cache fallback for the app shell only. API calls and the admin page are never cached.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.startsWith('/api/') || u.pathname.endsWith('admin.html')) return;
  e.respondWith(
    fetch(e.request)
      .then(r => { const cp = r.clone(); caches.open(V).then(c => c.put(e.request, cp)); return r; })
      .catch(() => caches.match(e.request).then(m => m || caches.match('index.html')))
  );
});
