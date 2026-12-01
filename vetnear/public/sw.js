/* VetNear minimal service worker — offline app shell.
   Cache-first for same-origin static assets; network-first for navigations.
   Offline, the emergency path ends on /offline: a phone book of clinics that
   is plain HTML (works without JS), stored together with its styles. */
const CACHE = "vetnear-v1.44";
const OFFLINE = "/offline";
const OFFLINE_STAMP = "/__vetnear-offline-stamp";
const OFFLINE_REFRESH_MS = 6 * 60 * 60 * 1000;
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

/** Same-origin build assets a page references, so it renders without the network. */
function pageAssets(html) {
  const urls = new Set();
  const pattern = /(?:href|src)="(\/_next\/static\/[^"?#]+\.(?:css|js|woff2))"/g;
  let match;
  while ((match = pattern.exec(html))) urls.add(match[1]);
  return [...urls];
}

/** Store /offline and everything it needs. Best-effort: a failure keeps the old copy. */
async function storeOfflinePage() {
  try {
    const res = await fetch(OFFLINE, { cache: "no-store" });
    if (!res || !res.ok) return;
    const html = await res.clone().text();
    const cache = await caches.open(CACHE);
    await cache.put(OFFLINE, res);
    await Promise.all(pageAssets(html).map((url) => cache.add(url).catch(() => {})));
    await cache.put(OFFLINE_STAMP, new Response(String(Date.now())));
  } catch {
    /* offline or quota: keep whatever copy we already have */
  }
}

/** Keep the phone book fresh as the catalogue changes between releases. */
async function refreshOfflineIfStale() {
  try {
    const stamp = await caches.match(OFFLINE_STAMP);
    const storedAt = stamp ? Number(await stamp.text()) : 0;
    if (Date.now() - storedAt > OFFLINE_REFRESH_MS) await storeOfflinePage();
  } catch {
    /* never let housekeeping break a navigation */
  }
}

/** Search and urgent views are client-rendered: their cached HTML is an empty skeleton without JS. */
function needsLiveData(url) {
  return url.pathname === "/nearby";
}

/** Redirect (not substitute) so the address bar, the router and the page agree. */
function redirectTo(path) {
  return Response.redirect(new URL(path, self.location.origin).href, 302);
}

async function offlineNavigation(request, url) {
  if (!needsLiveData(url)) {
    const cached = await caches.match(request);
    if (cached) return cached;
  }
  if (await caches.match(OFFLINE)) return redirectTo(OFFLINE);
  if (url.pathname !== "/" && (await caches.match("/"))) return redirectTo("/");
  return Response.error();
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {})
      .then(storeOfflinePage)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("vetnear-") && k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // don't touch tiles/APIs
  // Never persist API responses: stale alerts must not enable shelter navigation.
  // This also keeps location-bearing shelter requests out of the offline cache.
  if (url.pathname === "/api" || url.pathname.startsWith("/api/")) return;
  // Next navigation payloads may contain date-limited news; let Next manage
  // them independently of the offline shell. Never serve yesterday's payload.
  if (url.searchParams.has("_rsc") || request.headers?.get("RSC") === "1") return;
  // Internal tools are never stored in the offline cache (shared devices).
  // Invitation links and public passports are never kept either: a revoked
  // invite or a passport switched off must stop working on this device too.
  if (/^\/(admin|partner|share|p)(\/|$)/.test(url.pathname)) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          // Only successful same-origin responses: never persist error pages.
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
            if (url.pathname !== OFFLINE && event.waitUntil) event.waitUntil(refreshOfflineIfStale());
          }
          return res;
        })
        .catch(() => offlineNavigation(request, url))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((res) => {
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
    )
  );
});
