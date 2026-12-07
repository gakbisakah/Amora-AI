// Service Worker PWA Offline-First Amora AI
// Hanya menyimpan aset statis shell aplikasi; TIDAK PERNAH menyimpan respons auth, API AI, atau data sensitif.
const CACHE_NAME = 'amora-shell-v2'
const CORE_ASSETS = ['/', '/index.html', '/favicon.svg', '/manifest.webmanifest']

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Jangan pernah cache panggilan API, Supabase, atau OpenTimestamps
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/functions/v1/') ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('opentimestamps.org')
  ) {
    return
  }

  // Same-origin static assets: stale-while-revalidate / cache fallback untuk mode offline
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone()
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {})
          }
          return res
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('/index.html')))
    )
  }
})
