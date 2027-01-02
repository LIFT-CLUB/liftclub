const CACHE_NAME = "liftclub-app-shell-v2";
const APP_SHELL = ["/", "/manifest.webmanifest", "/liftclub-icon-192.png", "/liftclub-mark.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("liftclub-app-shell-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cached = await caches.match(event.request);
        return cached || caches.match("/") || Response.error();
      }),
    );
    return;
  }

  const isAppShellAsset =
    url.pathname.startsWith("/_next/static/") ||
    APP_SHELL.includes(url.pathname);
  if (!isAppShellAsset) return;

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          try {
            await cache.put(event.request, response.clone());
          } catch (error) {
            console.error("[pwa] Failed to update the app asset cache.", error);
          }
        }
        return response;
      } catch (error) {
        console.warn("[pwa] App asset network request failed; trying the offline cache.", error);
        return (await caches.match(event.request)) || Response.error();
      }
    })(),
  );
});
