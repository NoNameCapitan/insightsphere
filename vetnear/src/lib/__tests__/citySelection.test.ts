// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { OSM_ENDPOINTS } from "@/lib/cities/osm";
import { readSelectedCity, saveSelectedCity, useCityPlaces } from "@/lib/cities/selection";

beforeEach(() => localStorage.clear());

describe("chosen city (kept on this device)", () => {
  it("remembers a known city and tells the page", () => {
    const heard = vi.fn();
    window.addEventListener("poruch:city", heard);
    saveSelectedCity("brovary");
    expect(readSelectedCity()?.name).toBe("Бровари");
    expect(heard).toHaveBeenCalledTimes(1);
    expect((heard.mock.calls[0][0] as CustomEvent<string>).detail).toBe("brovary");
    window.removeEventListener("poruch:city", heard);
  });

  it("ignores an unknown city and a tampered value", () => {
    saveSelectedCity("atlantis");
    expect(readSelectedCity()).toBeUndefined();
    localStorage.setItem("poruch-city", "<script>");
    expect(readSelectedCity()).toBeUndefined();
  });

  it("does not ask for the position or send anything when a city is chosen", () => {
    const geolocation = { getCurrentPosition: vi.fn() };
    Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => new Response("{}"));
    saveSelectedCity("kyiv");
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });
});

describe("open-map records of a city (1.60.2)", () => {
  const ELEMENTS = [{ type: "node", id: 7, lat: 50.52, lon: 30.25, tags: { amenity: "veterinary", name: "Ветклініка біля парку", opening_hours: "24/7" } }];
  const SERVER = { city: "irpin", source: "openstreetmap", attribution: "© учасники OpenStreetMap (ODbL)", fetchedAt: "2026-12-03T10:00:00.000Z", places: [] };
  let root: Root; let host: HTMLDivElement;
  beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); host = document.createElement("div"); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

  function Probe({ id }: { id: string }) {
    const feed = useCityPlaces(id);
    return createElement("div", {
      "data-state": feed.state,
      "data-via": feed.state === "ready" ? feed.via : "",
      "data-count": feed.places.length,
      "data-first": feed.places[0] ? `${feed.places[0].verificationStatus} ${feed.places[0].isOpen24_7} ${feed.places[0].emergencyAvailable}` : "",
    });
  }
  const probe = () => host.firstElementChild as HTMLElement;
  const isOverpass = (url: string) => OSM_ENDPOINTS.includes(url);
  const settle = () => vi.waitFor(() => expect(probe().dataset.state).not.toBe("loading"));

  it("asks the open map from the reader's browser first, without our server", async () => {
    const fetchMock = vi.fn(async (url: string) => (isOverpass(url) ? new Response(JSON.stringify({ elements: ELEMENTS })) : new Response("{}", { status: 500 })));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "irpin" })));
    await settle();
    expect(probe().dataset).toMatchObject({ state: "ready", via: "browser", count: "1" });
    // Still an unchecked open-map record: a "24/7" tag on the map never becomes a 24/7 or urgent badge.
    expect(probe().dataset.first).toBe("unverified false false");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([OSM_ENDPOINTS[0]]);
  });

  it("falls back to our server when the browser gets no answer", async () => {
    const fetchMock = vi.fn(async (url: string) => (isOverpass(url) ? new Response("busy", { status: 504 }) : new Response(JSON.stringify(SERVER))));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "irpin" })));
    await settle();
    expect(probe().dataset).toMatchObject({ state: "ready", via: "server", count: "0" });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([...OSM_ENDPOINTS, "/api/places/city/irpin"]);
  });

  it("says so when neither the browser nor our server gets an answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) => (isOverpass(url) ? new Response("busy", { status: 504 }) : new Response(JSON.stringify({ error: "open_map_unavailable" }), { status: 503 }))));
    await act(async () => root.render(createElement(Probe, { id: "bucha" })));
    await settle();
    expect(probe().dataset.state).toBe("error");
  });

  it("asks nothing for Kyiv: its checked set ships with the page", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "kyiv" })));
    expect(probe().dataset.state).toBe("idle");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lets the browser reach exactly the Overpass servers it may ask (CSP connect-src)", () => {
    const connect = readFileSync("next.config.mjs", "utf8").match(/"connect-src ([^"]+)"/)?.[1].split(" ") ?? [];
    for (const endpoint of OSM_ENDPOINTS) expect(connect).toContain(new URL(endpoint).origin);
  });
});
