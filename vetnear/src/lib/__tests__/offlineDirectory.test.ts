import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { isDemoPlace } from "@/lib/data/provenance";
import { offlineClinicsByDistrict, offlineDataDate, offlinePhoneBook, personalOfflinePlaces, toOfflinePlace } from "@/lib/offline/directory";

const book = offlinePhoneBook(PLACES);

describe("offline phone book", () => {
  it("keeps only callable public places — no demo data, no empty phones", () => {
    expect(book.length).toBeGreaterThan(0);
    for (const entry of book) {
      expect(entry.phone.trim()).not.toBe("");
      const place = PLACES.find((p) => p.id === entry.id)!;
      expect(isDemoPlace(place)).toBe(false);
      expect(place.status).toBe("approved");
    }
    const noPhone = PLACES.find((p) => !p.phone?.trim());
    if (noPhone) expect(toOfflinePlace(noPhone)).toBeNull();
  });

  it("never marks a place urgent without a phone confirmation (fail closed)", () => {
    const fake = { ...PLACES.find((p) => p.category === "veterinary_clinic" && p.phone)!, emergencyAvailable: true, isOpen24_7: true, phoneConfirmedAt: null };
    expect(toOfflinePlace(fake)?.confirmedUrgent).toBe(false);
  });

  it("groups clinics by district, sorted, without shops", () => {
    const groups = offlineClinicsByDistrict(book);
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.map((g) => g.district)).toEqual([...groups.map((g) => g.district)].sort((a, b) => a.localeCompare(b, "uk")));
    expect(groups.flatMap((g) => g.clinics).every((c) => c.category === "veterinary_clinic" || c.category === "emergency_vet")).toBe(true);
  });

  it("puts saved places first, then recent ones, without duplicates or unknown ids", () => {
    const [a, b, c] = book;
    const { saved, recent } = personalOfflinePlaces(book, [b.id, "missing"], [b.id, c.id, a.id, "gone"]);
    expect(saved.map((p) => p.id)).toEqual([b.id]);
    expect(recent.map((p) => p.id)).toEqual([c.id, a.id]);
  });

  it("states the newest verification date as the list's date", () => {
    expect(offlineDataDate([{ ...book[0], lastVerifiedAt: "2026-06-29" }, { ...book[0], lastVerifiedAt: "2026-11-23T10:00:00Z" }, { ...book[0], lastVerifiedAt: null }])).toBe("2026-11-23");
    expect(offlineDataDate([])).toBeNull();
  });
});
