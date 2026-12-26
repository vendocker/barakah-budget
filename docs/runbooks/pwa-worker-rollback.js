// Emergency recovery worker. Keep this as a standalone worker with no fetch handler.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = {};
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Barakah Budget', {
      body: data.body || '',
      data: { url: data.url || '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      for (const windowClient of windows) {
        if ('focus' in windowClient) return windowClient.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      const barakahCaches = names.filter(
        (name) => name.startsWith('barakah-static-') || name.startsWith('barakah-pages-'),
      );
      await Promise.all(barakahCaches.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});
