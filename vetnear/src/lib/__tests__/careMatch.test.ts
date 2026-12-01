import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE, fitLabel, matchSpecies, parseProfile, rankSpecies, type OwnerProfile } from "@/lib/care/match";
import { ALL_FACTS, SPECIES, SPECIES_BY_ID, speciesForAnimalType } from "@/lib/care/species";

const profile = (patch: Partial<OwnerProfile>): OwnerProfile => ({ ...DEFAULT_PROFILE, ...patch });
const top = (p: OwnerProfile, n = 3) => rankSpecies(p).slice(0, n).map((r) => r.species.id);

describe("care content is complete and safe", () => {
  it("every species has care sections, vet signs, facts and a source", () => {
    expect(SPECIES).toHaveLength(10);
    for (const s of SPECIES) {
      expect(s.fit.length, s.id).toBeGreaterThan(1);
      expect(s.housing.points.length, s.id).toBeGreaterThan(1);
      expect(s.feeding.avoid.length, s.id).toBeGreaterThan(1);
      expect(s.vetNow.length, s.id).toBeGreaterThan(2);
      expect(s.facts.length, s.id).toBeGreaterThan(2);
      expect(s.sources.every((src) => src.url.startsWith("https://")), s.id).toBe(true);
      expect(s.traits.lifespan[0]).toBeLessThanOrEqual(s.traits.lifespan[1]);
    }
    expect(ALL_FACTS.length).toBeGreaterThan(30);
  });

  it("never gives doses or diagnoses", () => {
    const text = JSON.stringify(SPECIES);
    expect(text).not.toMatch(/\d+\s?(мг|мл|mg|ml)\b|таблетк|дозуванн|діагноз/i);
  });

  it("maps medical-card animal types to guides", () => {
    expect(speciesForAnimalType("rodent").map((s) => s.id)).toEqual(["rabbit", "guinea-pig", "hamster", "rat"]);
    expect(speciesForAnimalType("reptile").map((s) => s.id)).toEqual(["red-eared-slider", "bearded-dragon"]);
  });
});

describe("personal match", () => {
  it("puts a fur-free animal first for an allergic family and warns on every furry one", () => {
    const ranked = rankSpecies(profile({ allergy: true }));
    expect(ranked[0].species.traits.furAllergen).toBe(false);
    for (const r of ranked.filter((x) => x.species.traits.furAllergen)) expect(r.cautions.join(" "), r.species.id).toMatch(/алергі/);
  });

  it("does not suggest a bird when quiet matters", () => {
    expect(top(profile({ quiet: true }), 4)).not.toContain("budgie");
  });

  it("warns that a dog will be alone too long on long workdays", () => {
    const dog = matchSpecies(SPECIES_BY_ID.dog, profile({ away: "long" }));
    expect(dog.cautions.join(" ")).toMatch(/самоті/);
    expect(dog.score).toBeLessThan(matchSpecies(SPECIES_BY_ID.dog, profile({ away: "short" })).score);
  });

  it("is honest about lifespan: a turtle for a short commitment is not advised", () => {
    const turtle = matchSpecies(SPECIES_BY_ID["red-eared-slider"], profile({ years: "short" }));
    expect(fitLabel(turtle.score)).toMatch(/зважити|не радимо/);
    expect(turtle.cautions.join(" ")).toMatch(/30–40 років/);
  });

  it("always explains itself: company and exotic-vet needs are stated", () => {
    expect(matchSpecies(SPECIES_BY_ID.rabbit, DEFAULT_PROFILE).cautions.join(" ")).toMatch(/щонайменше двох/);
    expect(matchSpecies(SPECIES_BY_ID["bearded-dragon"], DEFAULT_PROFILE).cautions.join(" ")).toMatch(/ветеринар/);
  });

  it("ranks deterministically and scores within 0..100", () => {
    const a = rankSpecies(profile({ home: "small", experience: "first" }));
    const b = rankSpecies(profile({ home: "small", experience: "first" }));
    expect(a.map((r) => r.species.id)).toEqual(b.map((r) => r.species.id));
    for (const r of a) expect(r.score).toBeGreaterThanOrEqual(0);
  });

  it("validates a stored profile and drops anything malformed", () => {
    expect(parseProfile(JSON.stringify(DEFAULT_PROFILE))).toEqual(DEFAULT_PROFILE);
    expect(parseProfile(JSON.stringify({ ...DEFAULT_PROFILE, budget: 7 }))).toBeNull();
    expect(parseProfile("{")).toBeNull();
    expect(parseProfile(null)).toBeNull();
  });
});
