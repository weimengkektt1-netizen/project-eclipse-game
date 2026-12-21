/** Registers the offline-first PWA service worker in production builds only. */
export function registerOfflineServiceWorker(): void {
  if (!import.meta.env.PROD) return
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return

  const swUrl = `${import.meta.env.BASE_URL}sw.js`
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register(swUrl, { scope: import.meta.env.BASE_URL }).catch(() => {
      // Service worker registration is best-effort; offline IndexedDB saves still work without it.
    })
  }, { once: true })
}
