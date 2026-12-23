// Shelters and boarding (1.70): real records, honest about what we do not know.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CareMore } from "@/components/care/CareMore";
import { CareNeeds } from "@/components/care/CareNeeds";
import { PlaceFacts } from "@/components/PlaceFacts";
import { placeBadges } from "@/components/PlaceBadges";
import { careCalls, careIntake, giveScriptText, volunteerConfirmed } from "@/lib/care/places";
import { cityById } from "@/lib/cities";
import { normalizeOsm, OSM_LEFT_OUT } from "@/lib/cities/osm";
import { trustStatus } from "@/lib/data/freshness";
import { PLACES } from "@/lib/data/places";
import { auditPlace } from "@/lib/data/quality";
import { submissionToPlace } from "@/lib/places/publish";
import { sanitizeSubmissionInput } from "@/lib/server/submissionValidation";
import type { PartnerSubmission, Place } from "@/lib/types";

const NOW = new Date("2026-12-23T12:00:00Z");
const care = PLACES.filter((p) => p.care);
const by = (slug: string) => PLACES.find((p) => p.slug === slug)!;
const sirius = by("prytulok-sirius-fedorivka"), sos = by("prytulok-sos-pyrohiv"), city = by("munitsypalnyi-prytulok-nove-zalissia");

describe("shelter and boarding records", () => {
  it("name their source and never claim a call, a volunteer or round-the-clock work", () => {
    expect(care).toHaveLength(4);
    for (const p of care) {
      expect(p.sourceUrl, p.id).toMatch(/^https:\/\//);
      expect(p.phoneConfirmedAt ?? null, p.id).toBeNull();
      expect(p.isOpen24_7 || p.emergencyAvailable || p.verified, p.id).toBe(false);
      expect(volunteerConfirmed(p, NOW), p.id).toBe(false);
      expect(p.care!.intakeNote.length, p.id).toBeGreaterThan(20);
      expect(auditPlace(p, NOW).filter((i) => i.severity === "critical"), p.id).toEqual([]);
    }
  });
  it("say «за джерелом» for what the site states and «потребує перевірки» for a number from a directory", () => {
    expect(trustStatus(sirius, NOW).label).toBe("Лише за джерелом");
    expect(trustStatus(city, NOW).label).toBe("Потребує перевірки");
    expect(city.care!.intake).toBe("unknown");
  });
  it("go stale after a month: whether a shelter is full changes fast", () => {
    expect(trustStatus(sirius, new Date("2027-01-25T12:00:00Z")).label).toBe("Потребує перевірки");
  });
  it("never publish the number that is only for sending aid", () => {
    expect(JSON.stringify(PLACES)).not.toContain("+380973869853");
  });
});

describe("«Хочу віддати» and «Хочу взяти»", () => {
  it("never sends an animal to a shelter that takes none", () => {
    expect(careCalls(PLACES, "give").map((c) => c.place.id)).not.toContain(sos.id);
    const html = renderToStaticMarkup(createElement(CareNeeds, { need: "give", onNeed: () => {}, places: PLACES }));
    expect(html).toContain("Нових тварин не приймає, за даними сайту: Притулок SOS (Пирогів)");
    expect(html).not.toContain("tel:+380973936468");
  });
  it("offers the adoption number to those who take an animal home", () => {
    expect(careCalls(PLACES, "take").find((c) => c.place.id === sirius.id)!.phone).toBe("+380969355915");
    expect(careCalls(PLACES, "take").map((c) => c.place.id)).toContain(sos.id);
  });
  it("gives a template to fill in, with nothing filled in for the reader", () => {
    expect(giveScriptText().split("\n").slice(1).every((line) => line.endsWith("____"))).toBe(true);
  });
  it("admits a short list and says where to look", () => {
    const html = renderToStaticMarkup(createElement(CareMore, { category: "shelter", checked: 2, cityName: "Київ", cityLocative: "у Києві" }));
    expect(html).toContain("лише 2 притулки");
    expect(html).toContain("/add-place?new=shelter");
    expect(html).toContain("happypaw.ua");
  });
});

describe("cards", () => {
  it("state intake with words and a mark, and unknown stays unknown", () => {
    expect(careIntake(sos)!.label).toBe("Нових тварин не приймає");
    const bare = { ...sirius, care: undefined, phone: undefined } as Place;
    expect(careIntake(bare)).toMatchObject({ state: "unknown", label: "Чи приймає зараз, невідомо" });
    expect(renderToStaticMarkup(createElement(PlaceFacts, { place: sirius }))).toContain("tel:+380969355915");
  });
  it("shows a volunteer's word only with a name and for 30 days", () => {
    const at = (day: string, who: string | null) => ({ ...sirius, care: { ...sirius.care!, volunteerConfirmedAt: day, volunteerConfirmedBy: who } });
    expect(placeBadges(at("2026-12-10", "Олена, волонтерка"), { now: NOW }).map((b) => b.key)).toContain("volunteer");
    expect(volunteerConfirmed(at("2026-12-10", null), NOW)).toBe(false);
    expect(volunteerConfirmed(at("2026-11-10", "Олена"), NOW)).toBe(false);
    expect(volunteerConfirmed(at("2027-01-10", "Олена"), NOW)).toBe(false);
  });
});

describe("the open map", () => {
  const point = (id: number, tags: Record<string, string>) => ({ type: "node" as const, id, lat: 50.4, lon: 30.5, tags: { amenity: "animal_shelter", ...tags } });
  it("leaves out the closed centre at VDNH and gives the reason", () => {
    expect(normalizeOsm([point(11165352993, { name: "Тимчасовий притулок" })], cityById("kyiv")!, "2026-12-03T00:00:00Z")).toEqual([]);
    expect(OSM_LEFT_OUT["node/11165352993"]).toMatch(/зачинено/);
  });
  it("never links to a domain the clinic lost", () => {
    const [p] = normalizeOsm([point(1, { name: "Клініка", website: "https://www.kmlvm.com.ua" })], cityById("kyiv")!, "2026-12-03T00:00:00Z");
    expect(p.website).toBeUndefined();
    expect(JSON.stringify(PLACES)).not.toMatch(/kmlvm\.com\.ua/);
  });
});

describe("a place suggested by a visitor", () => {
  const body = { name: "Притулок", category: "shelter", address: "с. Гора", phone: "+380671234567", district: "", consentModeration: true, suggestedByVisitor: true, representativeConfirmed: true };
  it("is accepted for review, but never as the owner's word", () => {
    const { ok, value } = sanitizeSubmissionInput(body);
    expect(ok).toBe(true);
    expect(value).toMatchObject({ suggestedByVisitor: true, representativeConfirmed: false, status: "pending_review", dataSource: "manual_unverified" });
  });
  it("still needs consent, and a clinic still needs a district", () => {
    expect(sanitizeSubmissionInput({ ...body, consentModeration: false }).ok).toBe(false);
    expect(sanitizeSubmissionInput({ ...body, category: "veterinary_clinic" }).ok).toBe(false);
  });
  it("is published unclaimed and unverified", () => {
    const submission = { ...sanitizeSubmissionInput({ ...body, district: "podilskyi", latitude: 50.46, longitude: 30.5 }).value!, id: "sub_abcdef", createdAt: "2026-12-23T10:00:00Z", updatedAt: "2026-12-23T10:00:00Z", status: "approved" } as PartnerSubmission;
    const result = submissionToPlace(submission, { actorId: "mod", now: NOW });
    expect(result.ok && result.place).toMatchObject({ claimed: false, verified: false, sourceLabel: "Пропозиція відвідувача", verificationStatus: "unverified" });
  });
});
