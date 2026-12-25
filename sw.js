/* Guarda la aplicación para que abra sin internet. Con conexión, usa siempre la versión más nueva. */
const V = 'mi-balance-1', F = ['./', 'index.html', 'app.css', 'core.js', 'local.js', 'app.js', 'xlsx.js', 'jspdf.js', 'manifest.webmanifest', 'icono-192.png', 'icono-512.png', 'figtree-400.woff2', 'figtree-500.woff2', 'figtree-600.woff2', 'figtree-800.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(F.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('mi-balance-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(V), guardado = await c.match(e.request, { ignoreSearch: true });
    const red = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!guardado) return red;
    return Promise.race([red.then(r => r.ok ? r : guardado).catch(() => guardado), new Promise(r => setTimeout(() => r(guardado), 2500))]);
  })());
});
