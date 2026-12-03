import { afterEach, describe, expect, it, vi } from "vitest";
import { OSM_ENDPOINTS } from "@/lib/cities/osm";
import { fromOverpass } from "@/lib/cities/overpass";
import { GET } from "@/app/api/places/city/[id]/route";

const ELEMENTS = [{ type: "node", id: 1, lat: 50.52, lon: 30.25, tags: { amenity: "veterinary", name: "Ветклініка біля парку" } }];
const ok = () => new Response(JSON.stringify({ elements: ELEMENTS }), { status: 200, headers: { "Content-Type": "application/json" } });
const down = () => new Response("busy", { status: 503 });
const call = (id: string) => GET(new Request(`https://poruch.test/api/places/city/${id}`), { params: Promise.resolve({ id }) });

afterEach(() => vi.unstubAllGlobals());

describe("Overpass fetch", () => {
  it("takes the first server's answer and asks nobody else", async () => {
    const fetchMock = vi.fn<(url: string) => Promise<Response>>(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    await expect(fromOverpass("q")).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain(OSM_ENDPOINTS[0]);
  });

  it("hands over at once when a server fails", async () => {
    const fetchMock = vi.fn(async (url: string) => (url.startsWith(OSM_ENDPOINTS[0]) ? down() : ok()));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fromOverpass("q")).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("gives up when every server fails, without waiting for the deadline", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => down()));
    const started = Date.now();
    await expect(fromOverpass("q")).rejects.toThrow(/503/);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  it("asks the next server when the first is slow", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn((url: string, init?: RequestInit) => url.startsWith(OSM_ENDPOINTS[0])
        ? new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))))
        : Promise.resolve(ok()));
      vi.stubGlobal("fetch", fetchMock);
      const pending = fromOverpass("q");
      await vi.advanceTimersByTimeAsync(4_100);
      await expect(pending).resolves.toHaveLength(1);
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("posts the query as a form; only the server adds its User-Agent (a browser request stays CORS-simple)", async () => {
    const fetchMock = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    await fromOverpass("[out:json];node(1);out;");
    await fromOverpass("[out:json];node(1);out;", { fromBrowser: true });
    const [server, browser] = fetchMock.mock.calls.map(([url, init]) => ({ url, init: init!, headers: new Headers(init!.headers) }));
    for (const call of [server, browser]) {
      expect(call.url).toBe(OSM_ENDPOINTS[0]);
      expect(call.init.method).toBe("POST");
      expect(call.init.body).toBe(`data=${encodeURIComponent("[out:json];node(1);out;")}`);
      expect(call.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    }
    expect(server.headers.get("User-Agent")).toMatch(/^Poruch\//);
    expect([...browser.headers.keys()].sort()).toEqual(["accept", "content-type"]);
  });

  it("treats a query Overpass had to stop as a failure, not as a city with no places", async () => {
    const stopped = () => new Response(JSON.stringify({ elements: [], remark: 'runtime error: Query timed out in "query" at line 1 after 26 seconds.' }), { status: 200 });
    const fetchMock = vi.fn(async (url: string) => (url === OSM_ENDPOINTS[0] ? stopped() : ok()));
    vi.stubGlobal("fetch", fetchMock);
    await expect(fromOverpass("q")).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    vi.stubGlobal("fetch", vi.fn(async () => stopped()));
    await expect(fromOverpass("q")).rejects.toMatchObject({ reasons: OSM_ENDPOINTS.map((e) => `${new URL(e).host}: runtime_error`) });
  });

  it("names each server's failure: an HTTP status, a lost connection or a web page instead of data", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url === OSM_ENDPOINTS[0]) return new Response("Too Many Requests", { status: 429 });
      if (url === OSM_ENDPOINTS[1]) throw new TypeError("fetch failed", { cause: { code: "UND_ERR_CONNECT_TIMEOUT" } });
      return new Response("<html>checking your browser</html>", { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }));
    await expect(fromOverpass("q")).rejects.toMatchObject({
      name: "OverpassUnavailable",
      reasons: ["overpass-api.de: 429", "overpass.private.coffee: network UND_ERR_CONNECT_TIMEOUT", "overpass.kumi.systems: bad_answer text/html"],
    });
    // A cause that is not a plain system code is not echoed back.
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed", { cause: { code: "<b>x</b>" } }); }));
    await expect(fromOverpass("q")).rejects.toMatchObject({ reasons: OSM_ENDPOINTS.map((e) => `${new URL(e).host}: network`) });
  });

  it("stops asking when the reader cancels (another city chosen)", async () => {
    const controller = new AbortController();
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted")))));
    vi.stubGlobal("fetch", fetchMock);
    const pending = fromOverpass("q", { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "OverpassUnavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("gives every server's reason as a timeout when the deadline passes", async () => {
    vi.useFakeTimers();
    try {
      vi.stubGlobal("fetch", vi.fn((_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(new Error("aborted"))))));
      const pending = fromOverpass("q");
      const settled = expect(pending).rejects.toMatchObject({ reasons: OSM_ENDPOINTS.map((e) => `${new URL(e).host}: timeout`) });
      await vi.advanceTimersByTimeAsync(20_100);
      await settled;
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("GET /api/places/city/:id", () => {
  it("does not serve Kyiv (its checked set ships with the page) or unknown cities", async () => {
    expect((await call("kyiv")).status).toBe(404);
    expect((await call("atlantis")).status).toBe(404);
  });

  it("returns unchecked open-map records with attribution, cached for a day", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ok()));
    const response = await call("irpin");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("s-maxage=86400");
    const body = await response.json();
    expect(body.city).toBe("irpin");
    expect(body.attribution).toMatch(/OpenStreetMap/);
    expect(body.places).toHaveLength(1);
    expect(body.places[0]).toMatchObject({ city: "irpin", verificationStatus: "unverified", dataSource: "osm_external", isOpen24_7: false, emergencyAvailable: false });
  });

  it("says plainly when the open map is unavailable, and why, without anything about the reader", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => down()));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await call("bucha");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const reasons = ["overpass-api.de: 503", "overpass.private.coffee: 503", "overpass.kumi.systems: 503"];
    expect(await response.json()).toEqual({ error: "open_map_unavailable", reasons });
    expect(warn).toHaveBeenCalledWith(`[open-map] bucha: ${reasons.join(", ")}`);
    warn.mockRestore();
  });
});
