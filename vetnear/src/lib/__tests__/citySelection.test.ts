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

describe("open-map records of a city (1.60.1)", () => {
  const ELEMENTS = [{ type: "node", id: 7, lat: 50.52, lon: 30.25, tags: { amenity: "veterinary", name: "Ветклініка біля парку", opening_hours: "24/7" } }];
  let root: Root; let host: HTMLDivElement;
  beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); host = document.createElement("div"); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

  function Probe({ id }: { id: string }) {
    const feed = useCityPlaces(id);
    return createElement("div", {
      "data-state": feed.state,
      "data-direct": String(feed.state !== "idle" && Boolean(feed.direct)),
      "data-count": feed.places.length,
      "data-first": feed.places[0] ? `${feed.places[0].verificationStatus} ${feed.places[0].isOpen24_7} ${feed.places[0].emergencyAvailable}` : "",
    }, feed.state === "error" && feed.loadDirect ? createElement("button", { type: "button", onClick: feed.loadDirect }, "direct") : null);
  }
  const probe = () => host.firstElementChild as HTMLElement;
  const serverDown = (overpass: () => Response) => vi.fn(async (url: string) =>
    url.startsWith("/api/") ? new Response(JSON.stringify({ error: "open_map_unavailable" }), { status: 503 }) : overpass());

  it("asks the open map from this browser only after the reader presses the button", async () => {
    const fetchMock = serverDown(() => new Response(JSON.stringify({ elements: ELEMENTS })));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "irpin" })));
    expect(probe().dataset.state).toBe("error");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["/api/places/city/irpin"]);

    await act(async () => host.querySelector("button")!.click());
    expect(probe().dataset).toMatchObject({ state: "ready", direct: "true", count: "1" });
    // Still an unchecked open-map record: a "24/7" tag on the map never becomes a 24/7 or urgent badge.
    expect(probe().dataset.first).toBe("unverified false false");
    expect(fetchMock.mock.calls[1][0]).toBe(OSM_ENDPOINTS[0]);
  });

  it("says so when the reader's own request fails too, and offers no second direct try", async () => {
    vi.stubGlobal("fetch", serverDown(() => new Response("busy", { status: 504 })));
    await act(async () => root.render(createElement(Probe, { id: "bucha" })));
    await act(async () => host.querySelector("button")!.click());
    expect(probe().dataset).toMatchObject({ state: "error", direct: "true" });
    expect(host.querySelector("button")).toBeNull();
  });

  it("keeps the agreement to one city: another city is asked through our server first", async () => {
    const fetchMock = serverDown(() => new Response(JSON.stringify({ elements: ELEMENTS })));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "irpin" })));
    await act(async () => host.querySelector("button")!.click());
    await act(async () => root.render(createElement(Probe, { id: "brovary" })));
    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe("/api/places/city/brovary");
    expect(probe().dataset.state).toBe("error");
  });

  it("lets the browser reach exactly the Overpass servers it may ask (CSP connect-src)", () => {
    const connect = readFileSync("next.config.mjs", "utf8").match(/"connect-src ([^"]+)"/)?.[1].split(" ") ?? [];
    for (const endpoint of OSM_ENDPOINTS) expect(connect).toContain(new URL(endpoint).origin);
  });
});
