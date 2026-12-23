import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import {
  auditPlace, auditPlaces, formatCheckDate, formatCheckDateLong, freshnessOf, isValidUaPhone,
  OUTDATED_DAYS, REVERIFY_DAYS_STANDARD, REVERIFY_DAYS_URGENT, verificationAgeDays,
} from "@/lib/data/quality";
import { offlinePhoneBook } from "@/lib/offline/directory";
import { computeBadges } from "@/lib/trust";
import type { Place } from "@/lib/types";

const NOW = new Date("2026-12-01T12:00:00Z");
const base = PLACES.find((p) => p.verificationStatus === "verified" && p.category === "veterinary_clinic" && p.phone)!;
const at = (daysAgo: number) => new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString().slice(0, 10);
const codes = (place: Place) => auditPlace(place, NOW).map((i) => i.code);

describe("the live catalogue (release invariant)", () => {
  it("has no critical data issues — a claim the product must never make", () => {
    const critical = auditPlaces(PLACES).issues.filter((i) => i.severity === "critical");
    expect(critical.map((i) => `${i.placeId}: ${i.code}`)).toEqual([]);
  });

  it("never stores urgent care without an attributed phone confirmation", () => {
    for (const place of PLACES.filter((p) => p.emergencyAvailable || p.category === "emergency_vet")) {
      expect(place.phoneConfirmedAt && place.phoneConfirmedBy, place.id).toBeTruthy();
    }
  });
});

describe("open-source desk checks of candidates (2026-12-01/02)", () => {
  const candidates = PLACES.filter((p) => p.verificationStatus === "needs_review");
  const dotted = (iso: string) => iso.split("-").reverse().join(".");
  it("covers every candidate, keeps them under review and says so on the record", () => {
    // Shelters (1.70) carry their own check: carePlaces.test.ts.
    for (const place of candidates.filter((p) => !p.care)) {
      expect(["2026-12-01", "2026-12-02"], place.id).toContain(place.openSourceCheck?.checkedAt);
      expect(place.dataWarning, place.id).toContain(dotted(place.openSourceCheck!.checkedAt));
      expect(place.verified).toBe(false);
    }
  });
  it("promotes a candidate only to a dated source check, never to a phone check or intake", () => {
    const promoted = PLACES.filter((p) => p.verificationStatus === "source_checked" && p.openSourceCheck);
    expect(promoted.length).toBeGreaterThanOrEqual(20);
    for (const place of promoted) {
      expect(["confirmed", "corrected"], place.id).toContain(place.openSourceCheck!.outcome);
      expect(place.lastVerifiedAt, place.id).toBe(place.openSourceCheck!.checkedAt);
      expect(place.verifiedBy, place.id).toContain("без дзвінка");
      expect(place.phone, place.id).toBeTruthy();
      expect(place.openSourceCheck!.sourceUrl, place.id).toMatch(/^https:\/\//);
      expect(place.verified, place.id).toBe(false);
      expect(place.emergencyAvailable, place.id).toBe(false);
      expect(place.phoneConfirmedAt ?? null, place.id).toBeNull();
      expect(place.dataWarning, place.id).toMatch(/дзвінк|Зателефонуйте|зателефонуйте/);
    }
  });
  it("never keeps a phone or site that belonged to another business", () => {
    const pups = PLACES.find((p) => p.name.includes("PUPS&CUPS"))!;
    expect(pups.phone).toBeUndefined();
    expect(pups.website).toBeUndefined();
  });
  it("flags addresses missing from the chain's official list", () => {
    const missing = { ...candidates[0], openSourceCheck: { ...candidates[0].openSourceCheck!, outcome: "not_found" as const } };
    expect(auditPlace(missing, NOW).map((i) => i.code)).toContain("source_not_found");
  });
  it("withdraws the three addresses the network does not list, without renumbering the rest", () => {
    const ids = new Set(PLACES.map((p) => p.id));
    for (const id of ["alden-vet-nyvky-estonska-c3", "vetpro-pozniaky-drahomanova-c6", "alden-vet-troieshchyna-balzaka-c15"]) expect(ids.has(id), id).toBe(false);
    for (const id of ["alden-vet-pozniaky-hryshka-c4", "zooliuks-tsentr-dmytrivska-c7", "masterzoo-ocean-plaza-c16"]) expect(ids.has(id), id).toBe(true);
    expect(PLACES.filter((p) => p.openSourceCheck?.outcome === "not_found")).toEqual([]);
  });
});

describe("audit rules", () => {
  it("flags urgent claims without confirmation as critical, 24/7 from the source as a call to make", () => {
    expect(auditPlace({ ...base, emergencyAvailable: true, phoneConfirmedAt: null }, NOW).find((i) => i.code === "urgent_unconfirmed")?.severity).toBe("critical");
    expect(auditPlace({ ...base, isOpen24_7: true, hours24ConfirmedAt: null }, NOW).find((i) => i.code === "hours24_unconfirmed")?.severity).toBe("warning");
    expect(codes({ ...base, isOpen24_7: true, hours24ConfirmedAt: "2026-11-20", hours24ConfirmedBy: "«Ветнір», дзвінок" })).not.toContain("hours24_unconfirmed");
  });

  it("checks phones, coordinates, dates and sources", () => {
    expect(isValidUaPhone("+380 44 123-45-67")).toBe(true);
    expect(isValidUaPhone("0800351088")).toBe(true);
    expect(isValidUaPhone("+38044")).toBe(false);
    expect(codes({ ...base, phone: "12345" })).toContain("invalid_phone");
    expect(codes({ ...base, phone: undefined })).toContain("clinic_without_phone");
    expect(codes({ ...base, latitude: 30.52, longitude: 50.45 })).toContain("outside_kyiv");
    expect(codes({ ...base, lastVerifiedAt: "2027-01-01" })).toContain("future_verification");
    expect(codes({ ...base, lastVerifiedAt: null })).toContain("missing_verification_date");
    expect(codes({ ...base, sourceUrl: undefined, sourceLabel: undefined })).toContain("no_source");
  });

  it("asks to verify or remove a candidate that waits too long", () => {
    const candidate = { ...base, verificationStatus: "needs_review" as const, createdAt: `${at(30)}T09:00:00Z` };
    expect(codes(candidate)).toContain("under_review");
    expect(codes({ ...candidate, createdAt: `${at(120)}T09:00:00Z` })).toContain("review_overdue");
  });

  it("detects duplicate ids and slugs across the catalogue", () => {
    const audit = auditPlaces([base, { ...base, name: "Копія" }], NOW);
    expect(audit.issues.filter((i) => i.code === "duplicate_id" || i.code === "duplicate_slug")).toHaveLength(2);
  });
});

describe("freshness and the re-verification queue", () => {
  it("uses the documented cadence: 90 days standard, 30 for 24/7 or urgent, outdated after 180", () => {
    expect(freshnessOf({ ...base, lastVerifiedAt: at(REVERIFY_DAYS_STANDARD - 1) }, NOW)).toBe("fresh");
    expect(freshnessOf({ ...base, lastVerifiedAt: at(REVERIFY_DAYS_STANDARD) }, NOW)).toBe("due");
    expect(freshnessOf({ ...base, isOpen24_7: true, lastVerifiedAt: at(REVERIFY_DAYS_URGENT) }, NOW)).toBe("due");
    expect(freshnessOf({ ...base, lastVerifiedAt: at(OUTDATED_DAYS) }, NOW)).toBe("outdated");
    expect(freshnessOf({ ...base, lastVerifiedAt: null }, NOW)).toBe("unknown");
    expect(verificationAgeDays({ lastVerifiedAt: "2026-02-30" }, NOW)).toBeNull();
  });

  it("puts urgent-relevant records first, then clinics, then the oldest", () => {
    const shop = { ...PLACES.find((p) => p.category === "pet_store")!, id: "shop", slug: "shop", lastVerifiedAt: at(170) };
    const clinic = { ...base, id: "clinic", slug: "clinic", lastVerifiedAt: at(100) };
    const allDay = { ...base, id: "allday", slug: "allday", isOpen24_7: true, hours24ConfirmedAt: null, lastVerifiedAt: at(5) };
    const fresh = { ...base, id: "fresh", slug: "fresh", lastVerifiedAt: at(3) };
    const queue = auditPlaces([shop, clinic, allDay, fresh], NOW).queue.map((q) => q.placeId);
    expect(queue).toEqual(["allday", "clinic", "shop"]);
  });

  it("marks a card outdated by its verification date, not by an unrelated edit", () => {
    const edited = { ...base, updatedAt: `${at(1)}T09:00:00Z`, lastVerifiedAt: at(OUTDATED_DAYS + 5) };
    expect(computeBadges(edited, NOW)).toContain("data_outdated");
    expect(computeBadges({ ...edited, lastVerifiedAt: at(10) }, NOW)).not.toContain("data_outdated");
  });

  it("formats check dates the same way on server and client", () => {
    expect(formatCheckDate("2026-06-29")).toBe("29.06.2026");
    expect(formatCheckDate("2026-06-29T09:00:00Z")).toBe("29.06.2026");
    expect(formatCheckDateLong("2026-06-29")).toBe("29 червня 2026");
    expect(formatCheckDate(null)).toBeNull();
  });
});

describe("offline phone book honesty", () => {
  it("labels records still under review", () => {
    const book = offlinePhoneBook(PLACES);
    const review = book.filter((entry) => entry.underReview);
    expect(review.length).toBeGreaterThan(0);
    for (const entry of review) expect(PLACES.find((p) => p.id === entry.id)?.verificationStatus).toBe("needs_review");
  });
});
