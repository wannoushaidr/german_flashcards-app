const CACHE_NAME = 'german-flashcards-v1';
const ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './en.js',
  './endings.js',
  './fill.js',
  './sent.js',
  './sentences.js',
  './verbs.js',
  './words.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});
