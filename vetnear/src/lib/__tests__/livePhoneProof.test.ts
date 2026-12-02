import { describe, expect, it } from "vitest";
import { freshPhoneEvidence, phoneEvidenceAgeDays } from "@/lib/data/phoneEvidence";
import { publicClinicalClaims } from "@/lib/data/publicClaims";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { confirmedAllDayHours } from "@/lib/distance";
import { getRecommendedPlaces } from "@/lib/geo/ranking";
import { makeFilters, makePlace } from "./fixtures";

const now = new Date("2026-12-01T22:10:00Z"); // 00:10, 2 December, Kyiv
const call = makePlace({ category: "emergency_vet", emergencyAvailable: true, isOpen24_7: true,
  phoneConfirmedAt: "2026-11-03", phoneConfirmedBy: "reviewer",
  hours24ConfirmedAt: "2026-11-02", hours24ConfirmedBy: "reviewer" });
describe("30-day Kyiv phone-evidence contract", () => {
  it("keeps day 29, expires on day 30; accepts today's Kyiv date before UTC midnight", () => {
    expect(phoneEvidenceAgeDays("2026-11-03","a",now)).toBe(29);
    expect(freshPhoneEvidence("2026-11-03","a",now)).toBe(true);
    expect(freshPhoneEvidence("2026-11-02","a",now)).toBe(false);
    expect(freshPhoneEvidence("2026-12-02","a",now)).toBe(true);
    expect(freshPhoneEvidence("2026-12-01T22:11:00Z","a",now)).toBe(false);
    for (const date of ["2026-12-03","2026-11-31","2026-12-02T00:01:00","2026-12-02T24:00:00Z"])
      expect(phoneEvidenceAgeDays(date,"a",now)).toBeNull();
  });
  it("normalizes public results/API claims independently without mutating the editor's evidence", () => {
    expect(isPhoneConfirmedEmergency(call, now)).toBe(true);
    expect(confirmedAllDayHours(call, now)).toBe(false);
    expect(publicClinicalClaims(call, now)).toMatchObject({ category:"emergency_vet", emergencyAvailable:true, isOpen24_7:false, reportedHours24:true });
    expect(publicClinicalClaims({...call,tier:"promoted",phoneConfirmedAt:"2026-11-02"}, now))
      .toMatchObject({category:"veterinary_clinic",emergencyAvailable:false});
    expect(call.isOpen24_7).toBe(true);
    expect(isPhoneConfirmedEmergency({...call,phone:"invalid"},now)).toBe(false);
    expect(isPhoneConfirmedEmergency({...call,verificationStatus:"needs_review"},now)).toBe(false);
  });
  it("never grants a verified filter from a paid tier, old boolean, or missing date", () => {
    const paid = makePlace({tier:"verified",verified:true,lastVerifiedAt:null});
    const fresh = makePlace({verified:false,sourceLabel:"Офіційний сайт",verificationStatus:"source_checked",lastVerifiedAt:"2026-11-25"});
    const result = getRecommendedPlaces([paid,fresh], null, {filters:makeFilters({verified:true}),now});
    expect(result.places.map(p=>p.id)).toEqual([fresh.id]);
  });
});
