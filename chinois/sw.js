// Service worker : garde les fichiers de l'appli sur le téléphone
// pour qu'elle s'ouvre vite et fonctionne sans connexion.
// À chaque nouvelle version de l'appli, change le numéro ci-dessous.
const CACHE = 'chinois-v4';

const APP_FILES = [
  './',
  'index.html',
  'style.css',
  'app.js',
  'data.js',
  'dialogues.js',
  'oral.js',
  'stories.js',
  'audio.js',
  'lessons.js',
  'manifest.json',
  'img/briar.jpg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(APP_FILES)));
  self.skipWaiting();
});

// Supprime les anciennes versions du cache
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // La prononciation en ligne n'est jamais mise en cache
  if (url.hostname === 'translate.google.com') return;

  const isOwnFile = url.origin === self.location.origin;
  const isFont = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!isOwnFile && !isFont) return;

  // On répond tout de suite avec la copie gardée, et on la met à jour en arrière-plan
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: isOwnFile });
      const network = fetch(req)
        .then((res) => {
          if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
          return res;
        })
        .catch(() => cached);
      return cached || network;
    })
  );
});
