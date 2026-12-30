// Lets the app start and work offline after the first visit.
// Bump VERSION on every change to the app files. Phones then switch all files at once.
const PREFIX = 'tidtagen-';
const VERSION = PREFIX + '3';
const FILES = ['./', 'index.html', 'style.css', 'logic.js', 'archive.js', 'effects.js', 'icons.js', 'ui.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    // reload bypasses the browser's own cache, so that no old files come along
    caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  // Other sites on the same origin (e.g. github.io) may have caches of their own, leave them alone.
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Only from our own version, so that files from different versions never mix.
  e.respondWith(
    caches.open(VERSION).then(c => c.match(req, { ignoreSearch: true })).then(hit => hit || fetch(req))
  );
});
