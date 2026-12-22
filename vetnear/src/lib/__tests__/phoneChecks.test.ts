// Phone checks → data (1.52): one answered call upgrades only the facts it is
// about, for that branch, dated and signed. See scripts/phone-checks.mjs.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyPhoneChecks, parseCsv, readPhoneChecks, writeCallSheet } from "../../../scripts/phone-checks.mjs";
import { PLACES } from "@/lib/data/places";
import { auditPlace } from "@/lib/data/quality";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import type { Place } from "@/lib/types";

const HEADER = "place_id,called_at,caller,reached,address_ok,phone_ok,hours_24_7,night_intake_now,animals,notes";
const clinic = PLACES.find((p) => p.id === "alden-vet-solomianka-c2")!;

function checks(rows: string[], today = "2026-12-10") {
  const dir = mkdtempSync(join(tmpdir(), "vetnear-calls-"));
  const file = join(dir, "phone-checks.csv");
  writeFileSync(file, [HEADER, ...rows].join("\n"));
  return readPhoneChecks(PLACES, file, today);
}
const apply = (rows: string[]) => applyPhoneChecks(PLACES, checks(rows)).places.find((p: Place) => p.id === clinic.id) as Place;

describe("phone checks", () => {
  it("parses quoted fields with commas and quotes", () => {
    expect(parseCsv('a,"b, ""c""",d\n')).toEqual([["a", 'b, "c"', "d"]]);
  });

  it("change nothing when nobody answered — no answer is not a refusal", () => {
    expect(apply([`${clinic.id},2026-12-03,,no,,,,,,`])).toEqual(clinic);
  });

  it("verify address and phone by phone, dated and signed, without promising care", () => {
    const p = apply([`${clinic.id},2026-12-03,Іван,yes,yes,yes,unknown,unknown,,`]);
    expect(p.verificationStatus).toBe("verified");
    expect(p.lastVerifiedAt).toBe("2026-12-03");
    expect(p.verifiedBy).toBe("VetNear phone call (Іван)");
    expect(p.emergencyAvailable).toBe(false);
    expect(p.isOpen24_7).toBe(clinic.isOpen24_7);
  });

  it("keep 24/7 and urgent intake as separate facts; intake is evidence for 30 days", () => {
    const p = apply([`${clinic.id},2026-12-03,Іван,yes,yes,yes,no,yes,dog;cat,"лікар до 02:00"`]);
    expect(p.isOpen24_7).toBe(false);
    expect(p.hours24ConfirmedAt ?? null).toBeNull();
    expect(p.emergencyAvailable).toBe(true);
    expect(p.phoneConfirmedAt).toBe("2026-12-03");
    expect(p.supportedEmergencyAnimals).toEqual(["dog", "cat"]);
    expect(isPhoneConfirmedEmergency(p, new Date("2026-12-20T12:00:00Z"))).toBe(true);
    expect(isPhoneConfirmedEmergency(p, new Date("2027-01-10T12:00:00Z"))).toBe(false);
    expect(auditPlace(p, new Date("2026-12-10")).filter((i) => i.severity === "critical")).toEqual([]);
  });

  it("let the latest answered call win and flag a wrong address", () => {
    const p = apply([`${clinic.id},2026-12-01,Іван,yes,yes,yes,,,,`, `${clinic.id},2026-12-05,Оля,yes,no,yes,,,,`]);
    expect(p.verificationStatus).toBe("needs_review");
    expect(p.dataWarning).toContain("адресу не підтвердили");
  });

  it("refuse rows that would publish something nobody heard", () => {
    expect(() => checks(["no-such-branch,2026-12-03,Іван,yes,yes,yes,,,,"])).toThrow(/unknown place_id/);
    expect(() => checks([`${clinic.id},2026-12-30,Іван,yes,yes,yes,,,,`])).toThrow(/future/);
    expect(() => checks([`${clinic.id},2026-12-03,,yes,yes,yes,,,,`])).toThrow(/caller is required/);
    expect(() => checks([`${clinic.id},2026-12-03,Іван,no,yes,,,,,`])).toThrow(/only when someone answered/);
    expect(() => checks([`${clinic.id},2026-12-03,Іван,yes,maybe,,,,,`])).toThrow(/yes, no or unknown/);
  });

  it("keep a branch's own phone when a repeat check only confirms it", () => {
    const phones = Object.fromEntries(PLACES.map((p) => [p.id, p.phone]));
    expect(phones["alden-vet-tsentr-antonovycha-c1"]).toBe("+380681516107");
    expect(phones["alden-vet-solomianka-c2"]).toBe("+380635698521");
    expect(phones["alden-vet-pozniaky-hryshka-c4"]).toBe("+380962251049");
    expect(phones["vetpro-holosiiv-c5"]).toBe("+380955825745");
  });

  // The 1.52 sheet was written before that fix and sent callers to the hotline.
  it("keeps the committed call sheet in step with the data (run `node scripts/phone-checks.mjs --sheet`)", () => {
    const dir = mkdtempSync(join(tmpdir(), "poruch-sheet-"));
    writeCallSheet(PLACES, { markdown: join(dir, "sheet.md"), template: join(dir, "template.csv") });
    expect(readFileSync(join(dir, "sheet.md"), "utf8")).toBe(readFileSync("docs/CALL_SHEET_UK.md", "utf8"));
    expect(readFileSync(join(dir, "template.csv"), "utf8")).toBe(readFileSync("data/imports/phone-checks.template.csv", "utf8"));
  });
});
