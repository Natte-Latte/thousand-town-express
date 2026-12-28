// Keeps the game on the device. Fresh files win when there is internet; the stored copy is used when there is not.
const V = 'emberline-1', FILES = ['./', 'style.css', 'land.js', 'world.js', 'core.js', 'art.js', 'view.js', 'ui.js', 'carter-one-400.woff2', 'nunito-sans-500.woff2', 'nunito-sans-800.woff2', 'icon.png', 'app.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('emberline-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), root = new URL('./', self.location).pathname, name = u.pathname.slice(root.length);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(root) || name.includes('/')) return;
  const key = name === '' || name === 'index.html' ? './' : name, late = new Promise((_, no) => setTimeout(no, 4000));
  e.respondWith(caches.open(V).then(c => Promise.race([fetch(e.request).then(r => { if (r.ok) c.put(key, r.clone()); return r; }), late]).catch(() => c.match(key).then(r => r || fetch(e.request)))));
});
