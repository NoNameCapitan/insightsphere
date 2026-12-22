import { beforeEach, describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { buildCityBook, CITY_BOOK_KEY, CITY_BOOK_SIZE, cityBookStale, readCityBooks, storeCityBook } from "@/lib/offline/cityBook";
import { makePlace } from "./fixtures";

const NIGHT = new Date("2026-12-23T02:10:00+02:00");
const NOON = new Date("2026-12-22T12:00:00+02:00");
const KYIV = { id: "kyiv", name: "Київ" };

class MemoryStorage {
  private map = new Map<string, string>();
  get length() { return this.map.size; }
  clear() { this.map.clear(); }
  getItem(key: string) { return this.map.get(key) ?? null; }
  key(index: number) { return [...this.map.keys()][index] ?? null; }
  removeItem(key: string) { this.map.delete(key); }
  setItem(key: string, value: string) { this.map.set(key, String(value)); }
}

describe("offline city book (1.67)", () => {
  let store: Storage;
  beforeEach(() => { store = new MemoryStorage() as unknown as Storage; });

  it("keeps the first 20 callable clinics, the urgent order first", () => {
    const book = buildCityBook(KYIV, PLACES, NIGHT)!;
    expect(book.entries.length).toBeLessThanOrEqual(CITY_BOOK_SIZE);
    expect(book.entries.length).toBeGreaterThan(5);
    expect(book.entries.every((entry) => entry.phone.length > 0)).toBe(true);
    expect(book.entries[0].name).toBe("А-Вет (Оболонь)");
    expect(book.entries[0].note).toBe("24/7 — зі слів закладу");
    // Priority rows come before the rest, never after.
    const lastPriority = book.entries.map((e) => e.priority).lastIndexOf(true);
    expect(book.entries.slice(0, lastPriority + 1).every((e) => e.priority)).toBe(true);
  });

  it("does not depend on the hour it was saved at", () => {
    const night = buildCityBook(KYIV, PLACES, NIGHT)!.entries.map((e) => e.id);
    const noon = buildCityBook(KYIV, PLACES, NOON)!.entries.map((e) => e.id);
    expect(noon).toEqual(night);
    expect(buildCityBook(KYIV, PLACES, NOON)!.entries.some((e) => e.note === "Відчинено за графіком")).toBe(false);
  });

  it("never lifts an open-map 24/7 tag, and leaves out records without a number", () => {
    const osm = makePlace({ id: "osm-x", dataSource: "osm_external", verificationStatus: "unverified", isOpen24_7: true, phone: "+380 44 000 00 01" });
    const silent = makePlace({ id: "no-phone", phone: "" });
    const book = buildCityBook({ id: "x", name: "Х" }, [osm, silent], NIGHT)!;
    expect(book.entries.map((e) => e.id)).toEqual(["osm-x"]);
    expect(book.entries[0].priority).toBe(false);
    expect(book.entries[0].note).toBe("Потребує перевірки");
  });

  it("stores three cities at most, the latest first, and survives a broken store", () => {
    for (const [id, name] of [["a", "А"], ["b", "Б"], ["c", "В"], ["d", "Г"]]) {
      storeCityBook({ cityId: id, cityName: name, savedAt: NOON.toISOString(), entries: [] }, store);
    }
    expect(readCityBooks(store).map((b) => b.cityId)).toEqual(["d", "c", "b"]);
    store.setItem(CITY_BOOK_KEY, "{not json");
    expect(readCityBooks(store)).toEqual([]);
  });

  it("refreshes a city after six hours", () => {
    const books = [{ cityId: "kyiv", cityName: "Київ", savedAt: NOON.toISOString(), entries: [] }];
    expect(cityBookStale(books, "kyiv", new Date(NOON.getTime() + 60_000))).toBe(false);
    expect(cityBookStale(books, "kyiv", new Date(NOON.getTime() + 7 * 3600_000))).toBe(true);
    expect(cityBookStale(books, "lviv", NOON)).toBe(true);
  });
});
