// Shows the reminders for the routines and opens the tracker when one is tapped.
// It has no "fetch" listener, so it never comes between a page and the network.

self.addEventListener('push', (event) => {
  const { title, navigate, ...options } = event.data.json().notification;
  event.waitUntil(
    self.registration.showNotification(title, {
      icon: '/icons/app/icon-192.png',
      ...options,
      data: navigate,
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data));
});
