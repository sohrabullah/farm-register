// keeps a copy of the app so it opens at once and without internet; a new version is fetched in the background
const CACHE = 'lambfarm-23e3c29865';
const FILES = ['./', 'index.html', 'rules.js', 'guide.js', 'screens.js', 'app.js', 'cloud.js', 'account.js', 'team.js', 'invest.js', 'admin.js', 'care.js', 'market.js', 'validate.js', 'help.js', 'start.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((keys) => Promise.all(keys.filter((k) => k.startsWith('lambfarm-') && k !== CACHE).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((kept) => kept || fetch(e.request)));
});
