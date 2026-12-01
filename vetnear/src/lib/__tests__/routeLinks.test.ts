// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { feedback, FEEDBACK_EVENT, type FeedbackMessage } from "@/lib/feedback";
import { googleMapsRoute, isTravelMode, TRAVEL_MODES } from "@/lib/maps";
import { readTravelMode, TRAVEL_MODE_KEY, writeTravelMode } from "@/lib/route/travelMode";

const clinic = { latitude: 50.4651, longitude: 30.5153, name: "Ветклініка «Поділ»", address: "вул. Ярославська, 56" };

beforeEach(() => localStorage.clear());

describe("Google Maps deep links", () => {
  it("routes to exact coordinates by default and keeps the chosen travel mode", () => {
    const url = new URL(googleMapsRoute(clinic, null, "walking"));
    expect(url.origin + url.pathname).toBe("https://www.google.com/maps/dir/");
    expect(Object.fromEntries(url.searchParams)).toEqual({ api: "1", destination: "50.4651,30.5153", travelmode: "walking" });
  });

  it("uses name + official address only when coordinates are approximate", () => {
    const url = new URL(googleMapsRoute({ ...clinic, routeByAddress: true }, { latitude: 50.45, longitude: 30.52 }, "transit"));
    expect(url.searchParams.get("destination")).toBe("Ветклініка «Поділ», вул. Ярославська, 56, Київ");
    expect(url.searchParams.get("origin")).toBe("50.45,30.52");
    expect(url.searchParams.get("travelmode")).toBe("transit");
    expect(googleMapsRoute({ ...clinic, routeByAddress: true })).toContain("%20");
  });

  it("falls back to coordinates and driving on bad input (fail closed)", () => {
    const url = new URL(googleMapsRoute({ ...clinic, routeByAddress: true, address: "  " }, null, "teleport" as never));
    expect(url.searchParams.get("destination")).toBe("50.4651,30.5153");
    expect(url.searchParams.get("travelmode")).toBe("driving");
    expect(TRAVEL_MODES.map((m) => m.value).every(isTravelMode)).toBe(true);
  });
});

describe("remembered travel mode", () => {
  it("defaults to driving, remembers a valid choice and ignores junk", () => {
    expect(readTravelMode()).toBe("driving");
    writeTravelMode("transit");
    expect(readTravelMode()).toBe("transit");
    localStorage.setItem(TRAVEL_MODE_KEY, "rocket");
    expect(readTravelMode()).toBe("driving");
  });
});

describe("action feedback", () => {
  it("tells a desktop user the number when a call cannot start", () => {
    const seen: FeedbackMessage[] = [];
    const listener = vi.fn((event: Event) => seen.push((event as CustomEvent<FeedbackMessage>).detail));
    window.addEventListener(FEEDBACK_EVENT, listener);
    feedback.call("Ветклініка «Поділ»", "+380441234567");
    feedback.route("walking");
    feedback.saved(true);
    window.removeEventListener(FEEDBACK_EVENT, listener);
    expect(seen[0]).toEqual({ text: "Дзвінок у «Ветклініка «Поділ»»", detail: "Якщо дзвінок не почався, наберіть: +380441234567" });
    expect(seen[1].detail).toContain("пішки");
    expect(seen[2].text).toBe("Збережено в «Збережені місця»");
  });
});
