// The place map (1.61): street tiles laid on the plate, records gathered into
// markers, and the honest wording around them. The map itself is WebGL; what
// decides where things go is pure and tested here.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CITIES, cityById, KYIV_ID } from "@/lib/cities";
import { UA_ASPECT } from "@/lib/geo/ukraine";
import type { Place } from "@/lib/types";
import {
  chipOf,
  citiesInView,
  cityList,
  clusterPoints,
  formatDistance,
  isCheckedRecord,
  MAP_CATEGORIES,
  markerLabel,
  nearestPlaces,
  plural,
  searchKey,
  toPoints,
  worldOf,
  zoomStep,
  type MapPoint,
} from "@/components/ukraine/placeLayer";
import {
  ancestor,
  geoOfWorld,
  latToTileY,
  lngToTileX,
  MAX_TILES,
  subRect,
  tileBox,
  tileUrl,
  tileWorldBox,
  tileXToLng,
  tileYToLat,
  tileZoomFor,
  tilesCovering,
  tilesForView,
} from "@/components/ukraine/tiles";

const read = (file: string) => readFileSync(join(process.cwd(), file), "utf8");
const DEPTH = 1 / UA_ASPECT;
const KYIV = cityById(KYIV_ID)!.center;

describe("street tiles on the plate", () => {
  it("find the tile under a point, the way the tile server numbers them", () => {
    // Kyiv's centre is in tile 10/598/345 of the standard web-Mercator grid.
    expect(Math.floor(lngToTileX(KYIV.longitude, 10))).toBe(598);
    expect(Math.floor(latToTileY(KYIV.latitude, 10))).toBe(345);
    expect(tileUrl({ z: 10, x: 598, y: 345 })).toBe("https://tile.openstreetmap.org/10/598/345.png");
  });

  it("turn tile numbers back into degrees", () => {
    for (const z of [7, 12, 17]) {
      expect(tileXToLng(lngToTileX(30.52, z), z)).toBeCloseTo(30.52, 9);
      expect(tileYToLat(latToTileY(50.45, z), z)).toBeCloseTo(50.45, 9);
    }
    const box = tileBox({ z: 10, x: 598, y: 345 });
    expect(box.west).toBeLessThan(KYIV.longitude);
    expect(box.east).toBeGreaterThan(KYIV.longitude);
    expect(box.south).toBeLessThan(KYIV.latitude);
    expect(box.north).toBeGreaterThan(KYIV.latitude);
  });

  it("lay a tile on the plate where the plate puts its corners", () => {
    const t = { z: 13, x: 4790, y: 2762 };
    const box = tileBox(t), quad = tileWorldBox(t);
    const nw = worldOf(box.north, box.west, DEPTH), se = worldOf(box.south, box.east, DEPTH);
    expect(quad.x0).toBeCloseTo(nw.x, 12);
    expect(quad.z0).toBeCloseTo(nw.z, 12);
    expect(quad.x1).toBeCloseTo(se.x, 12);
    expect(quad.z1).toBeCloseTo(se.z, 12);
    const back = geoOfWorld(nw.x, nw.z);
    expect(back.latitude).toBeCloseTo(box.north, 9);
    expect(back.longitude).toBeCloseTo(box.west, 9);
  });

  it("choose the tile zoom from the ground under one pixel", () => {
    expect(tileZoomFor(1, KYIV.latitude)).toBe(17);
    expect(tileZoomFor(1e6, KYIV.latitude)).toBe(7);
    expect(tileZoomFor(0.001, KYIV.latitude)).toBe(19);
  });

  it("never ask for more than a screenful of tiles, nearest the middle first", () => {
    const city = { west: 30.3, east: 30.8, north: 50.6, south: 50.3 };
    const near = tilesForView(city, 2, KYIV);
    expect(near.length).toBeLessThanOrEqual(MAX_TILES);
    expect(near[0].z).toBeLessThan(tileZoomFor(2, KYIV.latitude));
    const centre = { x: Math.floor(lngToTileX(KYIV.longitude, near[0].z)), y: Math.floor(latToTileY(KYIV.latitude, near[0].z)) };
    expect(near[0]).toMatchObject(centre);
    // A street-sized box gets the matching zoom and only a few tiles.
    const street = { west: 30.515, east: 30.53, north: 50.455, south: 50.445 };
    const close = tilesForView(street, 2, KYIV);
    expect(close.every((t) => t.z === tileZoomFor(2, KYIV.latitude))).toBe(true);
    expect(close.length).toBe(tilesCovering(street, close[0].z).length);
  });

  it("find a coarser tile to stand in while one loads", () => {
    const t = { z: 15, x: 19160, y: 11050 };
    expect(ancestor(t, 13)).toEqual({ z: 13, x: 4790, y: 2762 });
    expect(subRect(t, ancestor(t, 13))).toEqual([0, 0.5, 0.25]);
    expect(subRect(t, t)).toEqual([0, 0, 1]);
  });

  it("are allowed by the page's content policy, and only from the tile server", () => {
    const csp = read("next.config.mjs").match(/"img-src[^"]*"/)?.[0] ?? "";
    expect(csp).toContain("https://tile.openstreetmap.org");
    expect(csp).not.toMatch(/img-src[^"]*\shttps:(\s|")/);
  });
});

const place = (id: string, latitude: number, longitude: number, extra: Partial<Place> = {}): Place =>
  ({ id, name: `Заклад ${id}`, category: "veterinary_clinic", latitude, longitude, dataSource: "osm_external", verificationStatus: "needs_review", ...extra }) as Place;
const point = (id: string, x: number, z: number, checked = false): MapPoint => ({ id, x, z, checked, place: place(id, 50, 30) });

describe("records on the map", () => {
  it("fill a marker only for a record we checked, never for open data", () => {
    expect(isCheckedRecord(place("a", 50, 30, { dataSource: "manual_verified", verificationStatus: "verified" }))).toBe(true);
    expect(isCheckedRecord(place("b", 50, 30, { dataSource: "manual_verified", verificationStatus: "source_checked" }))).toBe(true);
    expect(isCheckedRecord(place("c", 50, 30, { dataSource: "manual_unverified", verificationStatus: "needs_review" }))).toBe(false);
    // Even a mislabelled open-map record stays hollow.
    expect(isCheckedRecord(place("d", 50, 30, { verificationStatus: "verified" }))).toBe(false);
    expect(isCheckedRecord(place("e", 50, 30, { dataSource: "overture_external", verificationStatus: "verified" }))).toBe(false);
  });

  it("are placed once each, wherever several cities' files list them", () => {
    const points = toPoints([place("a", 50.45, 30.52), place("a", 50.45, 30.52), place("b", 50.5, 30.6), place("bad", Number.NaN, 30)], DEPTH);
    expect(points.map((p) => p.id)).toEqual(["a", "b"]);
    expect(points[0]).toMatchObject(worldOf(50.45, 30.52, DEPTH));
  });

  it("gather into one marker when close, with the checked record as its seed", () => {
    const points = [point("open-1", 0, 0), point("open-2", 0.004, 0), point("checked", 0.008, 0, true), point("far", 0.5, 0.2)];
    const clusters = clusterPoints(points, 0.01);
    expect(clusters).toHaveLength(2);
    const group = clusters.find((c) => c.points.length === 3)!;
    expect(group.id).toBe("c-checked");
    expect(group).toMatchObject({ x: 0.008, z: 0 });
    expect(clusters.find((c) => c.points.length === 1)!.id).toBe("far");
  });

  it("keep every record in exactly one marker, and markers apart", () => {
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const points = Array.from({ length: 400 }, (_, i) => point(`p${i}`, rand() * 0.2, rand() * 0.2, i % 9 === 0));
    for (const radius of [0, 0.002, 0.01, 0.05]) {
      const clusters = clusterPoints(points, radius);
      const ids = clusters.flatMap((c) => c.points.map((p) => p.id));
      expect(new Set(ids).size).toBe(points.length);
      expect(ids).toHaveLength(points.length);
      if (!radius) continue;
      for (const c of clusters) for (const p of c.points) expect(Math.hypot(p.x - c.x, p.z - c.z)).toBeLessThanOrEqual(radius + 1e-12);
      // Seeds are more than the radius apart, so no marker sits on another.
      for (let i = 0; i < clusters.length; i++) for (let j = i + 1; j < clusters.length; j++) {
        expect(Math.hypot(clusters[i].x - clusters[j].x, clusters[i].z - clusters[j].z)).toBeGreaterThan(radius);
      }
    }
  });

  it("step the clusters once per doubling of the zoom", () => {
    expect([1, 1.9, 2, 3.9, 4, 1400].map(zoomStep)).toEqual([0, 0, 1, 1, 2, 10]);
  });

  it("load the cities whose circle reaches into the view, nearest first", () => {
    const around = citiesInView(KYIV, 5);
    expect(around[0].id).toBe(KYIV_ID);
    expect(around.every((c) => c.stage !== "next")).toBe(true);
    expect(citiesInView({ latitude: 46.2, longitude: 25 }, 20)).toEqual([]);
    expect(citiesInView(KYIV, 2000)).toHaveLength(CITIES.length);
  });

  it("tell a screen reader what a marker holds, and whether anyone checked it", () => {
    const short = (c: Place["category"]) => MAP_CATEGORIES.find((m) => m.id === chipOf(c))?.short ?? "Заклад";
    const one = clusterPoints([point("x", 0, 0)], 0.01)[0];
    expect(markerLabel(one, short)).toBe("Заклад x, ветклініка, запис із відкритих даних, не перевірений");
    const three = clusterPoints([point("a", 0, 0, true), point("b", 0.001, 0), point("c", 0, 0.001)], 0.01)[0];
    expect(markerLabel(three, short)).toBe("3 заклади поруч, з них перевірених 1. Наблизити");
    expect(chipOf("emergency_vet")).toBe("veterinary_clinic");
    expect([1, 2, 5, 11, 21, 22].map((n) => plural(n, "заклад", "заклади", "закладів"))).toEqual(["заклад", "заклади", "закладів", "закладів", "заклад", "заклади"]);
  });
});

describe("the list on the map (1.62)", () => {
  const center = { latitude: 50.45, longitude: 30.52 };
  const near = place("near", 50.451, 30.521, { name: "Ветклініка «Лапа»", address: "вул. Січових Стрільців, 1" });
  const mid = place("mid", 50.46, 30.53, { name: "Зоомагазин Барбос", address: "просп. Перемоги, 10", category: "pet_store" });
  const far = place("far", 50.6, 30.9, { name: "Ветаптека на Обʼїзній", address: "вул. Обʼїзна, 3", category: "vet_pharmacy" });

  it("puts the nearest record first and says how far it is", () => {
    const { items, matched } = nearestPlaces([far, mid, near], center);
    expect(items.map((i) => i.place.id)).toEqual(["near", "mid", "far"]);
    expect(matched).toBe(3);
    expect(items[0].km).toBeLessThan(0.2);
    expect(items.every((i) => i.checked === false)).toBe(true);
  });

  it("narrows by every typed word in the name or the street, apostrophes alike", () => {
    expect(nearestPlaces([far, mid, near], center, "перемоги").items.map((i) => i.place.id)).toEqual(["mid"]);
    expect(nearestPlaces([far, mid, near], center, "  ЛАПА  січових ").items.map((i) => i.place.id)).toEqual(["near"]);
    expect(nearestPlaces([far, mid, near], center, "об'їзн").items.map((i) => i.place.id)).toEqual(["far"]);
    expect(nearestPlaces([far, mid, near], center, "кіт").matched).toBe(0);
    expect(searchKey("Обʼїзна  ВУЛ")).toBe("об'їзна вул");
  });

  it("keeps the list short but counts everything that matched", () => {
    const many = Array.from({ length: 90 }, (_, i) => place(`p${i}`, 50.45 + i / 1000, 30.52));
    const { items, matched } = nearestPlaces(many, center, "", 60);
    expect(items).toHaveLength(60);
    expect(matched).toBe(90);
  });

  it("skips a record without coordinates instead of sorting it anywhere", () => {
    expect(nearestPlaces([place("x", Number.NaN, 30), near], center).items.map((i) => i.place.id)).toEqual(["near"]);
  });

  it("writes distances the Ukrainian way", () => {
    expect(formatDistance(0.004)).toBe("10 м");
    expect(formatDistance(0.347)).toBe("350 м");
    expect(formatDistance(1.24)).toBe("1,2 км");
    expect(formatDistance(9.96)).toBe("10 км");
    expect(formatDistance(14.4)).toBe("14 км");
  });

  it("lists cities: Kyiv first, then by size; nearest first once the reader shares a place", () => {
    const plain = cityList("", null);
    expect(plain).toHaveLength(CITIES.length);
    expect(plain[0].city.id).toBe(KYIV_ID);
    expect(plain[1].city.id).toBe("kharkiv");
    expect(plain.every((c) => c.km === null)).toBe(true);
    const fromLviv = cityList("", cityById("lviv")!.center);
    expect(fromLviv[0].city.id).toBe("lviv");
    expect(fromLviv[0].km).toBeLessThan(1);
  });

  it("finds a city by its name, its oblast or its Latin id", () => {
    expect(cityList("льв", null).map((c) => c.city.id)).toEqual(["lviv"]);
    expect(cityList("lviv", null).map((c) => c.city.id)).toEqual(["lviv"]);
    expect(cityList("київська", null).every((c) => c.city.oblast === "Київська область")).toBe(true);
  });
});

describe("the place map page", () => {
  it("is a static page with its own address", () => {
    const page = read("src/app/map/page.tsx");
    expect(page).toContain("<PlaceAtlas />");
    expect(page).toContain('canonical: "/map"');
    expect(page).toContain('className="sr-only">Мапа закладів</h1>');
    expect(page).not.toMatch(/searchParams|cookies\(|headers\(/);
    expect(read("src/app/sitemap.ts")).toContain('"/map"');
  });

  it("is in reach from the header, the tab bar, the menu, the home map and the city choice", () => {
    for (const file of ["src/components/HeaderNav.tsx", "src/components/TabBar.tsx", "src/components/SiteDrawer.tsx", "src/components/ukraine/UkraineCityMap.tsx"]) {
      expect(read(file), file).toMatch(/["`]\/map["?`]/);
    }
  });

  it("credits OpenStreetMap whenever its tiles are on screen", () => {
    const atlas = read("src/components/ukraine/PlaceAtlas.tsx");
    expect(atlas).toContain("href={TILE_ATTRIBUTION_URL}");
    expect(atlas).toContain("© OpenStreetMap");
    const css = read("src/components/ukraine/PlaceAtlas.module.css");
    expect(css).toContain('.atlas[data-tiles="on"] .creditNear { display: inline;');
  });

  it("never lets open data pass for checked (charter)", () => {
    const atlas = read("src/components/ukraine/PlaceAtlas.tsx");
    expect(atlas).toContain("з відкритих даних — телефонуйте перед виїздом");
    expect(atlas).toContain("isCheckedRecord");
    expect(atlas).not.toMatch(/цілодобов|24\/7|відчинено зараз|приймає вночі/i);
  });
});
