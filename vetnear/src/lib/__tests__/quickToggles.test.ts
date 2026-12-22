import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PLACES } from "@/lib/data/places";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";
import { MAP_TOGGLES, LIST_TOGGLES, passesQuickToggles } from "@/lib/places/quickToggles";
import { makePlace } from "./fixtures";

const NIGHT = new Date("2026-12-23T02:10:00+02:00");
const aVet = PLACES.find((p) => p.name === "А-Вет (Оболонь)")!;
const osm24 = makePlace({ id: "osm-24", dataSource: "osm_external", verificationStatus: "unverified", isOpen24_7: true, nightDoctorOnSite: true });

describe("quick toggles (1.67)", () => {
  it("never let an open-map 24/7 tag pass for round-the-clock (charter)", () => {
    expect(passesQuickToggles(osm24, { allDay: true }, NIGHT)).toBe(false);
    expect(passesQuickToggles(aVet, { allDay: true }, NIGHT)).toBe(true);
  });
  it("need a number that can be dialled for «З телефоном»", () => {
    expect(passesQuickToggles(makePlace({ phone: "" }), { phone: true })).toBe(false);
    expect(passesQuickToggles(makePlace({ phone: "+380 44 000 00 00" }), { phone: true })).toBe(true);
    expect(passesQuickToggles(makePlace({ phone: "" }), {})).toBe(true);
  });
  it("filter the list by the same rule as the map", () => {
    const listed = getRecommendedPlaces([osm24, aVet], null, { filters: { ...DEFAULT_FILTERS, allDay: true }, now: NIGHT })
      .places.map((p) => p.id);
    expect(listed).toContain(aVet.id);
    expect(listed).not.toContain(osm24.id);
  });
  it("name the toggles the brief names, and keep the wording out of the map file", () => {
    expect(MAP_TOGGLES.map((t) => t.label)).toEqual(["Тільки перевірені", "З телефоном", "24/7"]);
    expect(LIST_TOGGLES.map((t) => t.key)).toEqual(["fresh", "phone", "allDay"]);
    const atlas = readFileSync(join(process.cwd(), "src/components/ukraine/PlaceAtlas.tsx"), "utf8");
    expect(atlas).toContain("passesQuickToggles");
  });
});
