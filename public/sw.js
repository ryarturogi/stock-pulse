const CACHE = 'stockpulse-3'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  // The names of the pictures of the film do not change, so new pictures need a new cache.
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
  else if (/^\/(_next\/static|film)\//.test(pathname)) event.respondWith(cacheFirst(request))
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
  // Asks the server again, so that a new cache does not get an old picture from the browser.
  const response = await fetch(request, { cache: 'no-cache' })
  // A phone without space still gets the answer.
  if (response.ok) cache.put(request, response.clone()).catch(() => {})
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
