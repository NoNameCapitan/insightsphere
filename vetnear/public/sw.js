/* Poruch minimal service worker — offline app shell.
   Cache-first for same-origin static assets; network-first for navigations.
   Offline, the emergency path ends on /offline: a phone book of clinics that
   is plain HTML (works without JS), stored together with its styles. */
const CACHE = "poruch-v1.61";
const OFFLINE = "/offline";
const OFFLINE_STAMP = "/__vetnear-offline-stamp";
const OFFLINE_REFRESH_MS = 6 * 60 * 60 * 1000;
const SHELL = ["/", "/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

/** Same-origin build assets a page references, so it renders without the network. */
function pageAssets(html) {
  const urls = new Set();
  // Build assets, plus the atlas engraving the offline page shows.
  const pattern = /(?:href|src)="(\/(?:_next\/static\/[^"?#]+\.(?:css|js|woff2)|atlas\/scenes\/[a-z-]+-sm\.webp))"/g;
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

// Only a warmed device can use this shortcut. Never replace a first load
// with an empty offline page. This directory never supplies live status.
async function urgentResponse(network, url) {
  if (url.pathname !== "/nearby" || url.searchParams.get("intent") !== "urgent") return network;
  let cached;
  try { cached = await caches.match(OFFLINE); } catch { return network; }
  if (!cached) return network;
  let timer;
  try {
    return await Promise.race([
      network.then((res) => res.status >= 500 ? redirectTo(OFFLINE) : res),
      new Promise((resolve) => { timer = setTimeout(() => resolve(redirectTo(OFFLINE)), 3000); })
    ]);
  } finally { clearTimeout(timer); }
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
      Promise.all(keys.filter((k) => (k.startsWith("poruch-") || k.startsWith("vetnear-")) && k !== CACHE).map((k) => caches.delete(k)))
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
    if (url.pathname === OFFLINE) {
      event.respondWith(caches.match(OFFLINE).then(cached => cached || fetch(request).catch(() => offlineNavigation(request, url))));
      if (event.waitUntil) event.waitUntil(refreshOfflineIfStale());
      return;
    }
    if (event.waitUntil) event.waitUntil(refreshOfflineIfStale());
    event.respondWith(urgentResponse(
      fetch(request)
        .then((res) => {
          // Only successful same-origin responses: never persist error pages.
          if (res.ok && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => offlineNavigation(request, url)), url
    ));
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
