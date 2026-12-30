// Cambiar la revisión al publicar nuevos archivos del editor.
const cache = 'asciiw-editor-2';
const recursos = [
  'index.html',
  'editor.css',
  'editor.js',
  'manifest.webmanifest',
  'icono-192.png',
  'icono-512.png',
  'icono-adaptable.png',
  'fuentes/dela-400.woff2',
  'fuentes/zen-500.woff2',
  'fuentes/zen-700.woff2',
  'fuentes/zen-900.woff2',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(cache).then((c) => c.addAll(recursos)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) =>
        Promise.all(
          claves
            .filter((k) => k.startsWith('asciiw-editor-') && k !== cache)
            .map((k) => caches.delete(k)),
        ),
      ),
  );
});

self.addEventListener('fetch', (evento) => {
  const pedido = evento.request;
  const url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin) return;
  const recurso = url.pathname === new URL(self.registration.scope).pathname ? 'index.html' : pedido;
  evento.respondWith(
    caches
      .match(recurso, { cacheName: cache, ignoreSearch: true })
      .then((guardado) => guardado || fetch(pedido)),
  );
});
