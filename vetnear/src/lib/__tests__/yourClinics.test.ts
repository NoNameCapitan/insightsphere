import { describe, expect, it } from "vitest";
import { PLACES } from "@/lib/data/places";
import { yourClinics } from "@/lib/favorites/yourClinics";

const clinics = PLACES.filter((p) => p.category === "veterinary_clinic" && p.phone?.trim() && p.status === "approved");
const shop = PLACES.find((p) => p.category === "pet_store")!;

describe("your clinic in urgent mode", () => {
  it("keeps the owner's saved order and only callable clinics", () => {
    const [a, b] = clinics;
    expect(yourClinics(PLACES, [b.id, shop.id, a.id, "missing"]).map((p) => p.id)).toEqual([b.id, a.id]);
  });

  it("never brings back a clinic the urgent screen excluded (fail closed)", () => {
    const [a, b] = clinics;
    const eligible = PLACES.filter((p) => p.id !== a.id);
    expect(yourClinics(eligible, [a.id, b.id]).map((p) => p.id)).toEqual([b.id]);
  });

  it("drops clinics without a phone or with demo data, and caps the row", () => {
    const [a, b, c, d] = clinics;
    const noPhone = { ...a, phone: " " };
    const demo = { ...b, dataSource: "demo" as const, verificationStatus: "demo" as const };
    expect(yourClinics([noPhone, demo, c, d], [a.id, b.id, c.id, d.id]).map((p) => p.id)).toEqual([c.id, d.id]);
    expect(yourClinics(PLACES, clinics.slice(0, 5).map((p) => p.id))).toHaveLength(3);
  });
});
