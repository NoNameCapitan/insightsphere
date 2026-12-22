import { describe, expect, it } from "vitest";
import { buildVCard, escapeVCard, placeAddressLine, placeShareText, publicPlacePath, vcardFileName } from "@/lib/places/contactCard";
import { makePlace } from "./fixtures";

const NOW = new Date("2026-12-22T12:00:00+02:00");
const clinic = makePlace({
  id: "test-avet", slug: "a-vet-obolon", name: "А-Вет (Оболонь)", phone: "+380505371000",
  address: "просп. Володимира Івасюка, 8", city: "kyiv", sourceLabel: "Сайт клініки", lastVerifiedAt: "2026-12-18",
});

describe("«Надіслати» carries the place, never the reader", () => {
  it("is the name, a dialable number and the address with the city", () => {
    expect(placeShareText(clinic)).toBe("А-Вет (Оболонь)\n+380 50 537 10 00\nпросп. Володимира Івасюка, 8, Київ");
  });

  it("does not repeat a city the address already names, and survives a place without a phone", () => {
    expect(placeAddressLine({ address: "Київ, вул. Тестова, 1", city: "kyiv" })).toBe("Київ, вул. Тестова, 1");
    expect(placeShareText({ ...clinic, phone: "", address: "" })).toBe("А-Вет (Оболонь)\nКиїв");
  });

  it("links only to the canonical public page", () => {
    expect(publicPlacePath("a-vet obolon?x=1")).toBe("/place/a-vet%20obolon%3Fx%3D1");
  });
});

describe("«Зберегти номер» is a contact both phones open", () => {
  const card = buildVCard(clinic, { url: "https://vetnir.example/place/a-vet-obolon", now: NOW });

  it("is a vCard 3.0 with the number in international form", () => {
    expect(card.startsWith("BEGIN:VCARD\r\nVERSION:3.0\r\n")).toBe(true);
    expect(card).toContain("\r\nTEL;TYPE=WORK,VOICE:+380505371000\r\n");
    expect(card).toContain("\r\nFN:А-Вет (Оболонь)\r\n");
    expect(card.endsWith("END:VCARD\r\n")).toBe(true);
  });

  it("escapes the address and keeps the source honest in the note", () => {
    expect(card).toContain("ADR;TYPE=WORK:;;просп. Володимира Івасюка\\, 8;Київ;;;Україна");
    expect(card).toContain("NOTE:Ветнір: лише за джерелом\\, перевірка 18.12.2026. Перед виїздом зателефонуйте");
    expect(card).not.toMatch(/підтверджено дзвінком/i);
  });

  it("says when nothing was checked", () => {
    const open = buildVCard({ ...clinic, lastVerifiedAt: null, sourceLabel: undefined, sourceUrl: undefined }, { now: NOW });
    expect(open).toContain("NOTE:Ветнір: потребує перевірки.");
    expect(open).not.toContain("URL:");
  });

  it("escapes what vCard treats as structure", () => {
    expect(escapeVCard("a;b,c\\d\ne")).toBe("a\\;b\\,c\\\\d\\ne");
  });

  it("names the file in latin", () => {
    expect(vcardFileName(clinic)).toBe("a-vet-obolon.vcf");
    expect(vcardFileName({ id: "Ліки 24", slug: "" })).toBe("24.vcf");
    expect(vcardFileName({ id: "", slug: "" })).toBe("vetnir.vcf");
  });
});
