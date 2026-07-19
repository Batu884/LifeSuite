const CACHE_NAME = 'lifesuite-v9';
const ASSETS = [
  'index.html',
  'style.css',
  'script.js',
  'qwebchannel.js',
  'icon.png',
  'manifest.json',
  'assets/nature-icon.png',
  'assets/nature-wallpaper.png',
  'assets/beach-icon.png',
  'assets/beach-wallpaper.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS);
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  // Direct pass-through for REST API calls
  if (e.request.url.includes('/api/')) {
    return;
  }
  e.respondWith(
    fetch(e.request).catch(() => {
      return caches.match(e.request);
    })
  );
});
