import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

const source = readFileSync(new URL("../../../public/sw.js", import.meta.url), "utf8");

function load(cached: Record<string, string>) {
  const handlers: Record<string, (event: unknown) => void> = {};
  const match = vi.fn(async (request: string | { url: string }) => {
    const key = typeof request === "string" ? request : new URL(request.url).pathname + new URL(request.url).search;
    return key in cached ? new Response(cached[key]) : undefined;
  });
  const context: Record<string, unknown> = {
    setTimeout, clearTimeout,
    URL, Response, caches: { match, open: vi.fn(async () => ({ put: vi.fn(), add: vi.fn(async () => {}), addAll: vi.fn(async () => {}) })), keys: vi.fn(async () => []) },
    fetch: vi.fn(async () => { throw new TypeError("offline"); }),
    self: { location: { origin: "https://vetnear.test" }, skipWaiting: vi.fn(), clients: { claim: vi.fn() },
      addEventListener: (name: string, handler: (event: unknown) => void) => { handlers[name] = handler; } },
  };
  runInNewContext(source, context);
  return { handlers, context };
}

/** Returns the cached body, or "→ /path" for a redirect. */
async function navigate(handlers: Record<string, (event: unknown) => void>, path: string): Promise<string> {
  let response: Promise<Response> | undefined;
  handlers.fetch({
    request: { url: `https://vetnear.test${path}`, method: "GET", mode: "navigate" },
    respondWith: (value: Promise<Response>) => { response = value; },
    waitUntil: vi.fn(),
  });
  const res = await response!;
  if (res.status === 302) return `→ ${new URL(res.headers.get("location")!).pathname}`;
  return res.type === "error" ? "error" : res.text();
}

describe("offline emergency path", () => {
  it("a stalled urgent navigation offers the warmed directory after three seconds, whose page opens immediately", async () => {
    vi.useFakeTimers();
    try {
      const { handlers, context } = load({ "/offline": "book" });
      context.fetch = vi.fn(() => new Promise(() => {}));
      const next = navigate(handlers, "/nearby?intent=urgent");
      await vi.advanceTimersByTimeAsync(3050);
      expect(await next).toBe("→ /offline");
      expect(await navigate(handlers, "/offline")).toBe("book");
    } finally { vi.useRealTimers(); }
  });
  it("does not promise a cached directory on a cold first visit", async () => {
    const { handlers, context } = load({});
    context.fetch = vi.fn(async () => new Response("server guest contacts"));
    expect(await navigate(handlers, "/nearby?intent=urgent")).toBe("server guest contacts");
  });
  it("sends the urgent screen to the phone book, never to an empty cached skeleton", async () => {
    const { handlers } = load({ "/nearby?intent=urgent": "skeleton", "/offline": "phone book", "/": "home" });
    expect(await navigate(handlers, "/nearby?intent=urgent")).toBe("→ /offline");
    expect(await navigate(handlers, "/nearby?category=vet_pharmacy")).toBe("→ /offline");
    expect(await navigate(handlers, "/offline")).toBe("phone book");
  });

  it("serves a cached place page as is, and the phone book for anything unknown", async () => {
    const { handlers } = load({ "/place/alden-vet": "clinic page", "/offline": "phone book", "/": "home" });
    expect(await navigate(handlers, "/place/alden-vet")).toBe("clinic page");
    expect(await navigate(handlers, "/my-pets/new")).toBe("→ /offline");
  });

  it("falls back to home when the phone book was never stored", async () => {
    const { handlers } = load({ "/": "home" });
    expect(await navigate(handlers, "/nearby?intent=urgent")).toBe("→ /");
    expect(await navigate(handlers, "/")).toBe("home");
  });

  it("gives up honestly when nothing was ever stored", async () => {
    const { handlers } = load({});
    expect(await navigate(handlers, "/nearby?intent=urgent")).toBe("error");
  });

  it("collects only same-origin build assets referenced by the page", () => {
    const { context } = load({});
    const pageAssets = context.pageAssets as (html: string) => string[];
    const html = `<link rel="stylesheet" href="/_next/static/chunks/a1.css"/><script src="/_next/static/chunks/b2.js" async></script>
      <link rel="preload" href="/_next/static/media/font.woff2" as="font"/><script src="https://evil.test/x.js"></script>
      <link href="/_next/static/chunks/a1.css"/><img src="/atlas/x.webp"/>`;
    expect(pageAssets(html)).toEqual(["/_next/static/chunks/a1.css", "/_next/static/chunks/b2.js", "/_next/static/media/font.woff2"]);
  });

  it("also keeps the offline page's engraving (phone size only), nothing else from /atlas", () => {
    const { context } = load({});
    const pageAssets = context.pageAssets as (html: string) => string[];
    const html = `<img src="/atlas/scenes/offline-sm.webp"/><img src="/atlas/scenes/offline.webp"/><img src="/atlas/hero/bg.webp"/>`;
    expect(pageAssets(html)).toEqual(["/atlas/scenes/offline-sm.webp"]);
  });
});
