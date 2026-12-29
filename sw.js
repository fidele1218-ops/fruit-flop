// offline cache. Install keeps only the app shell; data, audio and Rive (cast.riv or cast.js) are cached the first time they are used.
// Serve from cache at once and refresh it in the background (stale-while-revalidate); a new V drops old caches.
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'talk.js', 'village.js', 'story.js', 'flop.js', 'lab.js', 'tower.js', 'fruitcup.js', 'title.js', 'entry.js', 'lib/rive.js', 'icon-192.png', 'fonts/caveat-latin-700-normal.woff2', 'fonts/space-grotesk-latin-500-normal.woff2', 'fonts/space-grotesk-latin-700-normal.woff2', 'manifest.webmanifest'];
const V = 'bc-v321';
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;   // audio range requests go straight to the network
  e.respondWith(caches.open(V).then(c => c.match(e.request).then(hit => {
    const same = new URL(e.request.url).origin === location.origin;   // GitHub Pages sends max-age=600: skip the HTTP cache so a new version shows on the next open
    const net = (same ? fetch(e.request.url, { cache: 'no-cache' }) : fetch(e.request)).then(r => { if (r.status === 200) c.put(e.request, r.clone()); return r; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })));
});
