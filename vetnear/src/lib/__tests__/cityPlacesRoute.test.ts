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

  it("says plainly when the open map is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => down()));
    const response = await call("bucha");
    expect(response.status).toBe(503);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: "open_map_unavailable" });
  });
});
