// Service worker de Salud Conecta (MVP).
// Guarda en caché lo básico para poder abrir la app sin conexión.
// Si cambia el código, sube el número de versión para que se actualice.
const VERSION = 'saludconecta-v12';
const CORE = ['/', '/index.html', '/styles.css', '/app.js', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.pathname.startsWith('/api/')) return; // las funciones del servidor nunca se guardan en caché
  // La página: primero la red (para ver cambios) y, si falla, la copia guardada.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(VERSION).then((c) => c.put('/index.html', copy)); return r; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  // Lo demás (iconos, letra de Google Fonts): copia guardada y, si no hay, la red.
  if (url.origin === location.origin || url.hostname.endsWith('googleapis.com') || url.hostname.endsWith('gstatic.com')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); } return r; }).catch(() => hit)));
  }
});

// Notificaciones push: el servidor avisa aunque la aplicación esté cerrada. Cada push debe mostrarse siempre (iPhone lo exige).
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Salud Conecta', {
    body: d.body || '', tag: d.tag || 'saludconecta', renotify: !!d.renotify, requireInteraction: true,
    vibrate: [300, 150, 300, 150, 600], icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/';
  const m = /[?&]dose=([^&]+)/.exec(url), dose = m ? decodeURIComponent(m[1]) : null;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) { if ('focus' in c) { if (dose) c.postMessage({ dose }); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
