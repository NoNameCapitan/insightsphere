import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  byDistance,
  coarsePoint,
  GOOGLE_QUERIES,
  googleCategoryFor,
  googleFieldMask,
  newToUs,
  readTextSearch,
  textSearchBody,
} from "@/lib/google/places";

const KYIV = { latitude: 50.4501, longitude: 30.5234 };

const googlePlace = (id: string, name: string, latitude: number, longitude: number, extra: Record<string, unknown> = {}) => ({
  id, displayName: { text: name, languageCode: "uk" }, location: { latitude, longitude },
  shortFormattedAddress: "вул. Хрещатик, 1", googleMapsUri: `https://maps.google.com/?cid=${id.length}`, businessStatus: "OPERATIONAL", ...extra,
});

describe("what we ask Google (1.62)", () => {
  it("asks only for a name, a short address, a position and Google's link — never hours, ratings, reviews or photos", () => {
    for (const mask of [googleFieldMask(false), googleFieldMask(true)]) {
      expect(mask).toContain("places.id");
      expect(mask).not.toMatch(/OpeningHours|rating|review|photo|editorial/i);
    }
    expect(googleFieldMask(false)).not.toMatch(/Phone/);
    expect(googleFieldMask(true)).toContain("places.internationalPhoneNumber");
  });

  it("never searches for round-the-clock or urgent care: an urgent search asks for plain clinics", () => {
    expect(googleCategoryFor("emergency_vet")).toBe("veterinary_clinic");
    expect(googleCategoryFor("all")).toBe("veterinary_clinic");
    expect(googleCategoryFor("pet_store")).toBe("pet_store");
    for (const spec of Object.values(GOOGLE_QUERIES)) expect(spec.text).not.toMatch(/цілодоб|24|невідклад|ургент|термін/i);
  });

  it("sends a box around a coarse point, in Ukrainian", () => {
    expect(coarsePoint({ latitude: 50.45678, longitude: 30.52345 })).toEqual({ latitude: 50.46, longitude: 30.52 });
    const body = textSearchBody({ category: "veterinary_clinic", center: KYIV, radiusKm: 5 });
    expect(body).toMatchObject({ textQuery: "ветеринарна клініка", languageCode: "uk", regionCode: "UA", includedType: "veterinary_care" });
    const { low, high } = body.locationRestriction.rectangle;
    expect(low.latitude).toBeLessThan(KYIV.latitude);
    expect(high.latitude).toBeGreaterThan(KYIV.latitude);
    expect(high.latitude - low.latitude).toBeCloseTo(10 / 111.32, 2);
    // A name typed by the reader is searched as typed; a kind without a Google type sends none.
    expect(textSearchBody({ category: "grooming", query: " Лапки ", center: KYIV, radiusKm: 3 })).not.toHaveProperty("includedType");
    expect(textSearchBody({ category: "grooming", query: " Лапки ", center: KYIV, radiusKm: 3 }).textQuery).toBe("Лапки");
  });
});

describe("reading Google's answer (1.62)", () => {
  it("leaves out closed places, nameless or unplaced ones, odd IDs and repeats", () => {
    const places = readTextSearch({ places: [
      googlePlace("ChIJ_open_one_1", "Вет Плюс", 50.45, 30.52),
      googlePlace("ChIJ_closed_for_good", "Закрита", 50.45, 30.52, { businessStatus: "CLOSED_PERMANENTLY" }),
      googlePlace("ChIJ_closed_for_now", "На ремонті", 50.45, 30.52, { businessStatus: "CLOSED_TEMPORARILY" }),
      googlePlace("ChIJ_no_name_here", "  ", 50.45, 30.52),
      { ...googlePlace("ChIJ_no_position", "Без точки", 0, 0), location: undefined },
      googlePlace("bad id with spaces", "Дивний", 50.45, 30.52),
      googlePlace("ChIJ_open_one_1", "Вет Плюс (повтор)", 50.45, 30.52),
    ] });
    expect(places.map((p) => p.name)).toEqual(["Вет Плюс"]);
  });

  it("trusts Google's link only when it is Google's, and a phone only when it looks like one", () => {
    const [own, foreign] = readTextSearch({ places: [
      googlePlace("ChIJ_link_google1", "Перша", 50.45, 30.52, { internationalPhoneNumber: "+380 67 123 4567" }),
      googlePlace("ChIJ_link_foreign", "Друга", 50.45, 30.52, { googleMapsUri: "https://evil.example/maps", internationalPhoneNumber: "call us" }),
    ] });
    expect(own.mapsUrl).toMatch(/^https:\/\/maps\.google\.com\//);
    expect(own.phone).toBe("+380 67 123 4567");
    expect(foreign.mapsUrl).toBe("https://www.google.com/maps/search/?api=1&query=%D0%94%D1%80%D1%83%D0%B3%D0%B0&query_place_id=ChIJ_link_foreign");
    expect(foreign.phone).toBeNull();
    expect(readTextSearch(null)).toEqual([]);
    expect(readTextSearch({ places: "nope" })).toEqual([]);
  });

  it("drops what we already list — the same spot, or the same name nearby — and sorts the rest by distance", () => {
    const google = readTextSearch({ places: [
      googlePlace("ChIJ_same_spot_1", "Інша назва", 50.4501, 30.5234),
      googlePlace("ChIJ_same_name_1", "Ветклініка «Айболить»", 50.4520, 30.5234),
      googlePlace("ChIJ_same_name_far", "Ветклініка Айболить", 50.4701, 30.5234),
      googlePlace("ChIJ_new_and_near", "Нова", 50.4511, 30.5234),
    ] });
    const ours = [{ name: "Ветклініка Айболить", latitude: 50.4502, longitude: 30.5235 }];
    const fresh = byDistance(newToUs(google, ours), KYIV);
    expect(fresh.map((p) => p.name)).toEqual(["Нова", "Ветклініка Айболить"]);
    expect(fresh[0].km).toBeLessThan(fresh[1].km);
  });
});

describe("GET /api/google-places (1.62)", () => {
  const calls: { url: string; init: RequestInit }[] = [];
  let upstream: () => Response;
  const request = (query: string, ip = "203.0.113.7") =>
    new NextRequest(`https://vetnear.example/api/google-places?${query}`, { headers: { "x-real-ip": ip } });

  beforeEach(() => {
    vi.resetModules();
    calls.length = 0;
    upstream = () => Response.json({ places: [googlePlace("ChIJ_live_result", "Вет Плюс", 50.451, 30.524)] });
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { calls.push({ url, init }); return upstream(); });
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("says it is not connected without a key, and asks Google nothing", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "");
    const { GET } = await import("@/app/api/google-places/route");
    const response = await GET(request("lat=50.45&lng=30.52&category=veterinary_clinic"));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ available: false });
    expect(calls).toHaveLength(0);
  });

  it("asks Google with the key in a header, keeps nothing, and answers with Google named as the source", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key-123");
    const { GET } = await import("@/app/api/google-places/route");
    const response = await GET(request("lat=50.45&lng=30.52&r=5&category=emergency_vet"));
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toMatchObject({ available: true, category: "veterinary_clinic", source: "Google Maps" });
    expect(body.places).toEqual([expect.objectContaining({ placeId: "ChIJ_live_result", name: "Вет Плюс" })]);
    expect(JSON.stringify(body)).not.toContain("test-key-123");
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://places.googleapis.com/v1/places:searchText");
    const headers = calls[0].init.headers as Record<string, string>;
    expect(headers["X-Goog-Api-Key"]).toBe("test-key-123");
    expect(headers["X-Goog-FieldMask"]).not.toMatch(/Phone|OpeningHours/);
    expect(calls[0].init.cache).toBe("no-store");
    expect(JSON.parse(String(calls[0].init.body)).textQuery).toBe("ветеринарна клініка");
  });

  it("asks for the phone only when the owner turned it on", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key-123");
    vi.stubEnv("GOOGLE_PLACES_WITH_PHONE", "1");
    const { GET } = await import("@/app/api/google-places/route");
    await GET(request("lat=50.45&lng=30.52"));
    expect((calls[0].init.headers as Record<string, string>)["X-Goog-FieldMask"]).toContain("places.internationalPhoneNumber");
  });

  it("refuses points outside Ukraine and odd queries before spending a request", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key-123");
    const { GET } = await import("@/app/api/google-places/route");
    expect((await GET(request("lat=48.85&lng=2.35"))).status).toBe(400);
    expect((await GET(request("lat=abc&lng=30.5"))).status).toBe(400);
    expect((await GET(request(`lat=50.45&lng=30.52&q=${"x".repeat(81)}`))).status).toBe(400);
    expect(calls).toHaveLength(0);
  });

  it("reports Google's failure plainly", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key-123");
    upstream = () => new Response("quota", { status: 500 });
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const { GET } = await import("@/app/api/google-places/route");
    const response = await GET(request("lat=50.45&lng=30.52"));
    expect(response.status).toBe(502);
    expect(String(errors.mock.calls[0]?.[0])).not.toContain("test-key-123");
    errors.mockRestore();
  });

  it("holds one reader to a few searches a minute, and the whole site to a daily budget", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "test-key-123");
    const { GET } = await import("@/app/api/google-places/route");
    const statuses: number[] = [];
    for (let i = 0; i < 9; i++) statuses.push((await GET(request("lat=50.45&lng=30.52", "198.51.100.1"))).status);
    expect(statuses.slice(0, 8)).toEqual(Array(8).fill(200));
    expect(statuses[8]).toBe(429);

    vi.resetModules();
    vi.stubEnv("GOOGLE_PLACES_DAILY_CAP", "2");
    const fresh = await import("@/app/api/google-places/route");
    const day = [];
    for (const ip of ["192.0.2.1", "192.0.2.2", "192.0.2.3"]) day.push((await fresh.GET(request("lat=50.45&lng=30.52", ip))).status);
    expect(day).toEqual([200, 200, 429]);
  });
});

describe("where Google's places may appear (1.62)", () => {
  it("never on our own maps", () => {
    for (const file of ["src/components/ukraine/PlaceAtlas.tsx", "src/components/MapView.tsx"]) {
      const source = readFileSync(file, "utf8");
      expect(source).not.toMatch(/google-places|GoogleMore|@\/lib\/google/);
    }
  });

  it("offers a plain Google Maps search without a key, and a button with one", async () => {
    const { GoogleMore } = await import("@/components/GoogleMore");
    const props = { category: "vet_pharmacy" as const, query: "", center: KYIV, radiusKm: 5, cityName: "Львів", ours: [], urgent: false };
    const off = renderToStaticMarkup(createElement(GoogleMore, { ...props, enabled: false }));
    expect(off).toContain("https://www.google.com/maps/search/?api=1&amp;query=%D0%B2%D0%B5%D1%82%D0%B0%D0%BF%D1%82%D0%B5%D0%BA%D0%B0%20%D0%9B%D1%8C%D0%B2%D1%96%D0%B2");
    expect(off).toContain('target="_blank"');
    expect(off).not.toContain("<button");
    const on = renderToStaticMarkup(createElement(GoogleMore, { ...props, enabled: true }));
    expect(on).toContain("Показати з Google Maps");
    expect(on).toContain("ветаптеки");
  });
});

describe("the Google call queue (1.62)", () => {
  it("keeps nothing of Google's but the place ID: every committed lead is bare", async () => {
    const { GOOGLE_PLACE_LEADS } = await import("@/lib/data/google-places");
    const { isBareLead } = await import("@/lib/google/leads");
    for (const lead of GOOGLE_PLACE_LEADS) expect(isBareLead(lead)).toBe(true);
    expect(isBareLead({ placeId: "x", city: "kyiv", category: "pet_store", matchedPlaceId: null, firstSeen: "2026-12-07", lastSeen: "2026-12-07" })).toBe(true);
    expect(isBareLead({ placeId: "x", city: "kyiv", category: "pet_store", matchedPlaceId: null, firstSeen: "2026-12-07", lastSeen: "2026-12-07", name: "Зоосвіт" })).toBe(false);
  });

  it("splits a big city into squares that cover its circle, and leaves a town whole", async () => {
    const { cityTiles } = await import("@/lib/google/leads");
    const { cityById } = await import("@/lib/cities");
    const kyiv = cityTiles(cityById("kyiv")!);
    expect(kyiv).toHaveLength(9);
    expect(cityTiles(cityById("lviv")!)).toHaveLength(4);
    expect(cityTiles(cityById("irpin")!)).toHaveLength(1);
    // The middle square of Kyiv sits on the centre, and the squares meet edge to edge.
    expect(kyiv[4].center.latitude).toBeCloseTo(50.4501, 4);
    expect(kyiv[4].halfSideKm * 3 * 2).toBeCloseTo(cityById("kyiv")!.radiusKm * 2, 6);
  });

  it("merges a run into the queue: first dates kept, matches refreshed, unseen leads kept, one lead per place per city", async () => {
    const { mergeLeads } = await import("@/lib/google/leads");
    const held = [
      { placeId: "P1", city: "lviv", category: "veterinary_clinic" as const, matchedPlaceId: null, firstSeen: "2026-11-01", lastSeen: "2026-11-01" },
      { placeId: "P2", city: "kyiv", category: "pet_store" as const, matchedPlaceId: null, firstSeen: "2026-11-01", lastSeen: "2026-11-01" },
    ];
    const found = [
      { placeId: "P1", city: "lviv", category: "veterinary_clinic" as const, matchedPlaceId: "osm-node-1", firstSeen: "2026-12-07", lastSeen: "2026-12-07" },
      { placeId: "P3", city: "kyiv", category: "grooming" as const, matchedPlaceId: null, firstSeen: "2026-12-07", lastSeen: "2026-12-07" },
    ];
    const merged = mergeLeads(held, found, ["kyiv", "lviv"]);
    expect(merged.map((l) => `${l.city}:${l.placeId}`)).toEqual(["kyiv:P3", "kyiv:P2", "lviv:P1"]);
    expect(merged.find((l) => l.placeId === "P1")).toMatchObject({ firstSeen: "2026-11-01", lastSeen: "2026-12-07", matchedPlaceId: "osm-node-1" });
    expect(merged.find((l) => l.placeId === "P2")).toEqual(held[1]);
  });
});
