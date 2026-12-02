export function onAppForeground(refresh: () => void): () => void {
  function check() {
    if (document.visibilityState === 'visible' && navigator.onLine) refresh()
  }
  function restore(event: PageTransitionEvent) {
    if (event.persisted) check()
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('pageshow', restore)
  window.addEventListener('online', check)
  return () => {
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('pageshow', restore)
    window.removeEventListener('online', check)
  }
}
