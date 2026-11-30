// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { clearRecentPlaces, getRecentPlaces, parseRecentPlaces, RECENT_PLACES_KEY, recordRecentPlace, withRecent, type RecentPlace } from "@/lib/recent/store";

const place = (id: string): Omit<RecentPlace, "viewedAt"> => ({ id, slug: id, name: `Заклад ${id}`, category: "veterinary_clinic", address: "вул. Тестова, 1" });

beforeEach(() => localStorage.clear());

describe("recently viewed places", () => {
  it("keeps the newest first, without duplicates, capped at six", () => {
    for (const id of ["a", "b", "c", "d", "e", "f", "g"]) recordRecentPlace(place(id));
    recordRecentPlace(place("c"));
    expect(getRecentPlaces().map((p) => p.id)).toEqual(["c", "g", "f", "e", "d", "b"]);
  });

  it("drops anything in storage that is not a snapshot", () => {
    localStorage.setItem(RECENT_PLACES_KEY, JSON.stringify([{ id: "x" }, 42, { ...place("ok"), viewedAt: "2026-11-30" }]));
    expect(getRecentPlaces().map((p) => p.id)).toEqual(["ok"]);
    expect(parseRecentPlaces("{")).toEqual([]);
    expect(parseRecentPlaces('{"a":1}')).toEqual([]);
  });

  it("clears on request and stays pure in the helper", () => {
    recordRecentPlace(place("a"));
    clearRecentPlaces();
    expect(getRecentPlaces()).toEqual([]);
    const list = withRecent([], { ...place("a"), viewedAt: "t" }, 2);
    expect(withRecent(list, { ...place("b"), viewedAt: "t" }, 2).map((p) => p.id)).toEqual(["b", "a"]);
    expect(list.map((p) => p.id)).toEqual(["a"]);
  });
});
