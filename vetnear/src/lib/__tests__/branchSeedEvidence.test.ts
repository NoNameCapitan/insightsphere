import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { getOpenNowStatus } from "@/lib/distance";

describe("branch-level evidence, not category-derived capabilities", () => {
  it("does not manufacture ratings or logistics from a row number or category", () => {
    for (const place of PLACES) {
      expect(place.rating, place.id).toBe(0);
      expect(place.deliveryAvailable, place.id).toBe(false);
      expect(place.pickupAvailable, place.id).toBe(false);
    }
  });
  it("contact/directory entries do not acquire template schedules, facilities or species", () => {
    for (const name of ["Алден-Вет (Позняки)", "MasterZoo (Ocean Plaza)", "Мика-вет"]) {
      const p = PLACES.find(place => place.name === name)!;
      expect(p).toBeDefined();
      expect(p.workingHours).toEqual([]);
      expect(getOpenNowStatus(p, new Date("2026-12-02T10:00:00Z"))).toBeNull();
      expect(p.services).toEqual([]);
      expect(p.animalTypes).toEqual([]);
      expect(p.hasXray).toBe(false);
      expect(p.hasSurgery).toBe(false);
    }
  });
  it("retains per-branch editorial evidence, without assuming a 24/7 service desk", () => {
    const mavet = PLACES.find(place => place.name === "MAVET Clinic & Groom")!;
    expect(mavet.workingHours).toHaveLength(7);
    expect(mavet.workingHours.every(h => h.open === "09:00" && h.close === "21:00")).toBe(true);
    expect(mavet.services).toContain("УЗД");
    expect(mavet.hasXray).toBe(false);
    const avet = PLACES.find(place => place.name === "А-Вет (Оболонь)")!;
    expect(avet.workingHours).toEqual([]);
    expect(avet.isOpen24_7).toBe(true);
    expect(avet.emergencyAvailable).toBe(false);
    expect(avet.services).not.toContain("Невідкладний прийом");
  });
});
