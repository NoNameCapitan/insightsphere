import { describe, expect, it } from "vitest";
import { displayPhone } from "@/lib/places/phone";
import { normalizeSearch, suggestBranches } from "@/lib/directorySearch";

const entries = [
  {slug:"a", name:"Ветеринарна клініка", address:"вул. Сім’ї, 21-Б"},
  {slug:"b", name:"Ветеринарна аптека", address:"вул. Сімʼї, 10"},
  {slug:"c", name:"Клініка біля парку", address:"вул. Героїв, 2"},
  {slug:"d", name:"Клініка", address:"вул. Весняна, 6"},
  {slug:"e", name:"Цілодобова клініка", address:"вул. Зелена, 10"},
];

describe("local branch suggestions", () => {
  it("waits for two meaningful characters", () => {
    for (const q of ["", " в ", "в.", "!!!"]) expect(suggestBranches(entries,q)).toEqual([]);
  });
  it("normalizes house numbers, punctuation and Ukrainian apostrophes consistently", () => {
    expect(normalizeSearch("Сім’ї 21-Б")).toEqual(normalizeSearch(" СІМ'Ї, 21 б"));
    expect(suggestBranches(entries,"сім'ї 21")).toEqual([entries[0]]);
  });
  it("accepts a street and part of the name in any order", () => {
    expect(suggestBranches(entries,"сім’ї апт")).toEqual([entries[1]]);
    expect(suggestBranches(entries,"парку сім’ї")).toEqual([]);
  });
  it("caps matches and prioritizes exact and prefix names without mutating the catalog", () => {
    expect(suggestBranches(entries,"клініка").map(e=>e.slug)).toEqual(["d","c","a"]);
    expect(entries.map(e=>e.slug)).toEqual(["a","b","c","d","e"]);
  });
});

describe("directory phone labels", () => {
  it("groups a Ukrainian number without changing nonstandard text", () => {
    expect(displayPhone("+380000000000")).toBe("+380 00 000 00 00");
    expect(displayPhone("internal 100")).toBe("internal 100");
  });
});
