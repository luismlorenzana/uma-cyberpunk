// Older or uncontrolled tabs can still write their local retired namespace.
self.addEventListener('message', event => {
  const reply = event.ports[0]
  if (event.data !== 'cyber-retired-save-client-check-v1' || !reply || event.source?.type !== 'window') return
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    .then(windows => reply.postMessage(windows.length === 1 && windows[0].id === event.source.id),
      () => reply.postMessage(false)))
})
