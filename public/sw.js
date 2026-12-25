const CACHE = 'stockpulse-2'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  // Version 1 left several caches behind.
  const clean = async () => {
    for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name)
    await self.clients.claim()
  }
  event.waitUntil(clean())
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  const { origin, pathname } = new URL(request.url)
  if (request.method !== 'GET' || origin !== self.location.origin) return
  // The demo market needs no network, so the last page and its files are enough to open it.
  if (request.mode === 'navigate') event.respondWith(networkFirst(request))
  else if (pathname.startsWith('/_next/static/')) event.respondWith(cacheFirst(request))
})

async function networkFirst(request) {
  const cache = await caches.open(CACHE)
  try {
    const response = await fetch(request)
    if (response.ok && request.url === `${self.location.origin}/`) {
      await cache.put('/', response.clone())
    }
    return response
  } catch (error) {
    const saved = await cache.match('/')
    if (saved) return saved
    throw error
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE)
  const saved = await cache.match(request)
  if (saved) return saved
  const response = await fetch(request)
  if (response.ok) await cache.put(request, response.clone())
  return response
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const open = async () => {
    const [page] = await self.clients.matchAll({ type: 'window' })
    return page ? page.focus() : self.clients.openWindow('/')
  }
  event.waitUntil(open())
})
