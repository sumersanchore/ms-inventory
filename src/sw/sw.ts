/// <reference lib="webworker" />

declare const __CACHE_VERSION__: string;
declare const __PRECACHE_ASSETS__: string[];

const sw = globalThis as unknown as ServiceWorkerGlobalScope;
const STATIC_CACHE_NAME = `ms-inventory-static-${__CACHE_VERSION__}`;
const PRECACHE_ALLOWLIST = new Set<string>(__PRECACHE_ASSETS__);

function isAllowlistedStaticUrl(url: URL): boolean {
  if (url.origin !== sw.location.origin) {
    return false;
  }
  if (url.search) return false;
  if (url.pathname.startsWith("/_next/static/")) {
    return true;
  }
  return PRECACHE_ALLOWLIST.has(url.pathname);
}

sw.addEventListener("install", (event: ExtendableEvent) => {
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME).then(async (cache) => {
      for (const asset of PRECACHE_ALLOWLIST) {
        try {
          await cache.add(asset);
        } catch {
          // Ignore optional dev assets if not yet generated
        }
      }
    }),
  );
});

sw.addEventListener("activate", (event: ExtendableEvent) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("ms-inventory-static-") && key !== STATIC_CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => sw.clients.claim()),
  );
});



sw.addEventListener("message", (event: ExtendableMessageEvent) => {
  const data = event.data as { type?: string } | null;
  if (data?.type === "SKIP_WAITING") {
    void sw.skipWaiting();
  }
});

sw.addEventListener("fetch", (event: FetchEvent) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== sw.location.origin) {
    return;
  }

  // Never cache API, staff console, or authenticated HTML documents.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/staff")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cache = await caches.open(STATIC_CACHE_NAME);
        const offlineResponse = await cache.match("/offline");
        if (offlineResponse) {
          return offlineResponse;
        }
        return new Response("Offline shell unavailable. Reconnect and reload.", {
          status: 503,
          headers: { "Content-Type": "text/plain; charset=utf-8" },
        });
      }),
    );
    return;
  }

  if (isAllowlistedStaticUrl(url)) {
    event.respondWith(
      caches.open(STATIC_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) {
          return cached;
        }
        const networkResponse = await fetch(request);
        if (networkResponse.ok) {
          await cache.put(request, networkResponse.clone());
        }
        return networkResponse;
      }),
    );
  }
});
