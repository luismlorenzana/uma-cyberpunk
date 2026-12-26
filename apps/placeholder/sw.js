// Replaces the old game's service worker at the same path. A device that still has the old one fetches this on its
// next visit, and this takes over at once: it deletes every cache, removes itself and reloads the open pages, which
// then load the placeholder from the network.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key)
    await self.registration.unregister()
    for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url)
  })())
})
