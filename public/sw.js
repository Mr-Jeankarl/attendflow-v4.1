// Service worker de MyChord : garde l'application elle-même disponible hors ligne.
// Les données (membres, séances…) sont dans IndexedDB ; l'API n'est jamais mise en cache ici.
const CACHE = 'mychord-shell-v2';
const SCOPE = self.registration.scope;

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll([SCOPE, `${SCOPE}index.html`, `${SCOPE}manifest.json`]).catch(() => {})));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.includes('/api/')) return;
  // Page : réseau d'abord (nouvelle version), cache si hors ligne.
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).then(res => { caches.open(CACHE).then(c => c.put(`${SCOPE}index.html`, res.clone())); return res; })
      .catch(() => caches.match(`${SCOPE}index.html`)));
    return;
  }
  // Fichiers de l'app (JS, CSS, polices, images) : cache d'abord, complété au fil de l'eau.
  event.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
    if (res.ok && (url.pathname.includes('/static/') || /\.(png|jpg|svg|ico|woff2?|json|js|mp3|pdf)$/.test(url.pathname))) {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  })));
});

self.addEventListener('push', (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || '' }; }
  const title = typeof payload.title === 'string' ? payload.title : 'MyChord';
  const options = {
    body: typeof payload.body === 'string' ? payload.body : 'Une nouvelle activité est disponible dans le chœur.',
    icon: `${SCOPE}logo192.png`,
    badge: `${SCOPE}favicon.ico`,
    tag: typeof payload.tag === 'string' ? payload.tag : 'mychord-update',
    data: { url: typeof payload.url === 'string' ? payload.url : '/' },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || './', SCOPE);
  if (target.origin !== self.location.origin) target.href = SCOPE;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const existing = list.find(client => new URL(client.url).origin === self.location.origin);
    return existing ? existing.navigate(target.href).then(() => existing.focus()) : self.clients.openWindow(target.href);
  }));
});
