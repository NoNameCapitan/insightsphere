// @vitest-environment jsdom
import { act, createElement as h } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useGeolocation } from "@/hooks/useGeolocation";
import { GeoFallback } from "@/components/GeoFallback";

it("a guest who denies GPS can choose a Kyiv preset with no data network", async () => {
  function Probe() {
    const geo = useGeolocation();
    return h("div", null, h("output", null, geo.status),
      h("button", {onClick: geo.request}, "GPS"),
      geo.status === "denied" && h(GeoFallback, {onResolved: geo.setManual}),
      geo.coords && h("span", null, String(geo.coords.latitude)));
  }
  const original = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  const fetch = vi.fn(async () => { throw Error("offline"); });
  const gps = vi.fn((_ok: PositionCallback, fail: (err: Partial<GeolocationPositionError>) => void) =>
    fail({ code: 1, PERMISSION_DENIED: 1, message: "Permission denied" }));
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetch);
  Object.defineProperty(navigator, "geolocation", {configurable:true, value:{getCurrentPosition:gps}});
  const host = document.createElement("div"); const root = createRoot(host);
  try {
    localStorage.clear(); await act(async () => root.render(h(Probe)));
    expect(gps).not.toHaveBeenCalled();
    await act(async () => host.querySelector("button")!.click());
    expect(host.querySelector("output")!.textContent).toBe("denied");
    const choice = [...host.querySelectorAll("button")].find(b => b.textContent === "Київ — Поділ");
    expect(choice).toBeDefined(); await act(async () => choice!.click());
    expect(host.querySelector("output")!.textContent).toBe("manual");
    expect(host.querySelector("span")!.textContent).toBe("50.4659");
    expect(gps).toHaveBeenCalledTimes(1); expect(fetch).not.toHaveBeenCalled();
  } finally {
    await act(async () => root.unmount()); localStorage.clear(); vi.unstubAllGlobals();
    if (original) Object.defineProperty(navigator, "geolocation", original); else Reflect.deleteProperty(navigator, "geolocation");
  }
});
