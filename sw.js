// generated at build time
const CACHE = 'shover-kirot-1.0.0';
const FILES = ["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","assets/rubik-hebrew-700-normal-Da14F88e.woff2","assets/rubik-latin-ext-700-normal-D5I4eEgK.woff2","assets/rubik-latin-700-normal-D-tMm-eS.woff2","assets/rubik-hebrew-900-normal-CNJSgxQA.woff2","assets/rubik-latin-ext-900-normal-D9eDGkk2.woff2","assets/rubik-latin-900-normal-Cz6GdZLE.woff2","assets/rubik-Bz5vpUIO.css","assets/main-DsgVAOgJ.js","assets/rubik-DR40khXZ.js","gen/atlas0.json","gen/atlas0.png","gen/bg_desert.jpg","gen/bg_factory.jpg","gen/bg_military.jpg","gen/bg_snow.jpg","gen/logo.png","gen/music/desert.mp3","gen/music/factory.mp3","gen/music/menu.mp3","gen/music/military.mp3","gen/music/snow.mp3","gen/pages.json","gen/sfx/break.mp3","gen/sfx/click.mp3","gen/sfx/crack.mp3","gen/sfx/explosion.mp3","gen/sfx/hit.mp3","gen/sfx/laser.mp3","gen/sfx/lose.mp3","gen/sfx/metal.mp3","gen/sfx/powerup.mp3","gen/sfx/win.mp3"];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener('message', (e) => { if (e.data === 'skip') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('shover-kirot-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
