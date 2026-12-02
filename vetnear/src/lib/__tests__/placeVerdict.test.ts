import { describe, expect, it } from "vitest";
import { placeVerdict } from "@/lib/places/verdict";
import { makePlace, NOON } from "./fixtures";

describe("an actionable verdict without inventing current intake", () => {
  it("describes published hours, including a previous day's overnight interval", () => {
    expect(placeVerdict(makePlace(), "normal", false, NOON)).toBe("За графіком — до 20:00");
    const p = makePlace({ workingHours: [{ day: 3, open: "21:00", close: "02:30" }] });
    expect(placeVerdict(p, "normal", false, new Date("2026-07-01T23:00:00Z"))).toBe("Нічний прийом уточніть перед виїздом");
    expect(placeVerdict(p, "normal", false, new Date("2026-07-02T13:00:00Z"))).toBe("Графік на сьогодні не вказано");
  });
  it("payment, an all-day ward and doctor-on-site claims cannot establish emergency intake", () => {
    const p = makePlace({ tier: "promoted", promotedUntil: "2099-12-30", emergencyAvailable: true, nightDoctorOnSite: true, isOpen24_7: true });
    expect(placeVerdict(p, "normal", true, NOON)).toBe("Невідкладний прийом не підтверджено дзвінком");
    expect(placeVerdict(p, "normal", false, NOON)).toBe("Нічний прийом уточніть перед виїздом");
    const clinical = { ...p, phoneConfirmedAt: "2026-06-12", phoneConfirmedBy: "staff" };
    expect(placeVerdict(clinical, "normal", true, NOON)).toBe("Невідкладний прийом підтверджено дзвінком · 12.06.2026");
    expect(placeVerdict(clinical, "closed", true, NOON)).toBe("Зачинено через червону загрозу");
    expect(placeVerdict(clinical, "call_first", true, NOON)).toContain("спочатку зателефонуйте");
  });
});
