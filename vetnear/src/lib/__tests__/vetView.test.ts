import { describe, expect, it } from "vitest";
import { petAgeText, vetSheet, vetSheetText } from "@/lib/pets/vetView";
import type { PetProfile } from "@/lib/types";

const NOW = new Date("2026-12-22T12:00:00+02:00");
const base: PetProfile = { id: "p1", name: "Мурчик", animalType: "cat", sex: "male", createdAt: "2026-01-01", updatedAt: "2026-01-01" };

describe("«Показати лікарю» (1.67)", () => {
  it("counts age from the birth date, and marks a typed age as approximate", () => {
    expect(petAgeText({ birthDate: "2022-06-10" }, NOW)).toBe("4 роки");
    expect(petAgeText({ birthDate: "2025-12-30" }, NOW)).toBe("11 місяців");
    expect(petAgeText({ birthDate: "2025-02-01" }, NOW)).toBe("1 рік 10 місяців");
    expect(petAgeText({ ageYears: 7 }, NOW)).toBe("≈ 7 років");
    expect(petAgeText({}, NOW)).toBeNull();
  });

  it("says «не вказано» for a missing allergy, never «немає»", () => {
    const text = vetSheetText(base, NOW);
    expect(text).toContain("Алергії: не вказано");
    expect(text).not.toMatch(/алергій немає/i);
    expect(text).toContain("Останнє щеплення: не вказано");
  });

  it("puts the latest vaccination, weight and parasite treatment first", () => {
    const pet: PetProfile = {
      ...base, birthDate: "2022-06-10", breed: "британська", allergies: "пеніцилін", emergencyNote: "погано переносить анестезію",
      weightKg: 4, weightHistory: [{ id: "w1", date: "2026-03-01", weightKg: 4.1, createdAt: "" }, { id: "w2", date: "2026-11-12", weightKg: 4.35, createdAt: "" }],
      vaccinations: [{ id: "v1", date: "2025-03-01", name: "Сказ", createdAt: "" }, { id: "v2", date: "2026-03-12", name: "Комплексна", nextDate: "2027-03-12", createdAt: "" }],
      treatments: [{ id: "t1", kind: "flea_tick", date: "2026-10-01", name: "Краплі від бліх", createdAt: "" }],
      microchipNumber: "900 000 000 000 001",
    };
    const sheet = vetSheet(pet, NOW);
    expect(sheet.summary).toBe("Кіт · британська · хлопчик · 4 роки");
    expect(sheet.lines).toEqual([
      { label: "Вага", value: "4,35 кг", note: "12.11.2026" },
      { label: "Останнє щеплення", value: "Комплексна", note: "12.03.2026 · наступне 12.03.2027" },
      { label: "Від паразитів", value: "Краплі від бліх", note: "01.10.2026" },
      { label: "Мікрочіп", value: "900 000 000 000 001" },
    ]);
    const text = vetSheetText(pet, NOW);
    expect(text.split("\n")[1]).toBe("Алергії: пеніцилін");
    expect(text).toContain("Важливо в невідкладній ситуації: погано переносить анестезію");
    expect(text.endsWith("З медкартки «Ветнір», заповнено власником.")).toBe(true);
  });
});
