// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { guestContacts, UrgentGuestContacts } from "@/components/UrgentGuestContacts";
import { OfflineYourPlaces } from "@/components/OfflineYourPlaces";
import { PLACES } from "@/lib/data/places";
import { toOfflinePlace } from "@/lib/offline/directory";

const now = new Date("2026-12-02T08:00:00Z");
describe("перший екран без сценаріїв браузера", () => {
  it("renders a real native dial link, district, verification date and script without a pet", () => {
    const d = document.createElement("div");
    d.innerHTML = renderToStaticMarkup(createElement(UrgentGuestContacts,{query:{intent:"urgent"}}));
    const phones = Array.from(d.querySelectorAll('a[href^="tel:"]'));
    expect(phones.length).toBeGreaterThan(0);
    for (const link of phones) expect(PLACES.some(p => p.phone && "tel:"+p.phone===link.getAttribute("href"))).toBe(true);
    expect(d.textContent).toMatch(/\d{2}\.\d{2}\.\d{4}/);
    expect(d.querySelector("summary")?.textContent).toBe("Що сказати клініці");
    expect(d.querySelector("a[href='/offline']")).not.toBeNull();
  });
  it("never substitutes unrelated calls for explicit emergency-only, location or unknown constraints", () => {
    for (const query of [{emergency:"1"}, {radius:"500"}, {district:"unknown"}, {q:"private"}])
      expect(guestContacts({intent:"urgent",...query}, PLACES, now)).toEqual([]);
    const phones=guestContacts({intent:"urgent"}, PLACES, now).map(p=>p.phone);
    expect(new Set(phones).size).toBe(phones.length);
  });
  it("puts a phone-confirmed clinic before a fresher source-only lookup", () => {
    const base = PLACES.find(p => p.verificationStatus === "verified" && p.category === "veterinary_clinic" && p.phone)!;
    const lookup = { ...base, id: "lookup", name: "Аааа", phone: "+380441112233", verificationStatus: "source_checked" as const, lastVerifiedAt: "2026-12-01" };
    const picked = guestContacts({ intent: "urgent" }, [lookup, base], now);
    expect(picked[0].id).toBe(base.id);
    expect(picked.map(p => p.id)).toContain("lookup");
  });
  it("keeps the offline guest crib sheet useful without hydration, and excludes broken contacts", () => {
    const text=renderToStaticMarkup(createElement(OfflineYourPlaces,{book:[]}));
    expect(text).toContain("Що сказати клініці"); expect(text).not.toContain("Скопіювати шпаргалку");
    expect(toOfflinePlace({...PLACES[0],phone:"нетелефон"})).toBeNull();
    expect(toOfflinePlace({...PLACES[0],openSourceCheck:{...PLACES[0].openSourceCheck!,outcome:"not_found"}})).toBeNull();
  });
});
