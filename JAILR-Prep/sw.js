/* JAILR Prep ist nicht mehr unter dieser Adresse. Dieser Service Worker räumt den Offline-Speicher auf und meldet sich ab.
   Die Daten in IndexedDB bleiben liegen: Die Seite /JAILR-Prep/ bietet an, sie als Sicherung für WAVR zu speichern. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  const keys = await caches.keys();
  await Promise.all(keys.filter((k) => k.startsWith('jailr-prep')).map((k) => caches.delete(k)));
  await self.registration.unregister();
  const tabs = await self.clients.matchAll({ type: 'window' });
  tabs.forEach((t) => t.navigate(t.url));
})()));
