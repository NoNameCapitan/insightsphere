// @vitest-environment jsdom
// 1.68: the map and the list open around the reader, without a crowd and without asking twice.
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGeolocation } from "@/hooks/useGeolocation";
import { MapFilter } from "@/components/ukraine/MapFilter";
import { featurePoints, FEATURED_MAX, markersOf, ringKm, type MapPoint } from "@/components/ukraine/placeLayer";
import { NO_MAP_TOGGLES } from "@/lib/places/quickToggles";
import { locationAllowed, READER_POINT_KEY, readReaderPoint, saveReaderPoint } from "@/lib/geo/readerPoint";
import type { Place, PlaceCategory } from "@/lib/types";

const point = (id: string, category: PlaceCategory, x: number, z = 0): MapPoint => ({ id, x, z, checked: false, place: { id, category, name: id } as Place });
const here = { x: 0, z: 0 };

describe("full pins around a point", () => {
  it("keeps clinics on the map however many shops are nearer", () => {
    const shops = Array.from({ length: 40 }, (_, i) => point(`shop${i}`, "pet_store", 1 + i / 10));
    const clinics = Array.from({ length: 6 }, (_, i) => point(`vet${i}`, "veterinary_clinic", 10 + i));
    const chosen = featurePoints([...shops, ...clinics, point("ph", "vet_pharmacy", 30)], here, 0, true).map((p) => p.id);
    expect(chosen).toHaveLength(FEATURED_MAX);
    expect(chosen.filter((id) => id.startsWith("vet"))).toHaveLength(6);
    expect(chosen).toContain("ph");
    expect(chosen.filter((id) => id.startsWith("shop"))).toEqual(["shop0"]);
  });
  it("orders by distance alone and never lets two pins touch; the nearest one wins", () => {
    const all = [point("far", "veterinary_clinic", 9), point("near", "veterinary_clinic", 1), point("beside", "veterinary_clinic", 1.2), point("mid", "veterinary_clinic", 5)];
    expect(featurePoints(all, here, 1, false).map((p) => p.id)).toEqual(["near", "mid", "far"]);
    expect(featurePoints([], here, 1, true)).toEqual([]);
  });
  it("loses no record: whatever is not a pin is in a dot, and the open card stays a pin under a filter", () => {
    const all = Array.from({ length: 30 }, (_, i) => point(`p${i}`, "veterinary_clinic", i % 6, Math.floor(i / 6)));
    const shown = all.slice(0, 25);
    const markers = markersOf(all, shown, new Set(["p0", "p29"]), 1.5);
    expect(markers.filter((m) => m.look === "pin").map((m) => m.id)).toEqual(["p0", "p29"]);
    expect(markers.filter((m) => m.look === "dot").flatMap((m) => m.points.map((p) => p.id)).sort()).toEqual(shown.slice(1).map((p) => p.id).sort());
  });
  it("draws the largest round ring that fits", () => {
    expect([0.05, 0.25, 0.9, 1, 7, 300].map(ringKm)).toEqual([0.1, 0.2, 0.5, 1, 5, 50]);
  });
});

describe("the reader's point", () => {
  const geolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  const permissions = Object.getOwnPropertyDescriptor(navigator, "permissions");
  const gps = vi.fn((ok: PositionCallback) => ok({ coords: { latitude: 50.46, longitude: 30.51 } } as GeolocationPosition));
  const allow = (state: string) => Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async () => ({ state }) } });
  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    localStorage.clear(); gps.mockClear();
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: gps } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    for (const [key, was] of [["geolocation", geolocation], ["permissions", permissions]] as const) {
      if (was) Object.defineProperty(navigator, key, was); else Reflect.deleteProperty(navigator, key);
    }
  });
  const mount = async (stillWanted?: () => boolean) => {
    function Probe() {
      const geo = useGeolocation();
      return h("button", { onClick: () => geo.resume(stillWanted) }, geo.coords ? String(geo.coords.latitude) : geo.status);
    }
    const host = document.createElement("div"), root = createRoot(host);
    await act(async () => root.render(h(Probe)));
    await act(async () => { host.querySelector("button")!.click(); });
    return { text: () => host.textContent, done: () => act(async () => root.unmount()) };
  };

  it("never asks for location by itself unless the site already has permission", async () => {
    for (const state of ["prompt", "denied"]) {
      allow(state);
      const probe = await mount();
      expect(gps).not.toHaveBeenCalled();
      expect(probe.text()).toBe("idle");
      await probe.done();
    }
    Reflect.deleteProperty(navigator, "permissions");
    expect(await locationAllowed()).toBe(false);
  });
  it("uses a permission given earlier, and keeps the point on this device", async () => {
    allow("granted");
    const probe = await mount();
    expect(probe.text()).toBe("50.46");
    expect(JSON.parse(localStorage.getItem(READER_POINT_KEY)!)).toEqual({ latitude: 50.46, longitude: 30.51 });
    await probe.done();
  });
  it("leaves the page alone when the reader has started using it", async () => {
    allow("granted");
    const probe = await mount(() => false);
    expect(gps).toHaveBeenCalledTimes(1);
    expect(probe.text()).toBe("idle");
    expect(readReaderPoint()).toBeNull();
    await probe.done();
  });
  it("ignores a broken or impossible saved point", () => {
    for (const bad of ["{", "null", "{\"latitude\":999,\"longitude\":3}"]) { localStorage.setItem(READER_POINT_KEY, bad); expect(readReaderPoint()).toBeNull(); }
    saveReaderPoint({ latitude: 50, longitude: 30 });
    expect(readReaderPoint()).toEqual({ latitude: 50, longitude: 30 });
  });
});

describe("the kinds on the map", () => {
  it("opens from one button, takes a choice, folds back with focus on the button; Esc folds it too", async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const host = document.body.appendChild(document.createElement("div")), root = createRoot(host);
    const onCategory = vi.fn(), onToggle = vi.fn();
    await act(async () => root.render(h(MapFilter, { category: "all", counts: new Map<PlaceCategory, number>([["veterinary_clinic", 7]]), total: 9, only: { ...NO_MAP_TOGGLES, phone: true }, onCategory, onToggle })));
    const trigger = host.querySelector<HTMLButtonElement>("[aria-controls=map-kinds]")!;
    expect(trigger.textContent).toContain("з телефоном");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await act(async () => trigger.click());
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    const kinds = [...host.querySelectorAll<HTMLButtonElement>("[role=group][aria-label='Що показати'] button")];
    expect(kinds.map((b) => b.textContent)).toEqual(["Усі9", "Ветклініки7"]);
    await act(async () => kinds[1].click());
    expect(onCategory).toHaveBeenCalledWith("veterinary_clinic");
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(trigger);
    await act(async () => trigger.click());
    await act(async () => { trigger.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals();
  });
});
