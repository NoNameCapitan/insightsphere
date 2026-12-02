import { describe, expect, it } from "vitest";
import {
  emptyPoster, formatPosterDate, posterFromCard, posterFromPet, posterHeadline, posterIsReady,
  posterPostText, posterSummary, posterWhereWhen, tearTab, tearTabLabel, type PosterData,
} from "@/lib/lostfound/poster";
import type { PetProfile } from "@/lib/types";

const pet: PetProfile = {
  id: "pet-1", name: "Бублик", animalType: "dog", breed: "лабрадор", microchipNumber: "804098100123456",
  preferredDistrict: "podilskyi", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
};

const filled = (patch: Partial<PosterData> = {}): PosterData => ({
  ...posterFromPet(pet), district: "podilskyi", date: "2026-11-30", looks: "рудий, синій нашийник", place: "Контрактова площа", contact: "+380 67 123 45 67", ...patch,
});

describe("lost / found poster", () => {
  it("prefills from a medical card but never carries the chip number", () => {
    const data = posterFromPet(pet);
    expect(data).toMatchObject({ petName: "Бублик", animalType: "dog", breed: "лабрадор", district: "", date: "", chipped: true });
    expect(JSON.stringify(data)).not.toContain("804098100123456");
    expect(posterPostText(filled())).not.toContain("804098100123456");
    expect(posterPostText(filled())).toContain("Тварина чипована.");
  });

  it("prefills a found card: the description becomes the looks, not a name", () => {
    const data = posterFromCard({ id: "lf-1", mode: "found", petName: "Сіра кішка", animalType: "cat", district: "obolonskyi", contact: "+380671234567", createdAt: "2026-11-29T10:00:00Z" });
    expect(data).toMatchObject({ mode: "found", petName: "", looks: "Сіра кішка", date: "" });
    expect(posterHeadline("found")).toBe("Знайдено тварину");
    expect(tearTabLabel(data)).toBe("Знайдено · +380671234567");
    expect(tearTab(data)).toEqual({ name: "Знайдено", phone: "+380671234567" });
  });

  it("builds readable summary, place and date in Ukrainian", () => {
    const data = filled();
    expect(posterSummary(data)).toBe("Собака · лабрадор · рудий, синій нашийник");
    expect(formatPosterDate("2026-12-03")).toBe("3 грудня");
    expect(posterWhereWhen(data)).toMatch(/^Поділ.*, Контрактова площа — 30 листопада$/);
    expect(formatPosterDate("broken")).toBe("");
  });

  it("asks only for what the poster cannot work without", () => {
    expect(posterIsReady(emptyPoster())).toEqual({ ready: false, missing: ["імʼя тварини", "прикмети", "район або орієнтир", "телефон"] });
    expect(posterIsReady(filled()).ready).toBe(true);
    expect(posterIsReady(filled({ contact: "123" })).missing).toEqual(["телефон"]);
    expect(posterIsReady({ ...filled(), mode: "found", petName: "" }).ready).toBe(true);
  });

  it("writes a post that a district group can use as is", () => {
    const text = posterPostText(filled({ note: "Боїться людей" }));
    expect(text.split("\n")[0]).toBe("ЗАГУБИЛАСЬ ТВАРИНА: Бублик");
    expect(text).toContain("Де і коли бачили востаннє:");
    expect(text).toContain("Боїться людей");
    expect(text).toContain("Телефон: +380 67 123 45 67");
    const found = posterPostText(filled({ mode: "found" }));
    expect(found).toContain("назвати прикмету, якої немає в оголошенні");
    expect(found).not.toContain("чипована");
  });
});
