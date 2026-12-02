import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import { PLACES } from "@/lib/data/places";
import { getUrgentSearchFilters, isPublicEmergencyVisible, isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { getOpenNowStatus } from "@/lib/distance";
import { getRecommendedPlaces } from "@/lib/geo/ranking";
import { placeJsonLd } from "@/lib/seo";
import { computeBadges } from "@/lib/trust";
import { KYIV_CENTER, makeFilters, makePlace, NOON } from "./fixtures";

const verifiedIntake = makePlace({ emergencyAvailable: true, phoneConfirmedAt: "2026-06-18", phoneConfirmedBy: "moderator" });
const sourceClinic = PLACES.find((p) => p.name === "А-Вет (Оболонь)")!;
const pharmacy = PLACES.find((p) => p.name === "Ветаптека А-Вет (Оболонь)")!;

describe("normal hours, inpatient care and confirmed urgent intake are separate", () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(NOON); });
  afterEach(() => vi.useRealTimers());
  it("attributes the actual operator's 24/7 claims without promoting them to live or urgent availability", () => {
    for (const p of [sourceClinic, pharmacy]) {
      expect(p.isOpen24_7).toBe(true);
      expect(isPublicEmergencyVisible(p)).toBe(false);
      expect(isPhoneConfirmedEmergency(p)).toBe(false);
      expect(computeBadges(p)).not.toContain("emergency");
      expect(computeBadges(p)).not.toContain("open_now");
      expect(getOpenNowStatus(p)).toBeNull();
      expect(placeJsonLd(p).openingHours).toBeUndefined();
      const html = renderToStaticMarkup(createElement(PlaceCardStatic, { place: p }));
      expect(html).toContain("За даними закладу — 24/7");
      expect(html).toContain("Спочатку зателефонуйте");
      expect(html).not.toContain("Термінова ситуація");
    }
    expect(renderToStaticMarkup(createElement(AllDayHoursNote, { place: pharmacy }))).toContain("не невідкладний ветприйом");
  });

  it("normalizes the category shortcut and emergency filter to the same evidence gate", () => {
    const shop = makePlace({ ...verifiedIntake, id: "shop", category: "pet_store", isOpen24_7: true });
    const inpatient = makePlace({ ...verifiedIntake, id: "ward", emergencyAvailable: false, isOpen24_7: true });
    for (const filters of [makeFilters({ emergency: true }), makeFilters({ category: "emergency_vet" })]) {
      const options = getRecommendedPlaces([shop, sourceClinic, inpatient, pharmacy, verifiedIntake], null, { filters }).places;
      expect(options.map((p) => p.id)).toEqual([verifiedIntake.id]);
    }
    expect(isPhoneConfirmedEmergency(verifiedIntake)).toBe(true);
    expect(computeBadges(verifiedIntake)).toContain("emergency");
    expect(placeJsonLd(verifiedIntake).openingHours).toBeUndefined();
    expect(placeJsonLd({ ...shop, hours24ConfirmedAt: "2026-06-18", hours24ConfirmedBy: "moderator" }).openingHours).toBe("Mo-Su 00:00-23:59");
    expect(isPhoneConfirmedEmergency(shop)).toBe(false);
  });

  it("routes urgent intent to clinics until a public listing has phone-confirmed intake", () => {
    const publicFeed = [sourceClinic, pharmacy];
    const fallback = getUrgentSearchFilters(publicFeed);
    expect(fallback).toEqual({ category: "veterinary_clinic", emergency: false });
    expect(getRecommendedPlaces(publicFeed, null, {
      filters: makeFilters(fallback), urgentIntent: true,
    }).places.map((place) => place.id)).toEqual([sourceClinic.id]);

    const updated = [...publicFeed, verifiedIntake];
    const confirmed = getUrgentSearchFilters(updated);
    expect(confirmed.emergency).toBe(true);
    expect(getRecommendedPlaces(updated, null, {
      filters: makeFilters(confirmed), urgentIntent: true,
    }).places.map((place) => place.id)).toEqual([verifiedIntake.id]);
  });

  it("excludes demos from urgent fallback and orders callable clinics by actual proximity", () => {
    const ordinary = makePlace({ id: "nearest-phone", latitude: 50.451, workingHours: [], claimed: false });
    const promoted = makePlace({ id: "further-phone", latitude: 50.457, tier: "promoted", promotedUntil: "2099-01-01" });
    const noPhone = makePlace({ id: "no-phone", phone: undefined });
    const demo = makePlace({ id: "demo", verificationStatus: "demo" });
    const places = [noPhone, promoted, demo, ordinary];
    const filters = makeFilters(getUrgentSearchFilters(places));
    const urgent = getRecommendedPlaces(places, KYIV_CENTER, { filters, now: NOON, urgentIntent: true });
    expect(urgent.places.map((place) => place.id)).toEqual(["nearest-phone", "further-phone", "no-phone"]);
    const city = getRecommendedPlaces(places, null, { filters, now: NOON, urgentIntent: true });
    expect(city.places.at(-1)?.id).toBe("no-phone");
    expect(city.places.every((place) => place.distanceMeters == null)).toBe(true);
  });

  it("requires a real dated call, attribution, public coordinates/status, and working contact field", () => {
    for (const overrides of [
      { phoneConfirmedBy: " " }, { phoneConfirmedAt: undefined }, { phoneConfirmedAt: "bad" },
      { phoneConfirmedAt: "2026-02-31" }, { phoneConfirmedAt: "2099-01-01" },
      { status: "suspended" as const }, { phone: undefined },
    ]) expect(isPhoneConfirmedEmergency({ ...verifiedIntake, ...overrides })).toBe(false);
  });

  it("limits the staging exception to explicit demo clinical intake and never grants a verified badge", async () => {
    vi.stubEnv("NEXT_PUBLIC_SHOW_DEMO_EMERGENCY", "true");
    vi.resetModules();
    try {
      const staging = await import("@/lib/data/verification");
      const demo = makePlace({ emergencyAvailable: true, dataSource: "demo", verificationStatus: "demo" });
      expect(staging.isPublicEmergencyVisible(demo)).toBe(true);
      expect(staging.isPhoneConfirmedEmergency(demo)).toBe(false);
      expect(staging.isPublicEmergencyVisible({ ...demo, category: "vet_pharmacy" })).toBe(false);
      expect(staging.isPublicEmergencyVisible(sourceClinic)).toBe(false);
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});
