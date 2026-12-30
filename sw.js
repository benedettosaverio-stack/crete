// Reçoit les notifications, même appli fermée. Il ne garde aucune page : Kaizen reste toujours à jour.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let m = {};
  try {
    m = e.data.json();
  } catch {}
  e.waitUntil(
    self.registration.showNotification(m.t || 'Kaizen', {
      body: m.c || '',
      icon: '/icone-192.png?v=2',
      tag: 'seance',
      data: m.id || '',
    }),
  );
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const id = e.notification.data;
  e.waitUntil(
    (async () => {
      const [p] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (!p) return self.clients.openWindow('/' + (id ? '?seance=' + encodeURIComponent(id) : ''));
      await p.focus();
      p.postMessage({ seance: id });
    })(),
  );
});
