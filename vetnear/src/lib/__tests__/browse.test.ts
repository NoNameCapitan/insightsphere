import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { KindButton } from "@/components/kinds/KindScene";
import { kindLook } from "@/components/kinds/kindLook";
import { Landing } from "@/components/Landing";
import { PlaceRow, rowTrust } from "@/components/PlaceRow";
import { featurePoints, spreadPoints, type MapPoint } from "@/components/ukraine/placeLayer";
import { PLACES } from "@/lib/data/places";
import { TRADES, wishNote } from "@/lib/partners/automations";
import { brandKey, browseOrder, districtCounts, groupBranches } from "@/lib/places/browse";
import type { Place, PlaceCategory } from "@/lib/types";

const base = PLACES.find((p) => p.phone && p.category === "veterinary_clinic")!;
const make = (id: string, patch: Partial<Place> = {}): Place => ({ ...base, id, slug: id, ...patch });

describe("the calm list without a location", () => {
  it("opens on places a person can call, and keeps the given order between equals", () => {
    const list = [make("mute", { phone: "" }), make("a"), make("b")];
    expect(browseOrder(list).map((p) => p.id)).toEqual(["a", "b", "mute"]);
  });
  it("puts a fresh check above one that is out of date", () => {
    const now = new Date("2026-12-23T10:00:00Z");
    const list = [make("old", { lastVerifiedAt: "2026-03-01", phoneConfirmedAt: undefined }), make("new", { lastVerifiedAt: "2026-12-20", phoneConfirmedAt: undefined })];
    expect(browseOrder(list, now).map((p) => p.id)).toEqual(["new", "old"]);
  });
  it("never lets a paid tier move a row", () => {
    const paid = make("paid", { tier: "promoted" } as Partial<Place>);
    expect(browseOrder([make("a"), paid]).map((p) => p.id)).toEqual(["a", "paid"]);
  });
  it("folds branches of one name and kind, and loses none of them", () => {
    const list = [make("1", { name: "Зоолюкс (Оболонь)" }), make("2", { name: "Інша" }), make("3", { name: "Ветклініка Зоолюкс" }), make("4", { name: "Зоолюкс", category: "vet_pharmacy" })];
    const groups = groupBranches(list);
    expect(groups.map((g) => g.lead.id)).toEqual(["1", "2", "4"]);
    expect(groups.flatMap((g) => [g.lead, ...g.others]).length).toBe(list.length);
    expect(groupBranches(list, "3")[0].lead.id).toBe("3");
  });
  it("does not take a trade word for a name", () => {
    expect(brandKey("Ветеринарна аптека")).toBeNull();
    expect(brandKey("Зоомагазин №2")).toBeNull();
    expect(groupBranches([make("1", { name: "Ветаптека" }), make("2", { name: "Ветаптека" })])).toHaveLength(2);
  });
  it("counts districts, the fullest first", () => {
    const list = [make("1", { district: "podilskyi" }), make("2", { district: "obolonskyi" }), make("3", { district: "obolonskyi" })];
    expect(districtCounts(list)[0]).toEqual({ id: "obolonskyi", count: 2 });
  });
});

describe("a row", () => {
  const html = renderToStaticMarkup(createElement(PlaceRow, { place: { ...base, distanceMeters: null } }));
  it("opens without scripts and keeps the phone outside the fold", () => {
    expect(html).toContain("<details");
    const after = html.slice(html.lastIndexOf("</details>"));
    expect(after).toContain(`href="tel:${base.phone}"`);
    expect(after).toContain("data-call-place");
  });
  it("says that an open-map record is not checked before anything is tapped", () => {
    expect(rowTrust(make("osm-node-1", { dataSource: "osm_external" }))).toEqual({ tone: "stale", text: "Відкрита мапа, не перевірено" });
  });
});

describe("each service has a look of its own", () => {
  const kinds: PlaceCategory[] = ["veterinary_clinic", "vet_pharmacy", "pet_store", "grooming", "pet_boarding", "shelter", "emergency_vet"];
  it("has a different object, title and advice for every kind", () => {
    for (const key of ["prop", "title", "line"] as const) expect(new Set(kinds.map((k) => kindLook(k)[key])).size).toBe(kinds.length);
  });
  it("ships a still and a turning strip for every object, hidden from screen readers", () => {
    for (const name of [...kinds.map((k) => kindLook(k).prop), "partners", "all"]) for (const file of [`${name}.webp`, `${name}-turn.webp`]) expect(existsSync(join(process.cwd(), "public/props", file)), file).toBe(true);
    expect(renderToStaticMarkup(createElement(KindButton, { category: "grooming", label: "Грумінг", pressed: true, onClick: () => {} }))).toMatch(/aria-pressed="true".*aria-hidden="true"/);
  });
});

describe("pins of a view nobody stands in", () => {
  it("cover the view instead of its centre", () => {
    const points = Array.from({ length: 400 }, (_, i) => ({ id: `p${i}`, x: (i % 20) - 9.5, z: Math.floor(i / 20) - 9.5, checked: false, place: base })) as unknown as MapPoint[];
    const reach = (list: MapPoint[]) => Math.max(...list.map((p) => Math.hypot(p.x, p.z)));
    const near = featurePoints(points, { x: 0, z: 0 }, 1, false), wide = spreadPoints(points, { x: 0, z: 0 }, 1, false);
    expect(wide.length).toBe(near.length);
    expect(reach(wide)).toBeGreaterThan(reach(near) * 1.5);
  });
});

describe("what partners are promised", () => {
  it("labels every planned function as not working and sends only known choices", () => {
    const source = readFileSync(join(process.cwd(), "src/components/PartnerProgram.tsx"), "utf8");
    expect(source).toContain("У планах, ще не працює");
    expect(wishNote([])).toBeUndefined();
    expect(wishNote(["hacked"])).toBeUndefined();
    expect(wishNote(["clinic-visits"])).toContain("Запис на прийом із картки");
    expect(wishNote(TRADES.flatMap((t) => t.plans.map((p) => p.id)))!.length).toBeLessThanOrEqual(1000);
  });
  it("shows no made-up figures in the partner cabinet", () => {
    expect(readFileSync(join(process.cwd(), "src/app/partner/dashboard/page.tsx"), "utf8")).not.toMatch(/1 280|≈ 23%/);
  });
});

describe("pages people reach from a search engine", () => {
  const html = (places: Place[]) => renderToStaticMarkup(createElement(Landing, { h1: "Ветклініка поруч", intro: "…", places, path: "/x", ctaHref: "/nearby?category=veterinary_clinic", ctaLabel: "Знайти поруч" }));
  it("show eight rows and keep the rest in the page, folded", () => {
    const out = html(Array.from({ length: 20 }, (_, i) => make(`c${i}`, { name: `Клініка Назва${String.fromCharCode(1072 + i)}бв` })));
    const [first] = out.split("Показати ще 12");
    expect(first.match(/<article/g)).toHaveLength(8);
    expect(out.match(/<article/g)).toHaveLength(20);
    expect(out.match(/<h1/g)).toHaveLength(1);
  });
});
