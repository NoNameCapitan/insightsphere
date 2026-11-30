// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useGeolocation } from "@/hooks/useGeolocation";

it("ignores corrupt saved coordinates and keeps a manual choice when an earlier GPS request finishes", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const oldGeo = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  const gps = vi.fn<Geolocation["getCurrentPosition"]>();
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: { getCurrentPosition: gps } });
  localStorage.setItem("vetnear:coords", JSON.stringify({ latitude: 120, longitude: 30 }));
  const root = createRoot(document.createElement("div"));
  let geo: ReturnType<typeof useGeolocation>;
  function Probe() { geo = useGeolocation(); return null; }
  try {
    await act(async () => root.render(createElement(Probe)));
    expect(geo!.coords).toBeNull();
    await act(async () => geo.request());
    const manual = { latitude: 50.46, longitude: 30.50 };
    await act(async () => geo.setManual(manual));
    await act(async () => gps.mock.calls[0][0]({
      coords: { latitude: 50.44, longitude: 30.42 },
    } as GeolocationPosition));
    expect(geo!.status).toBe("manual");
    expect(geo!.coords).toEqual(manual);
    expect(JSON.parse(localStorage.getItem("vetnear:coords")!)).toEqual(manual);
  } finally {
    await act(async () => root.unmount());
    if (oldGeo) Object.defineProperty(navigator, "geolocation", oldGeo);
    else Reflect.deleteProperty(navigator, "geolocation");
    localStorage.clear();
    vi.unstubAllGlobals();
  }
});
