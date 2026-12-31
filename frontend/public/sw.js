// Registered only when somebody switches push messages on (components/account/push-settings.tsx).
// It shows the messages, and keeps the page /offline on the device for moments without internet.
const KEPT = "vectobeat-offline-1"

const keepOffline = async () => {
  const cache = await caches.open(KEPT)
  const page = await fetch("/offline", { cache: "no-store" })
  if (!page.ok) return
  const html = await page.clone().text()
  await cache.put("/offline", page)
  const parts = [...new Set([...html.matchAll(/(?:href|src)="(\/_next\/static\/[^"]+)"/g)].map((match) => match[1]))]
  await Promise.allSettled(parts.map((part) => cache.add(part)))
}

self.addEventListener("install", (event) => {
  self.skipWaiting()
  event.waitUntil(keepOffline().catch(() => undefined))
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith("vectobeat-") && name !== KEPT).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

// Everything comes from the network as always. The kept page only steps in when there is none.
self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return
  if (request.mode === "navigate") event.respondWith(fetch(request).catch(async () => (await caches.match("/offline")) ?? Response.error()))
  else if (new URL(request.url).pathname.startsWith("/_next/static/")) event.respondWith(fetch(request).catch(async () => (await caches.match(request)) ?? Response.error()))
})

self.addEventListener("push", (event) => {
  let message = {}
  try {
    message = event.data?.json() ?? {}
  } catch {
    // Not from us, or broken. The browser still wants something to be shown.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "VectoBeat", {
      body: message.body || "",
      tag: message.tag || "vectobeat",
      icon: "/app-192.png",
      data: { url: message.url || "/" },
    }),
  )
})

self.addEventListener("notificationclick", (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || "/", self.location.origin)
  // Only pages of ours.
  const target = url.origin === self.location.origin ? url.href : self.location.origin
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((windows) => {
      const open = windows.find((entry) => entry.url === target)
      return open ? open.focus() : self.clients.openWindow(target)
    }),
  )
})
