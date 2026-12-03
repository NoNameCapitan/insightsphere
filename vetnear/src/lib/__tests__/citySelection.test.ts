// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openSnapshotUrl } from "@/lib/cities/openSnapshot";
import { readSelectedCity, saveSelectedCity, useCityPlaces, type OpenCityFile } from "@/lib/cities/selection";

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

describe("open-data records of a city (1.61: a snapshot on our own site)", () => {
  const file = (city: string): OpenCityFile => ({
    v: 1,
    city,
    osm: {
      at: "2026-12-03T02:08:18Z", attribution: "© учасники OpenStreetMap (ODbL)", license: "ODbL-1.0",
      elements: [{ type: "node", id: 7, lat: 50.52, lon: 30.25, tags: { amenity: "veterinary", name: "Ветклініка біля парку", opening_hours: "24/7" } }],
    },
    overture: {
      release: "2026-11-18.0", attribution: "Overture Maps Foundation (CDLA-Permissive-2.0)", license: "CDLA-Permissive-2.0",
      records: [{ id: "0b9b2f1e-0000-4000-8000-000000000001", lat: 50.521, lon: 30.251, name: "Грумінг Хвостик", category: "grooming", phone: "+380671234567" }],
    },
  });
  let root: Root; let host: HTMLDivElement;
  beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); host = document.createElement("div"); root = createRoot(host); });
  afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

  function Probe({ id }: { id: string | null }) {
    const feed = useCityPlaces(id);
    return createElement("div", {
      "data-state": feed.state,
      "data-count": feed.places.length,
      "data-sources": feed.places.map((p) => p.dataSource).join(" "),
      "data-flags": feed.places.map((p) => `${p.verificationStatus} ${p.isOpen24_7} ${p.emergencyAvailable}`).join(" | "),
    });
  }
  const probe = () => host.firstElementChild as HTMLElement;
  const settle = () => vi.waitFor(() => expect(probe().dataset.state).not.toBe("loading"));

  it("loads the city's file from our own site and nowhere else", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(file("irpin"))));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "irpin" })));
    await settle();
    expect(probe().dataset).toMatchObject({ state: "ready", count: "2", sources: "osm_external overture_external" });
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([openSnapshotUrl("irpin")]);
    expect(openSnapshotUrl("irpin")).toMatch(/^\/data\/open\/\d{8}-[0-9a-f]{8}\/irpin\.json$/);
    // Still unchecked records: a "24/7" tag on the map never becomes a 24/7 or urgent badge.
    expect(probe().dataset.flags).toBe("unverified false false | unverified false false");
  });

  it("loads Kyiv's file too: open-data records beside its checked set", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify(file("kyiv"))));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: "kyiv" })));
    await settle();
    expect(probe().dataset.state).toBe("ready");
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([openSnapshotUrl("kyiv")]);
  });

  it("says so when the file is missing or belongs to another city", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("not found", { status: 404 })));
    await act(async () => root.render(createElement(Probe, { id: "bucha" })));
    await settle();
    expect(probe().dataset.state).toBe("error");
    await act(async () => root.unmount());
    root = createRoot(host);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(file("lviv")))));
    await act(async () => root.render(createElement(Probe, { id: "bucha" })));
    await settle();
    expect(probe().dataset.state).toBe("error");
  });

  it("asks nothing without a city", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    await act(async () => root.render(createElement(Probe, { id: null })));
    expect(probe().dataset.state).toBe("idle");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("no longer lets the browser reach Overpass (CSP connect-src)", () => {
    const connect = readFileSync("next.config.mjs", "utf8").match(/"connect-src ([^"]+)"/)?.[1] ?? "";
    expect(connect).not.toMatch(/overpass/);
  });
});
