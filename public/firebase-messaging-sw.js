/* BloodLink Firebase Cloud Messaging Background Service Worker
 * Requires Firebase Web SDK config injected via query params during registration
 * so no credentials are hardcoded in public static assets.
 */
self.addEventListener('push', (event) => {
  if (!event.data) return;
  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { notification: { title: 'BloodLink Emergency', body: event.data.text() } };
  }

  const title = payload?.notification?.title || payload?.data?.title || 'BloodLink Emergency Alert';
  const body =
    payload?.notification?.body ||
    payload?.data?.body ||
    'A compatible emergency blood request needs your help.';
  const requestId = payload?.data?.requestId || '';
  const targetScreen = payload?.data?.targetScreen || 'request-details';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      vibrate: [220, 90, 220, 90, 320],
      tag: requestId ? `bloodlink-req-${requestId}` : 'bloodlink-alert',
      renotify: true,
      requireInteraction: true,
      data: {
        url: requestId ? `/?screen=${encodeURIComponent(targetScreen)}&requestId=${encodeURIComponent(requestId)}` : '/',
        requestId,
        targetScreen,
      },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = event.notification?.data?.url || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsArr) => {
      for (const client of clientsArr) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
