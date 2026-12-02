import { describe, expect, it } from "vitest";
import { buildCallScript, callScriptText, ON_THE_WAY, petAgeLabel } from "@/lib/triage/callScript";
import type { PetProfile } from "@/lib/types";

const today = new Date("2026-11-30T12:00:00Z");
const pet: PetProfile = {
  id: "p", name: "Мурка", animalType: "cat", breed: "британська", birthDate: "2022-03-15", weightKg: 4.2,
  allergies: "пеніцилін", emergencyNote: "погано переносить наркоз", preferredDistrict: "darnytskyi",
  vaccinations: [
    { id: "v1", date: "2025-02-01", name: "Сказ", createdAt: "x" },
    { id: "v2", date: "2026-02-10", name: "Комплексна", createdAt: "x" },
  ],
  createdAt: "x", updatedAt: "x",
};

describe("call crib sheet for urgent situations", () => {
  it("fills what the medical card knows", () => {
    const lines = Object.fromEntries(buildCallScript(pet, today).map((l) => [l.label, l]));
    expect(lines["Хто"].value).toBe("Кіт, Мурка, британська, 4 роки");
    expect(lines["Вага"]).toMatchObject({ value: "4,2 кг · дату не вказано", known: true });
    expect(lines["Алергії"].value).toBe("пеніцилін");
    expect(lines["Нотатка власника"].value).toBe("погано переносить наркоз");
    expect(lines["Останнє щеплення"].value).toBe("Комплексна, 10.02.2026");
    expect(lines["Що сталося"].known).toBe(false);
  });

  it("uses the latest valid measured weight, not a backfilled profile value, invalid date or future entry", () => {
    const history = [["2025-12-01", 3], ["2026-10-02", 4.7], ["2026-02-30", 8], ["2026-12-01", 9]] as const;
    const weightHistory = history.map(([date, weightKg]) => ({ id: date, createdAt: date, date, weightKg }));
    const line = buildCallScript({ ...pet, weightHistory }, today).find((r) => r.label === "Вага");
    expect(line?.value).toBe("4,7 кг · 02.10.2026");
  });

  it("without a card leaves clear blanks and no invented facts", () => {
    const lines = buildCallScript(null, today);
    expect(lines.every((l) => !l.known)).toBe(true);
    expect(lines.map((l) => l.label)).not.toContain("Останнє щеплення");
    expect(callScriptText(lines)).toContain("• Вага: ____");
  });

  it("states age in correct Ukrainian forms", () => {
    expect(petAgeLabel({ birthDate: "2026-05-20" }, today)).toBe("6 місяців");
    expect(petAgeLabel({ birthDate: "2025-11-30" }, today)).toBe("1 рік");
    expect(petAgeLabel({ birthDate: "2021-01-01" }, today)).toBe("5 років");
    expect(petAgeLabel({ ageYears: 2 }, today)).toBe("2 роки");
    expect(petAgeLabel({}, today)).toBe("");
  });

  it("keeps travel advice conservative: no dosing, no induced vomiting", () => {
    expect(ON_THE_WAY.join(" ")).toContain("не викликайте блювання без вказівки лікаря");
    expect(ON_THE_WAY.join(" ")).not.toMatch(/мг|таблетк|дозу/);
  });
});
