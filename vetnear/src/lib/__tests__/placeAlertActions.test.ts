// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlaceActions } from "@/components/PlaceActions";
import { PLACES } from "@/lib/data/places";
import { OFFICIAL_ALERT_MAP } from "@/lib/safety/client";
import type { Place } from "@/lib/types";

let host: HTMLDivElement;
let root: Root;
const testPlace = (category: Place["category"], municipal = false): Place => ({
  ...PLACES[0], id: "test-detail", phone: "+380000000000", category,
  alertPolicy: municipal ? "municipal_severity_based" : undefined,
});
const routes = () => host.querySelectorAll('a[href^="https://www.google.com/maps/dir/"]');
const render = async (place: Place) => { await act(async () => { root.render(createElement(PlaceActions, { place })); }); };
const status = (state: string, level: string) => new Response(JSON.stringify({ state, level, checkedAt: new Date().toISOString() }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div"); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});

describe("clinic detail: desktop and sticky mobile actions share one city alert", () => {
  it("blocks both municipal route links on red without hiding calls; restores each on all-clear", async () => {
    let red = true;
    const fetcher = vi.fn(async () => red ? status("active", "red") : status("inactive", "unknown"));
    vi.stubGlobal("fetch", fetcher);
    await render(testPlace("veterinary_clinic", true));
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(routes()).toHaveLength(0);
    expect(host.querySelectorAll('[aria-disabled="true"]')).toHaveLength(2);
    expect(host.querySelectorAll('a[href^="tel:"]')).toHaveLength(2);
    red = false;
    await act(async () => { await vi.advanceTimersByTimeAsync(30_000); });
    expect(routes()).toHaveLength(2);
  });
  it("keeps private routes and explains call-first even on red", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => status("active", "red")));
    await render(testPlace("veterinary_clinic"));
    expect(routes()).toHaveLength(2);
    expect(host.querySelector('[role="status"]')?.textContent).toContain("спочатку зателефонуйте");
  });
  it("preserves ordinary destinations if the status is unavailable and links to the official source", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 503 })));
    await render(testPlace("veterinary_clinic", true));
    expect(routes()).toHaveLength(2);
    // 1.72: below the keys, so it is not the first status on the page.
    expect([...host.querySelectorAll('[role="status"]')].map((el) => el.textContent).join(" ")).toContain("не підтверджує прийом");
    expect(host.querySelector(`a[href="${OFFICIAL_ALERT_MAP}"]`)).not.toBeNull();
  });
  it("does not start polling the alert service on a shop page", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    await render(testPlace("pet_store"));
    await act(async () => { await vi.advanceTimersByTimeAsync(61_000); });
    expect(fetcher).not.toHaveBeenCalled();
    expect(routes()).toHaveLength(2);
  });
});
