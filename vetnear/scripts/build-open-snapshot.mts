// npm run data:snapshot -- --osm <folder> --overture <file.jsonl> [--check]
//
// The open-data snapshot (1.61): for every city of the registry, the pet places
// that open data knows within the city's radius, saved with the site as one
// small file per city. The reader's browser loads that file from our own site:
// nobody else learns which city they look at, and nothing depends on a public
// server answering that night.
//
// Two sources, both unchecked by us (charter: "unverified", never 24/7, open
// now or urgent; each record says where it came from):
//   --osm       regional OpenStreetMap exports, `<region>.geojsonseq` (osmium export
//               -a type,id,version of the pet tags) and `<region>.timestamp`;
//   --overture  scripts/overture-extract.py output for one Overture Maps release.
// The same place found in both is kept once (the record with more detail), and
// in Kyiv a twin of a checked record is left out. docs/GEO_SOURCES_UK.md has the
// whole procedure.
//
// --check rebuilds in memory and fails if the committed files differ.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CITIES, distanceKm, KYIV_ID } from "@/lib/cities";
import { isPetPharmacyName, normalizeOsm, normalizePhone, OSM_ATTRIBUTION, osmCategory, OSM_KEPT_TAGS, type OsmElement } from "@/lib/cities/osm";
import { normalizeOverture, OVERTURE_ATTRIBUTION, OVERTURE_MIN_CONFIDENCE, overtureAddress, overtureCategory, type OvertureRecord } from "@/lib/cities/overture";
import { PLACES } from "@/lib/data/places";
import { CATEGORY_LABELS } from "@/lib/labels";
import type { Place, PlaceCategory } from "@/lib/types";

const argv = process.argv.slice(2);
const flag = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
const check = argv.includes("--check");
const osmDir = flag("--osm"), overtureFile = flag("--overture");
const ROOT = path.resolve(import.meta.dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public/data/open");
const MODULE = path.join(ROOT, "src/lib/cities/openSnapshot.ts");
const COVERAGE = path.join(ROOT, "docs/OPEN_DATA_COVERAGE_UK.md");

if (!osmDir || !overtureFile) {
  console.error("Usage: npm run data:snapshot -- --osm <folder of .geojsonseq + .timestamp> --overture <overture-extract.py output> [--check]");
  process.exit(2);
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

// ── OpenStreetMap ────────────────────────────────────────────────────────────
type Feature = { geometry?: { type: string; coordinates: unknown }; properties?: Record<string, unknown> };

/** A point for any geometry: the point itself, or the mean of a shape's outer ring. */
function pointOf(geometry: Feature["geometry"]): [number, number] | null {
  if (!geometry) return null;
  const c = geometry.coordinates as number[] | number[][] | number[][][] | number[][][][];
  const ring = geometry.type === "Point" ? [c as number[]]
    : geometry.type === "LineString" ? (c as number[][])
    : geometry.type === "Polygon" ? (c as number[][][])[0]
    : geometry.type === "MultiPolygon" ? (c as number[][][][])[0]?.[0]
    : null;
  if (!ring?.length) return null;
  // A closed ring repeats its first point: count it once.
  const closed = ring.length > 2 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1];
  const pts = closed ? ring.slice(0, -1) : ring;
  const lon = pts.reduce((s, p) => s + p[0], 0) / pts.length, lat = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : null;
}

const osmFiles = readdirSync(osmDir).filter((f) => f.endsWith(".geojsonseq")).sort();
if (!osmFiles.length) { console.error(`No .geojsonseq files in ${osmDir}`); process.exit(2); }
const osmByKey = new Map<string, { el: OsmElement; version: number; stamp: string }>();
const stamps: Record<string, string> = {};
for (const file of osmFiles) {
  const region = file.replace(/\.geojsonseq$/, "");
  const stampFile = path.join(osmDir, `${region}.timestamp`);
  const stamp = existsSync(stampFile) ? readFileSync(stampFile, "utf8").trim() : "";
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(stamp)) { console.error(`${region}: missing or odd timestamp (${stamp || "none"})`); process.exit(2); }
  stamps[region] = stamp;
  for (const chunk of readFileSync(path.join(osmDir, file), "utf8").split("\x1e")) {
    const text = chunk.trim();
    if (!text) continue;
    const feature = JSON.parse(text) as Feature;
    const props = feature.properties ?? {};
    const type = props["@type"], id = props["@id"], version = Number(props["@version"] ?? 0);
    if ((type !== "node" && type !== "way" && type !== "relation") || typeof id !== "number") continue;
    const tags: Record<string, string> = {};
    for (const key of OSM_KEPT_TAGS) if (typeof props[key] === "string" && (props[key] as string).trim()) tags[key] = (props[key] as string).trim();
    if (!osmCategory(tags)) continue;
    // A pharmacy is kept only when its name says it is for animals (not "ветеранів", not "Светлана").
    if (tags.amenity === "pharmacy" && !isPetPharmacyName(`${tags.name ?? ""} ${tags["name:uk"] ?? ""}`)) continue;
    const at = pointOf(feature.geometry);
    if (!at) continue;
    // The same object sits in two overlapping extracts (Kyiv and its oblast): keep its newest version.
    const key = `${type}/${id}`;
    const prev = osmByKey.get(key);
    if (prev && prev.version >= version) continue;
    osmByKey.set(key, { el: { type, id, lat: round(at[0]), lon: round(at[1]), tags }, version, stamp });
  }
}

// ── Overture Maps ────────────────────────────────────────────────────────────
type OvertureLine = {
  id: string; lat: number; lon: number; name?: string | null; taxonomy?: string; confidence?: number | null; status?: string | null;
  websites?: string[] | null; phones?: string[] | null; address?: { freeform?: string | null; country?: string | null } | null;
};
const [headerLine, ...overtureLines] = readFileSync(overtureFile, "utf8").split("\n").filter((l) => l.trim());
const release = (JSON.parse(headerLine) as { release?: string }).release ?? "";
if (!/^\d{4}-\d\d-\d\d\.\d+$/.test(release)) { console.error(`${overtureFile}: the first line must name the Overture release`); process.exit(2); }
const overtureAll: (OvertureRecord & { confidence: number })[] = [];
for (const line of overtureLines) {
  const r = JSON.parse(line) as OvertureLine;
  const name = (r.name ?? "").trim();
  const confidence = r.confidence ?? 0;
  if (!name || confidence < OVERTURE_MIN_CONFIDENCE) continue;
  if (r.status && r.status !== "open") continue;
  // A city near the border also reaches into the neighbour's listings (Uzhhorod and Slovakia).
  if (r.address?.country && r.address.country !== "UA") continue;
  const category = overtureCategory(r.taxonomy ?? "", name);
  if (!category || typeof r.id !== "string" || !Number.isFinite(r.lat) || !Number.isFinite(r.lon)) continue;
  const phone = (r.phones ?? []).map((p) => normalizePhone(p)).find(Boolean);
  const website = (r.websites ?? []).find((w) => /^https?:\/\/[^\s]+$/i.test(w));
  const address = overtureAddress(r.address?.freeform);
  overtureAll.push({
    id: r.id, lat: round(r.lat), lon: round(r.lon), name, category, confidence,
    ...(phone ? { phone } : {}), ...(website ? { website } : {}), ...(address ? { address } : {}),
  });
}

// ── Twins: the same place under two records ─────────────────────────────────
const FAMILY: Partial<Record<PlaceCategory, string>> = {
  emergency_vet: "vet", veterinary_clinic: "vet", vet_pharmacy: "vet", pet_store: "store", grooming: "grooming",
  shelter: "shelter", pet_boarding: "boarding",
};
const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ж: "zh", з: "z", и: "y", і: "i", ї: "i", й: "i", к: "k", л: "l",
  м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ь: "",
  ю: "iu", я: "ia", ы: "y", э: "e", ё: "e", ъ: "",
};
/** Words every second record carries: they say what a place is, not which one. */
const GENERIC = new Set([
  "vet", "vetklinika", "veterynarna", "veterynarnyi", "veterinarnaia", "veterinary", "klinika", "clinic", "likarnia", "hospital", "tsentr",
  "center", "kabinet", "aptek", "apteka", "vetapteka", "zoo", "zoomahazyn", "zoomagazin", "mahazyn", "magazin", "shop", "store", "pet",
  "pets", "hrumin", "hruminh", "grooming", "salon", "dlia", "tvaryn", "zhyvotnykh", "the", "and", "tov", "fop", "market", "zoomarket",
  // Street words, for comparing addresses.
  "vulytsia", "vul", "ulitsa", "ulytsia", "prospekt", "prosp", "provulok", "pereulok", "bulvar", "ploshcha", "street", "avenue",
  "ave", "road", "shose", "shosse", "naberezhna", "uzviz", "mista", "kyiv", "kiev", "ukraina", "ukraine",
]);
const tokens = (name: string) => name.toLowerCase().replace(/[а-яіїєґёыэъ]/g, (ch) => LATIN[ch] ?? ch)
  .split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !GENERIC.has(w));
const near = (a: Place, b: Place) => distanceKm(a, b) * 1000;
/** A street both addresses name ("Павла Полуботка вулиця, 6" and "вулиця Гетьмана Полуботка"). */
const sameStreet = (a: Place, b: Place) => {
  const sa = tokens(a.address).filter((w) => !/^\d/.test(w)), sb = tokens(b.address).filter((w) => !/^\d/.test(w));
  return sa.some((w) => w.length >= 5 && sb.includes(w));
};
function isTwin(a: Place, b: Place): boolean {
  const d = near(a, b);
  if (d > 600) return false;
  if (a.phone && b.phone && a.phone === b.phone && d <= 200) return true;
  if (FAMILY[a.category] !== FAMILY[b.category]) return false;
  const ta = tokens(a.name), tb = tokens(b.name);
  const sameName = ta.length > 0 && tb.length > 0 && (ta.join("") === tb.join("") || ta.some((w) => w.length >= 4 && tb.includes(w)));
  // A listing's pin can sit a few hundred metres off: the same name on the same street is still one shop.
  if (sameName && (d <= 200 || sameStreet(a, b))) return true;
  // One of them is only "Ветклініка": at the very same spot it is the other one.
  return d <= 15 && (!ta.length || !tb.length);
}
const detail = (p: Place) => Number(Boolean(p.phone)) * 2 + Number(Boolean(p.address)) + Number(Boolean(p.website)) + Number(Boolean(p.openingHoursText));

// ── Cities ───────────────────────────────────────────────────────────────────
interface CityFile {
  v: 1;
  city: string;
  osm: { at: string; attribution: string; license: "ODbL-1.0"; elements: OsmElement[] };
  overture: { release: string; attribution: string; license: "CDLA-Permissive-2.0"; records: OvertureRecord[] };
}
const checkedKyiv = PLACES.filter((p) => (p.city ?? KYIV_ID) === KYIV_ID);
const osmAll = [...osmByKey.values()];
const out = new Map<string, CityFile>();
type Count = { total: number; byCategory: Partial<Record<PlaceCategory, number>>; osm: number; overture: number; twinsChecked: number; twinsAcross: number };
const counts = new Map<string, Count>();
for (const city of CITIES) {
  const inside = (lat: number, lon: number) => distanceKm(city.center, { latitude: lat, longitude: lon }) <= city.radiusKm;
  const osmNear = osmAll.filter(({ el }) => inside(el.lat!, el.lon!));
  const osmAt = osmNear.reduce((min, n) => (n.stamp < min ? n.stamp : min), osmNear[0]?.stamp ?? Object.values(stamps).sort()[0]);
  const ovNear = overtureAll.filter((r) => inside(r.lat, r.lon)).sort((a, b) => b.confidence - a.confidence);
  let osmPlaces = normalizeOsm(osmNear.map((n) => n.el), city, osmAt);
  // Overture itself lists one shop twice now and then: the more confident listing stays.
  const ovKept: Place[] = [];
  for (const p of normalizeOverture(ovNear, city, release)) if (!ovKept.some((k) => isTwin(k, p))) ovKept.push(p);
  let ovPlaces = ovKept;
  let twinsChecked = 0, twinsAcross = 0;
  if (city.id === KYIV_ID) {
    const notChecked = (p: Place) => { const twin = checkedKyiv.some((c) => isTwin(c, p)); if (twin) twinsChecked += 1; return !twin; };
    osmPlaces = osmPlaces.filter(notChecked);
    ovPlaces = ovPlaces.filter(notChecked);
  }
  // Both sources know the place: the record with more to call or find stays (the open map on a tie).
  const dropOsm = new Set<string>();
  ovPlaces = ovPlaces.filter((p) => {
    const twin = osmPlaces.find((o) => !dropOsm.has(o.id) && isTwin(o, p));
    if (!twin) return true;
    twinsAcross += 1;
    if (detail(p) > detail(twin)) { dropOsm.add(twin.id); return true; }
    return false;
  });
  osmPlaces = osmPlaces.filter((p) => !dropOsm.has(p.id));
  const osmIds = new Set(osmPlaces.map((p) => p.id)), ovIds = new Set(ovPlaces.map((p) => p.id));
  const byId = <T,>(a: T & { id: string | number }, b: T & { id: string | number }) => String(a.id).localeCompare(String(b.id));
  out.set(city.id, {
    v: 1,
    city: city.id,
    osm: {
      at: osmAt, attribution: OSM_ATTRIBUTION, license: "ODbL-1.0",
      elements: osmNear.map((n) => n.el).filter((el) => osmIds.has(`osm-${el.type[0]}${el.id}`)).sort((a, b) => (a.type === b.type ? a.id - b.id : a.type.localeCompare(b.type))),
    },
    overture: {
      release, attribution: OVERTURE_ATTRIBUTION, license: "CDLA-Permissive-2.0",
      records: ovNear.filter((r) => ovIds.has(`ov-${r.id}`)).map(({ confidence: _c, ...r }) => r).sort(byId),
    },
  });
  const byCategory: Partial<Record<PlaceCategory, number>> = {};
  for (const p of [...osmPlaces, ...ovPlaces]) byCategory[p.category] = (byCategory[p.category] ?? 0) + 1;
  counts.set(city.id, { total: osmPlaces.length + ovPlaces.length, byCategory, osm: osmPlaces.length, overture: ovPlaces.length, twinsChecked, twinsAcross });
}

// ── Output ───────────────────────────────────────────────────────────────────
// The snapshot's name follows its content, so a browser or the service worker never mixes two snapshots.
const bodies = new Map([...out].map(([id, file]) => [id, `${JSON.stringify(file)}\n`]));
const hash = createHash("sha256");
for (const [id, body] of [...bodies].sort(([a], [b]) => a.localeCompare(b))) hash.update(id).update(body);
const sortedStamps = Object.values(stamps).sort();
const oldest = sortedStamps[0], newest = sortedStamps.at(-1)!;
const snapshotId = `${newest.slice(0, 10).replaceAll("-", "")}-${hash.digest("hex").slice(0, 8)}`;

const ORDER: PlaceCategory[] = ["veterinary_clinic", "vet_pharmacy", "grooming", "pet_store", "shelter", "pet_boarding"];
const ASKED: PlaceCategory[] = ["veterinary_clinic", "vet_pharmacy", "grooming"];
const checkedCount = (cityId: string, category: PlaceCategory) =>
  cityId === KYIV_ID ? checkedKyiv.filter((p) => p.category === category || (category === "veterinary_clinic" && p.category === "emergency_vet")).length : 0;

const moduleText = `// Generated by scripts/build-open-snapshot.mts (npm run data:snapshot) — do not edit by hand.
// The open-data snapshot (1.61): what OpenStreetMap and Overture Maps knew about each city.
import type { PlaceCategory } from "@/lib/types";

export const OPEN_SNAPSHOT_ID = ${JSON.stringify(snapshotId)};
export const OPEN_SNAPSHOT_SOURCES = {
  /** The oldest and newest regional OpenStreetMap extract. */
  osm: { from: ${JSON.stringify(oldest)}, to: ${JSON.stringify(newest)} },
  overture: { release: ${JSON.stringify(release)} },
} as const;

export interface OpenCityCoverage { total: number; osm: number; overture: number; byCategory: Partial<Record<PlaceCategory, number>> }

/** Open-data records per city (for Kyiv: besides the checked ones). */
export const OPEN_COVERAGE: Record<string, OpenCityCoverage> = {
${CITIES.map((c) => {
  const n = counts.get(c.id)!;
  const by = ORDER.filter((k) => n.byCategory[k]).map((k) => `${k}: ${n.byCategory[k]}`).join(", ");
  return `  ${JSON.stringify(c.id)}: { total: ${n.total}, osm: ${n.osm}, overture: ${n.overture}, byCategory: { ${by} } },`;
}).join("\n")}
};

/** Where the browser finds a city's open-data records: on our own site, named after the snapshot. */
export function openSnapshotUrl(cityId: string): string {
  return \`/data/open/\${OPEN_SNAPSHOT_ID}/\${encodeURIComponent(cityId)}.json\`;
}
`;

const day = (iso: string) => new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(iso));
const cell = (n: number) => (n ? String(n) : "—");
const thinCities: string[] = [];
const coverageRows = CITIES.map((c) => {
  const n = counts.get(c.id)!;
  const total = (k: PlaceCategory) => (n.byCategory[k] ?? 0) + checkedCount(c.id, k);
  const thin = ASKED.filter((k) => total(k) < 10);
  if (thin.length) thinCities.push(`${c.name} (${thin.map((k) => CATEGORY_LABELS[k].toLowerCase()).join(", ")})`);
  const col = (k: PlaceCategory) => {
    const text = c.id === KYIV_ID && checkedCount(c.id, k) ? `${cell(n.byCategory[k] ?? 0)} + ${checkedCount(c.id, k)} перев.` : cell(n.byCategory[k] ?? 0);
    return ASKED.includes(k) && total(k) < 10 ? `**${text}**` : text;
  };
  return `| ${c.name} | ${c.radiusKm} км | ${ORDER.map(col).join(" | ")} | ${n.total} | ${n.osm} / ${n.overture} |`;
});
const coverageText = `# Покриття відкритих даних по містах

Згенеровано \`npm run data:snapshot\` · знімок \`${snapshotId}\` · OpenStreetMap: регіональні витяги від ${day(oldest)} до ${day(newest)} · Overture Maps: випуск ${release}.

Це записи двох відкритих джерел у радіусі міста. Ми їх **не перевіряли**: у застосунку вони мають позначку «Потребує перевірки», без бейджів 24/7, «відчинено» чи «невідкладна допомога» (хартія). Записи Overture з упевненістю нижче ${OVERTURE_MIN_CONFIDENCE} не беремо. Один заклад з обох джерел лишається одним записом (${[...counts.values()].reduce((s, n) => s + n.twinsAcross, 0)} двійників прибрано). Для Києва — лише ті, яких немає серед перевірених закладів (${counts.get(KYIV_ID)!.twinsChecked} двійників перевірених записів не включено); у клітинках Києва другим числом — перевірені заклади.

**Жирним** — ветклініки, ветаптеки й грумінг, де разом менше 10 закладів: там відкриті дані бідніші, ніж нам потрібно, і ці міста доповнюємо першими (заявки закладів, дзвінки).

| Місто | Радіус | Ветклініки | Ветаптеки | Грумінг | Зоомагазини | Притулки | Перетримка | Усього | OSM / Overture |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${coverageRows.join("\n")}

Менше 10 у потрібних категоріях: ${thinCities.length ? thinCities.join("; ") : "немає"}.

Ветаптеки рідко позначені окремо: аптеку для людей зараховано лише тоді, коли її назва каже, що вона ветеринарна чи зоо; ветклініку з аптекою у назві — як ветаптеку.

Дані: © учасники OpenStreetMap, ODbL 1.0 (https://www.openstreetmap.org/copyright); Overture Maps Foundation, CDLA-Permissive-2.0 (https://docs.overturemaps.org/attribution/), з джерелами Meta, Microsoft, Foursquare (Apache-2.0), AllThePlaces (CC0) та іншими. Як оновити знімок — docs/GEO_SOURCES_UK.md.
`;

if (check) {
  const problems: string[] = [];
  for (const [id, body] of bodies) {
    const file = path.join(PUBLIC_DIR, snapshotId, `${id}.json`);
    if (!existsSync(file) || readFileSync(file, "utf8") !== body) problems.push(`public/data/open/${snapshotId}/${id}.json`);
  }
  if (!existsSync(MODULE) || readFileSync(MODULE, "utf8") !== moduleText) problems.push("src/lib/cities/openSnapshot.ts");
  if (!existsSync(COVERAGE) || readFileSync(COVERAGE, "utf8") !== coverageText) problems.push("docs/OPEN_DATA_COVERAGE_UK.md");
  if (problems.length) { console.error(`Open-data snapshot is out of date:\n  ${problems.join("\n  ")}`); process.exit(1); }
  console.log(`Open-data snapshot ${snapshotId} is up to date.`);
  process.exit(0);
}

// Only one snapshot ships: older folders go, so the site does not grow with every refresh.
if (existsSync(PUBLIC_DIR)) for (const old of readdirSync(PUBLIC_DIR)) if (old !== snapshotId) rmSync(path.join(PUBLIC_DIR, old), { recursive: true, force: true });
mkdirSync(path.join(PUBLIC_DIR, snapshotId), { recursive: true });
for (const [id, body] of bodies) writeFileSync(path.join(PUBLIC_DIR, snapshotId, `${id}.json`), body);
writeFileSync(MODULE, moduleText);
writeFileSync(COVERAGE, coverageText);

const bytes = [...bodies.values()].reduce((s, b) => s + Buffer.byteLength(b), 0);
const all = [...counts.values()];
console.log(`Open-data snapshot ${snapshotId}: ${CITIES.length} cities, ${all.reduce((s, n) => s + n.total, 0)} records (OSM ${all.reduce((s, n) => s + n.osm, 0)}, Overture ${all.reduce((s, n) => s + n.overture, 0)}), ${(bytes / 1024).toFixed(0)} KB.`);
for (const c of CITIES) {
  const n = counts.get(c.id)!;
  console.log(`  ${c.name.padEnd(17)} ${String(n.total).padStart(4)}  ${ORDER.map((k) => `${k.slice(0, 5)} ${(n.byCategory[k] ?? 0) + checkedCount(c.id, k)}`).join(" · ")}`);
}
if (thinCities.length) console.log(`Thin (<10): ${thinCities.length} cities`);
