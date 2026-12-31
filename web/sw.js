// La revisión sale de los archivos del editor. Si no corresponde, pruebas/test_sitio.cjs falla y dice cuál poner.
const cache = 'asciiw-editor-20e107b5';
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
  // Sin 'reload' el navegador puede entregar la copia vieja que ya tenía.
  const nuevos = recursos.map((r) => new Request(r, { cache: 'reload' }));
  evento.waitUntil(caches.open(cache).then((c) => c.addAll(nuevos)));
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
