// Keeps the game's files on the device, so it opens even without the internet.
const CACHE = 'hero-journey-v1'
const SHELL = ['./', './manifest.webmanifest', './icon-192.png', './favicon.svg']
const FONT_HOSTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)))
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))))
  self.clients.claim()
})

function saveCopy(request, response) {
  if (response.ok) {
    const copy = response.clone()
    caches.open(CACHE).then((cache) => cache.put(request, copy))
  }
  return response
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const origin = new URL(request.url).origin
  if (request.method !== 'GET' || (origin !== self.location.origin && !FONT_HOSTS.includes(origin))) {
    return
  }
  // The page itself: try the internet first so updates arrive, and fall back to the saved copy when offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => saveCopy(request, response))
        .catch(() => caches.match(request).then((cached) => cached ?? caches.match('./'))),
    )
    return
  }
  // The game's files and fonts: their names change whenever their contents do, so a saved copy is always right.
  event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request).then((response) => saveCopy(request, response))))
})

// The daily reminder: shown when the reminder sender pushes it, even with the game closed.
self.addEventListener('push', (event) => {
  let message = { title: 'Your quests are waiting', body: 'Keep your streak alive!' }
  try {
    message = { ...message, ...event.data?.json() }
  } catch {
    // A message that isn't JSON still gets the default reminder.
  }
  event.waitUntil(self.registration.showNotification(message.title, { body: message.body, icon: './icon-192.png', badge: './icon-192.png', tag: 'daily-reminder' }))
})

// Tapping the reminder opens the game, or brings it forward if it's already open.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => 'focus' in client)
      return open ? open.focus() : self.clients.openWindow('./')
    }),
  )
})
