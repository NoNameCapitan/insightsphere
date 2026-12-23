"use client";

import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import styles from "./AtlasDirectory.module.css";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { clearDirectoryBookmark, directoryBookmark, directoryHref, rememberDirectory } from "@/lib/geo/directoryReturn";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import { glyphOf } from "@/components/icons/ServiceIcons";
import { useGeolocation as useGeo } from "@/hooks/useGeolocation";
import { CallScript } from "@/components/CallScript";
import { TravelModeSwitch } from "@/components/TravelModeSwitch";
import { YourClinics } from "@/components/YourClinics";
import { ActivePetSelector } from "@/components/ActivePetSelector";
import { FiltersBar } from "@/components/Filters";
import { GeoFallback } from "@/components/GeoFallback";
import { Disclaimer } from "@/components/JsonLd";
import { PlaceCard } from "@/components/PlaceCard";
import { GoogleMore } from "@/components/GoogleMore";
import { CallChain } from "@/components/CallChain";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { EMERGENCY_EMPTY_STATE, getUrgentSearchFilters, hasPhoneConfirmedEmergency } from "@/lib/data/verification";
import { RadiusSelector } from "@/components/RadiusSelector";
import { dayMoment } from "@/lib/dayMoment";
import { SafetyPanel, useSafetyOverlay } from "@/components/SafetyOverlay";
import { track } from "@/lib/analytics";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";
import { t } from "@/lib/i18n";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import { recordEvidence, supportsPublicRoute } from "@/lib/data/recordEvidence";
import Link from "next/link";
import { normalizeSearch } from "@/lib/directorySearch";
import { ALL_ANIMALS, ALL_CATEGORIES, CATEGORY_LABELS, districtLabel, normalizeDistrict } from "@/lib/labels";
import { getActivePet } from "@/lib/pets/store";
import { mergePlaceLayers } from "@/lib/places/publish";
import { getPlaces, hydratePublishedPlaces } from "@/lib/store";
import { cityById, distanceKm, KYIV, KYIV_ID, nearestCity, STAGE_NOTES } from "@/lib/cities";
import { useCityPlaces, useSelectedCity } from "@/lib/cities/selection";
import { OpenDataCredit } from "./OpenDataCredit";
import { useMinuteClock } from "@/hooks/useMinuteClock";
import { useTravelMode } from "@/lib/route/travelMode";
import { categoryFreshness, freshnessLines, freshnessSummary } from "@/lib/data/freshness";
import { foldsRest, restShown, urgentGroups, type UrgentBasis, type UrgentEntry } from "@/lib/urgent/priority";
import { scenarioById, type ScenarioId } from "@/lib/urgent/scenarios";
import { ScenarioPicker } from "@/components/urgent/ScenarioPicker";
import { ScenarioPanel } from "@/components/urgent/ScenarioPanel";
import { UrgentList } from "@/components/urgent/UrgentList";
import { NextCallBar } from "@/components/urgent/NextCallBar";
import { QuickFilters } from "@/components/QuickFilters";
import { ALL_DAY_NOT_FROM_OPEN_MAP } from "@/lib/places/quickToggles";
import { buildCityBook, cityBookStale, readCityBooks, storeCityBook } from "@/lib/offline/cityBook";
import urgentStyles from "@/components/urgent/Urgent.module.css";
import { browseOrder, calmOrder, districtCounts, groupBranches, PAGE_SIZE, type BranchGroup } from "@/lib/places/browse";
import { KindStrip } from "@/components/kinds/KindStrip";
import { DistrictPick, KindButton, KindScene } from "@/components/kinds/KindScene";
import kindStyles from "@/components/kinds/kinds.module.css";
import { careNeed, isCareCategory } from "@/lib/care/places";
import { CareMore } from "@/components/care/CareMore";
import { CareNeeds } from "@/components/care/CareNeeds";
import { PlaceRow } from "@/components/PlaceRow";
import type {
  AnimalType,
  FilterState,
  PetProfile,
  Place,
  PlaceCategory,
  PlaceWithDistance,
  RadiusMeters,
} from "@/lib/types";

const MapView = dynamic(() => import("@/components/MapView"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" />,
});

/** One-tap category chips, always in sight; the rarer kinds appear only where the city has such records. */
const QUICK_CATEGORIES: { id: FilterState["category"]; label: string; rare?: true }[] = [
  { id: "all", label: "Усі" },
  { id: "veterinary_clinic", label: "Ветклініки" },
  { id: "vet_pharmacy", label: "Ветаптеки" },
  { id: "pet_store", label: "Зоомагазини" },
  { id: "grooming", label: "Грумінг" },
  { id: "pet_boarding", label: "Перетримка" },
  { id: "shelter", label: "Притулки" },
  { id: "animal_volunteer_help", label: "Зоозахист", rare: true },
  { id: "dog_training", label: "Дресирування", rare: true },
  { id: "dog_walking", label: "Вигул", rare: true },
  { id: "pet_friendly_place", label: "Дружні місця", rare: true },
];

const SORT_KEYS: FilterState["sort"][] = ["best", "distance", "pet_match", "open_now", "emergency", "verified", "recent", "rating"];
const VALID_RADII: RadiusMeters[] = [1000, 2000, 3000, 5000, 10000];

function seedFilters(params: URLSearchParams): FilterState {
  const f = { ...DEFAULT_FILTERS };
  // accept both ?category= and legacy ?type=
  const category = (params.get("category") || params.get("type")) as
    | PlaceCategory
    | null;
  if (category && ALL_CATEGORIES.includes(category)) f.category = category;
  const animal = params.get("animal") as AnimalType | null;
  if (animal && ALL_ANIMALS.includes(animal)) f.animal = animal;
  // Old links may still carry pre-v1.25 neighbourhood slugs.
  const district = normalizeDistrict(params.get("district"));
  if (district) f.district = district;
  const radius = Number(params.get("radius")) as RadiusMeters;
  if (VALID_RADII.includes(radius)) f.radius = radius;
  if (params.get("emergency") === "1") f.emergency = true;
  f.verified = params.get("verified") === "1";
  f.openNow = params.get("openNow") === "1";
  f.phone = params.get("phone") === "1";
  f.allDay = params.get("allDay") === "1";
  f.fresh = params.get("fresh") === "1";
  const sort = params.get("sort") as FilterState["sort"];
  if (SORT_KEYS.includes(sort)) f.sort = sort;
  return f;
}

function replaceParams(changes: Record<string, string | null>) {
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  window.history.replaceState(null, "", url);
}

const NearMeMark = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5" /><circle cx="12" cy="12" r="2" fill="currentColor" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
);

export function NearbyClient({ googleEnabled = false, renderedAt }: {
  googleEnabled?: boolean;
  /** The server's clock at render: the first paint and hydration agree on "now". */
  renderedAt?: number;
} = {}) {
  const params = useSearchParams();
  const geo = useGeo();
  // 1.60: the city comes from the link, else from the reader's earlier choice, else Kyiv.
  const [storedCity, chooseCity] = useSelectedCity();
  // 1.68: before that choice, the city the reader stands in, when this device already knows the place.
  const city = cityById(params.get("city")) ?? storedCity ?? (geo.coords ? nearestCity(geo.coords, 60)?.city : null) ?? KYIV;
  const isKyiv = city.id === KYIV_ID;
  // 1.61: every city's open-data records ship with the site; in Kyiv they stand beside the checked set.
  const cityFeed = useCityPlaces(city.id);
  const urgentIntent = params.get("intent") === "urgent";
  const allUrgentClinics = urgentIntent && params.get("clinics") === "all";
  // 1.67: «Що сталося?» opens first steps above the list; a whole-city search unless a radius was asked for.
  const scenario = urgentIntent ? scenarioById(params.get("need")) : null;
  const urgentWide = urgentIntent && !params.get("radius");
  const need = careNeed(params.get("need"));
  const explicitSort = params.get("sort") !== "best" && SORT_KEYS.includes(params.get("sort") as FilterState["sort"]);
  const clock = useMinuteClock();
  const now = useMemo(() => clock ?? (renderedAt != null ? new Date(renderedAt) : null), [clock, renderedAt]);
  const [travelMode] = useTravelMode();
  const query = params.get("q")?.trim() || "";
  const view = params.get("view") === "map" ? "map" : "list";
  const setView = (next: "list" | "map") => replaceParams({ view: next === "map" ? "map" : null });
  const selectedId = params.get("place");
  const previousView = useRef<"map" | "list" | null>(null);
  const openShelterMap = () => { previousView.current ??= view; setView("map"); };
  const resumeClinicView = () => { setView(previousView.current ?? view); previousView.current = null; };
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const [controlsOpen, setControlsOpen] = useState(false);
  const returnHandled = useRef(false);
  const focusList = useRef(false);
  const focusMap = useRef(false);
  const [chooseOrigin, setChooseOrigin] = useState(false);
  const wholeCity = params.get("area") === "city";
  // A point far from the city on the page would leave its list empty: there the city's own list stays.
  const inCity = geo.coords !== null && distanceKm(geo.coords, city.center) <= Math.max(25, city.radiusKm * 1.6);
  const origin = wholeCity || !inCity ? null : geo.coords;
  const liveOrigin = origin && geo.status === "granted" ? origin : null;
  // 1.68: with location already allowed for this site the list opens nearest-first by itself.
  // Only while nobody has touched the page yet: rows never move from under a finger.
  const resumeGeo = geo.resume;
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("area") === "city") return;
    const opened = performance.now();
    let touched = false;
    const touch = () => { touched = true; };
    const events = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    for (const name of events) window.addEventListener(name, touch, { passive: true });
    resumeGeo(() => !touched && performance.now() - opened < 3000);
    return () => { for (const name of events) window.removeEventListener(name, touch); };
  }, [resumeGeo]);
  const locating = geo.status === "prompting";
  const locationFailed = geo.status === "denied" || geo.status === "unavailable";
  const nearMe = () => { replaceParams({ area: null }); if (!wholeCity || !inCity) geo.request(); };
  const [pet, setPet] = useState<PetProfile | null>(null);
  // A saved point or a district centre is useful for shops, not for a
  // "nearest shelter" recommendation. The manual button obtains fresh GPS.
  // Shelters and air-alert rules are Kyiv's; elsewhere the layer stays off rather than guessing.
  const safety = useSafetyOverlay(isKyiv ? liveOrigin : null);
  const alertNow = isKyiv ? safety.alert : null;
  const safetyOn = isKyiv && safety.active;

  // Start from the deterministic seed dataset so server and client render the
  // same HTML, then merge localStorage additions (approved submissions, admin
  // edits) after mount — otherwise an approved local place causes a hydration
  // mismatch on this page.
  const [allPlaces, setAllPlaces] = useState<Place[]>(PLACES);
  const [publishedPlaces, setPublishedPlaces] = useState<Place[]>([]);
  const kyivPublic = useMemo(() => mergePlaceLayers(PLACES, publishedPlaces).filter(isSearchablePublicPlace), [publishedPlaces]);
  // Kyiv: the checked set first; open-data records only where none of them is (built that way).
  const kyivAll = useMemo(() => [...allPlaces, ...cityFeed.places], [allPlaces, cityFeed.places]);
  const publicPlaces = isKyiv ? kyivPublic : cityFeed.places;
  // Only checked Kyiv records have a public profile page; open-map records stay in the list.
  const profileSlugs = useMemo(() => new Map(kyivPublic.map((p) => [p.id, p.slug])), [kyivPublic]);
  // An urgent search in Kyiv stays with the checked set; a calm one also lists open-data records.
  const eligiblePlaces = useMemo(() => !isKyiv ? cityFeed.places : urgentIntent
    ? publicPlaces.filter((place) => availabilityDuringAlert(place, alertNow) !== "closed")
    : kyivAll, [kyivAll, publicPlaces, alertNow, urgentIntent, isKyiv, cityFeed.places]);
  const here = geo.coords && geo.status === "granted" ? nearestCity(geo.coords) : null;
  const elsewhere = here && here.city.id !== city.id && !params.get("city") ? here.city : null;
  const filters = useMemo(() => {
    const seeded = seedFilters(params);
    if (allUrgentClinics) return { ...seeded, category: "veterinary_clinic" as const, emergency: false };
    // An explicitly requested emergency-only filter is never silently relaxed.
    return urgentIntent && !seeded.emergency && seeded.category !== "emergency_vet"
      ? { ...seeded, ...getUrgentSearchFilters(eligiblePlaces) } : seeded;
  }, [params, urgentIntent, allUrgentClinics, eligiblePlaces]);

  // 1.67: the city's first 20 urgent numbers stay on the device for «Без мережі».
  const cityBookReady = cityFeed.state === "ready" || (isKyiv && cityFeed.state === "error");
  useEffect(() => {
    if (!cityBookReady) return;
    const now = new Date();
    if (!cityBookStale(readCityBooks(), city.id, now)) return;
    const book = buildCityBook(city, isKyiv ? kyivAll : cityFeed.places, now);
    if (book) storeCityBook(book);
  }, [cityBookReady, city, isKyiv, kyivAll, cityFeed.places]);

  useEffect(() => {
    if (window.location.hash === "#shelter") {
      const anchor = document.getElementById("shelter");
      anchor?.focus({ preventScroll: true });
      anchor?.scrollIntoView({ block: "start" });
    }
  }, [safetyOn]);

  useEffect(() => {
    setPet(getActivePet());
    setAllPlaces(getPlaces());
    // Pull the server-published layer, then re-read the merged list (v1.9).
    void hydratePublishedPlaces().then((published) => {
      setPublishedPlaces(published);
      setAllPlaces(getPlaces());
    });
    track("nearby_search_started", { category: filters.category });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Shelters stand outside the city: a radius would only hide them, unless the reader asked for one.
  const wide = urgentWide || isCareCategory(filters.category) && !params.get("radius");
  const result = useMemo(() => {
    const words = normalizeSearch(query).split(" ").filter(Boolean);
    const matching = words.length ? eligiblePlaces.filter((place) => {
      const text = normalizeSearch([place.name, place.address, CATEGORY_LABELS[place.category],
        place.district && districtLabel(place.district), ...place.services].filter(Boolean).join(" "));
      return words.every((word) => text.includes(word));
    }) : eligiblePlaces;
    return getRecommendedPlaces(matching, origin, { pet, filters, urgentIntent, exactRadius: true, ignoreRadius: wide });
  }, [query, eligiblePlaces, origin, pet, filters, urgentIntent, wide]);

  // Urgent: who to call first, then every other clinic with a working number (lib/urgent/priority).
  const grouped = useMemo(() => urgentIntent ? urgentGroups(result.places, {
    now: now ?? new Date(), live: now !== null, mode: travelMode, keepOrder: explicitSort,
  }) : null, [urgentIntent, result.places, now, travelMode, explicitSort]);
  const ordered = useMemo<UrgentEntry[]>(() => grouped ? [...grouped.priority, ...grouped.others] : [], [grouped]);
  const emergencyMode = urgentIntent || filters.emergency || filters.category === "emergency_vet";
  // 1.69: without a location the calm list opens on who can be called and what we checked, one row per name.
  const rows = useMemo<BranchGroup<PlaceWithDistance>[]>(() => emergencyMode || explicitSort
    ? result.places.map((lead) => ({ lead, others: [] }))
    // 1.70: with a location the order is road time, phone and trust together, not distance alone.
    : origin ? calmOrder(result.places, now ?? undefined).map((lead) => ({ lead, others: [] }))
    : groupBranches(browseOrder(result.places), selectedId),
    [now, origin, emergencyMode, explicitSort, result.places, selectedId]);
  const listed = useMemo(() => grouped ? ordered.map((entry) => entry.place) : rows.map((row) => row.lead), [grouped, ordered, rows]);
  const districts = useMemo(() => isKyiv && !origin && !emergencyMode
    ? districtCounts(eligiblePlaces.filter((p) => filters.category === "all" || p.category === filters.category)) : [], [isKyiv, origin, emergencyMode, eligiblePlaces, filters.category]);
  const freshness = useMemo(() => urgentIntent && isKyiv ? freshnessLines(freshnessSummary(kyivPublic, now ?? new Date())) : null,
    [urgentIntent, isKyiv, kyivPublic, now]);

  const kindFreshness = useMemo(() => !emergencyMode && isKyiv ? categoryFreshness(freshnessSummary(
    kyivPublic.filter((p) => filters.category === "all" || p.category === filters.category), now ?? new Date())) : null,
    [emergencyMode, isKyiv, kyivPublic, filters.category, now]);

  const selected = result.places.find((p) => p.id === selectedId);
  const batchKey = JSON.stringify([city.id, query, filters, urgentIntent, origin?.latitude, origin?.longitude]);
  const [batch, setBatch] = useState({key:"",size:PAGE_SIZE});
  const visibleCount = Math.max(PAGE_SIZE, batch.key===batchKey ? batch.size : 0, selected ? listed.indexOf(selected)+1 : 0);
  // 1.70: the clinics without a reason to be first wait folded, unless the reader opened one of them.
  const [restOpened, setRestOpened] = useState(false);
  const restOpen = restOpened || Boolean(grouped && selectedId && grouped.others.some((e) => e.place.id === selectedId));
  const restFolded = Boolean(grouped && foldsRest(grouped) && !restOpen);
  const shownCount = grouped ? grouped.priority.length + restShown(grouped, visibleCount) : visibleCount;
  const compact = emergencyMode && !origin && filters.district==="all" && city.name.length<13;
  const showingMap = view === "map" && (result.places.length > 0 || safetyOn && safety.enabled);
  const nextRadius = origin && !wide ? VALID_RADII.find((r) => r > filters.radius) : undefined;
  const filterCount = Object.keys(DEFAULT_FILTERS).filter((key) =>
    filters[key as keyof FilterState] !== DEFAULT_FILTERS[key as keyof FilterState]).length + Number(Boolean(query));
  const closeFilters = () => { setControlsOpen(false); filterTrigger.current?.focus(); };
  const selectOnMap = (id: string) => {
    safety.setSelectedShelterId(null);
    focusMap.current = true;
    replaceParams({ view: "map", place: id });
  };
  const showInList = () => { focusList.current = true; setView("list"); };
  const markBeforeDetail = (placeId: string, target: EventTarget | null) => {
    if (!(target instanceof Element) || !target.closest('a[href^="/place/"]')) return;
    returnHandled.current = true;
    replaceParams({ place: placeId });
    rememberDirectory(placeId, new URL(window.location.href), window.scrollY);
  };
  useEffect(() => {
    if (!selected) return;
    if (focusMap.current && view === "map") {
      focusMap.current = false;
      const map = document.getElementById("directory-map");
      map?.focus({ preventScroll: true });
      map?.scrollIntoView({ block: "start" });
    }
    if (focusList.current && view === "list") {
      focusList.current = false;
      const row = document.getElementById(`record-${selected.id}`);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: "start" });
    }
    const saved = directoryBookmark(selected.id);
    if (!returnHandled.current && saved && directoryHref(new URL(window.location.href), selected.id) === saved.href) {
      returnHandled.current = true;
      const frame = requestAnimationFrame(() => {
        if (view === "list") document.getElementById(`record-${selected.id}`)?.focus({ preventScroll: true });
        window.scrollTo({ top: saved.y, behavior: "instant" });
        clearDirectoryBookmark();
      });
      return () => { cancelAnimationFrame(frame); returnHandled.current = false; };
    }
  }, [selected, view]);
  const update = (patch: Partial<FilterState>) => {
    const changes: Record<string, string | null> = { place: null };
    for (const [key, value] of Object.entries(patch)) {
      const defaultValue = DEFAULT_FILTERS[key as keyof FilterState];
      changes[key] = value === defaultValue ? null : value === true ? "1" : String(value);
    }
    if ("category" in patch) { changes.type = null; changes.need = null; }
    if ("category" in patch || "emergency" in patch) { changes.intent = null; changes.clinics = null; }
    replaceParams(changes);
  };
  const reset = () => {
    replaceParams({ category: null, type: null, animal: null, district: null, radius: null,
      openNow: null, verified: null, emergency: null, phone: null, allDay: null, fresh: null,
      sort: null, q: null, need: null, intent: null, clinics: null, place: null });
  };
  const careChecked = isKyiv ? kyivPublic.filter((p) => p.category === filters.category && recordEvidence(p, now ?? undefined).state === "verified").length : 0;
  const chooseScenario = (id: ScenarioId | null) => replaceParams({ need: id });

  const viewToggle = (
    <div role="group" aria-label="Вигляд результатів" className={styles.viewSwitch}>
          {(["list", "map"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => option === "list" && selected ? showInList() : setView(option)}
              data-key="paper" className={styles.viewButton}>
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={option === "list" ? "M7 4h10M7 10h10M7 16h10M2 4h1m-1 6h1m-1 6h1" : "M2 4l5-2 6 2 5-2v14l-5 2-6-2-5 2zM7 2v14m6-12v14"} />
              </svg>
              {option === "list" ? "Список" : "Карта"}
            </button>
          ))}
        </div>
  );

  const presentKinds = new Set(eligiblePlaces.map((p) => p.category));
  const categoryChips = (
    <KindStrip selected={filters.category}>
      {QUICK_CATEGORIES.filter((c) => !c.rare || presentKinds.has(c.id as PlaceCategory) || filters.category === c.id).map((c) => (
        <KindButton key={c.id} category={c.id} label={c.label} pressed={filters.category === c.id} onClick={() => update({ category: c.id })} />
      ))}
    </KindStrip>
  );

  const searchForm = (
      <form role="search" aria-label={`Пошук закладів: ${city.name}`} className={styles.searchForm}
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("q");
          replaceParams({ q: typeof value === "string" ? value.trim() : null, place: null });
          closeFilters();
        }}>
        <input key={query} type="search" name="q" aria-label="Назва закладу, вулиця або район" autoComplete="off" enterKeyHint="search"
          placeholder="Назва, вулиця або район…" defaultValue={query}
          className="min-h-11 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-base text-ink placeholder:text-ink/75 sm:px-3" />
        <button type="submit" className="btn btn-brand min-h-11 px-4 py-2 text-sm">Знайти</button>
      </form>
  );

  const moreControls = (
    <>
      <div className={styles.origin}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p role="status" className="text-sm font-medium text-ink/75">
            {geo.status === "prompting" ? "Визначаємо місце…" : liveOrigin ? "Від вашого місця"
              : origin ? geo.status === "manual" ? "Від вибраної точки" : "Від збереженої точки" : `Усі заклади ${city.locative}`}
          </p>
          <button type="button" aria-expanded={chooseOrigin} aria-controls="nearby-location-options"
            className="min-h-11 text-sm font-semibold text-brand hover:underline" onClick={() => setChooseOrigin(!chooseOrigin)}>
            {chooseOrigin ? "Згорнути" : "Місце пошуку"}
          </button>
        </div>
        {chooseOrigin && <div id="nearby-location-options" className="pb-2">
          <div className="mb-2 flex flex-wrap gap-2">
            <button type="button" disabled={geo.status === "prompting"} className="btn btn-ghost min-h-11 px-3 py-2 text-sm"
              onClick={() => { replaceParams({ area: null }); geo.request(); }}>
              Визначити моє місце
            </button>
            {origin && <button type="button" className="min-h-11 px-2 text-sm font-semibold text-brand hover:underline"
              onClick={() => { replaceParams({ area: "city" }); setChooseOrigin(false); }}>Шукати по всьому місту</button>}
          </div>
          {(geo.status === "denied" || geo.status === "unavailable") &&
            <p role="status" className="mb-2 text-sm text-ink/75">Геолокація недоступна. Оберіть місце вручну або переглядайте заклади {city.locative}.</p>}
          <fieldset disabled={geo.status === "prompting"}>
            <legend className="sr-only">Вибрати місце вручну</legend>
            <GeoFallback compact onResolved={(coords) => {
              geo.setManual(coords); replaceParams({ area: null }); setChooseOrigin(false);
            }} />
          </fieldset>
        </div>}
      </div>

      <div className={styles.advanced}>
        {origin && <RadiusSelector value={filters.radius} onChange={(r) => update({ radius: r })} />}
        <FiltersBar filters={filters} onChange={update} onReset={reset} showEmergency={hasPhoneConfirmedEmergency(publicPlaces)} showDistricts={isKyiv} showCategory={false} />
      </div>

      <div className="mt-2.5 empty:hidden">
        <ActivePetSelector onChange={setPet} hideWhenEmpty />
      </div>
      <TravelModeSwitch className="mt-3" />
    </>
  );

  const urgencyNote = emergencyMode && (urgentIntent ? (
    <>
      <ScenarioPicker selected={scenario?.id ?? null} onSelect={chooseScenario} from="urgent" />
      {scenario ? <ScenarioPanel scenario={scenario} pet={pet} onClose={() => chooseScenario(null)} /> : (
        <div className={styles.urgentNote}>
          <div className={styles.phoneHelp}><CallScript pet={pet} compact /></div>
        </div>
      )}
    </>
  ) : (
    <div className={styles.urgentNote}>
      <p className="text-sm font-semibold">Перед виїздом уточніть, чи приймає лікар зараз.</p>
      <div className={styles.phoneHelp}>
        <CallScript pet={pet} compact />
        <a href="/offline" className={styles.offlineLink}>Офлайн-довідник</a>
      </div>
    </div>
  ));
  const listEmpty = grouped ? ordered.length === 0 : result.places.length === 0;
  const careEmpty = listEmpty && isCareCategory(filters.category) && !eligiblePlaces.some((p) => p.category === filters.category);
  const allClinicsHref = `/nearby?category=veterinary_clinic&area=city${isKyiv ? "" : `&city=${city.id}`}`;
  // The first urgent record stands open: its number is the answer. Every other row unfolds when asked.
  const renderRecord = (p: PlaceWithDistance, urgentBasis: UrgentBasis | null = null, others: PlaceWithDistance[] = []) => {
    const card = {
      place: p, onLocate: () => selectOnMap(p.id), publicSlug: profileSlugs.get(p.id) ?? null, origin: liveOrigin, emergencyMode,
      petAnimal: pet?.animalType, activePetId: pet?.id, activePet: pet, alert: alertNow, urgentBasis,
    };
    return (
      <li key={p.id} id={`record-${p.id}`} tabIndex={-1} className={styles.recordAnchor}
        data-selected={p.id === selectedId || undefined} onClickCapture={(e) => markBeforeDetail(p.id, e.target)}>
        {grouped && p.id === listed[0]?.id ? <PlaceCard {...card} />
          : <PlaceRow {...card} others={others} mixed={!emergencyMode && filters.category === "all"} startOpen={p.id === selectedId} />}
      </li>
    );
  };
  const sceneNote = origin ? (liveOrigin ? "Спершу ближчі до вас" : "Спершу ближчі до вашої точки")
            : locationFailed ? "Місце не визначено. Показуємо все місто."
            : geo.status === "granted" && !inCity ? "Ви далеко від цього міста, тож показуємо його повністю."
            : isKyiv ? "Частина даних ще не перевірена" : STAGE_NOTES[city.stage];
  const cityHref = `/cities?next=${encodeURIComponent(urgentIntent ? "/nearby?intent=urgent" : "/nearby")}`;
  // In an emergency the trigger names only what narrows the list; the city has its own link beside it.
  const triggerLabel = filters.district !== "all" ? districtLabel(filters.district) : origin ? "Біля вас" : emergencyMode ? "" : "Тварина, район, сортування";
  // Category and text sit in sight; "Ще фільтри" counts only what is behind it.
  const hiddenCount = emergencyMode ? filterCount - Number(urgentIntent && filters.category==="veterinary_clinic" && filters.category!==DEFAULT_FILTERS.category) : filterCount - Number(filters.category !== DEFAULT_FILTERS.category) - Number(Boolean(query))
    // The quick toggles above the list show their own state.
    - Number(filters.fresh) - Number(filters.phone) - Number(filters.allDay);

  // In the calm list the button sits with the quick filters; the sheet it opens is above, so bring it into view.
  const trigger = (
    <button ref={filterTrigger} type="button" aria-expanded={controlsOpen} aria-controls="atlas-filters"
      data-key={emergencyMode ? undefined : "paper"} className={styles.filterTrigger} onClick={() => {
        setControlsOpen(!controlsOpen);
        if (!emergencyMode && !controlsOpen) requestAnimationFrame(() => document.getElementById("atlas-filters")?.scrollIntoView({ block: "start" }));
      }}>
      {emergencyMode && <span>{triggerLabel}{origin && (urgentWide ? " · усе місто" : ` · ${filters.radius / 1000} км`)}</span>}
      <strong>{controlsOpen ? "Згорнути" : "Фільтри"}{hiddenCount > 0 && ` (${hiddenCount})`}</strong>
    </button>
  );
  return (
    <div className={styles.directory} data-urgent={emergencyMode || undefined} data-callbar={grouped && ordered.length ? "" : undefined}>
      {!urgentIntent ? (
        <KindScene category={filters.category} note={sceneNote}>
          {origin ? (
            <button type="button" data-key="enamel" className={kindStyles.near} onClick={() => replaceParams({ area: "city" })}>Усе місто</button>
          ) : (
            <button type="button" data-key="enamel" className={kindStyles.near} onClick={nearMe} disabled={locating}>
              <NearMeMark />{locating ? "Визначаємо…" : "Поруч зі мною"}
            </button>
          )}
          <Link href={cityHref} data-key="paper" className={kindStyles.city} aria-label={`${city.name}. Інше місто`}>{city.name}, змінити</Link>
        </KindScene>
      ) : <>
      <div className={styles.masthead}>
        <h1 className={styles.directoryTitle}>Термінова допомога</h1>
        {viewToggle}
      </div>
      <div className={styles.cityBar}>
        <p>
          <span className={styles.cityName}>{city.name}</span>
          <span className={styles.cityNote}>{sceneNote}</span>
        </p>
        <span className={styles.cityActions}>
          {origin ? (
            <button type="button" data-key="paper" className={styles.cityChange} onClick={() => replaceParams({ area: "city" })}>Усе місто</button>
          ) : (
            <button type="button" data-key="enamel" className={styles.nearMe} onClick={nearMe} disabled={locating}>
              <NearMeMark />{locating ? "Визначаємо…" : "Поруч зі мною"}
            </button>
          )}
          <Link href={cityHref} data-key="paper" className={styles.cityChange}>Інше місто</Link>
        </span>
      </div>
      </>}
      {elsewhere && (
        <div className={styles.cityBar} role="status">
          <p><span className={styles.cityNote}>Схоже, ви {elsewhere.locative}. Показати заклади там?</span></p>
          <button type="button" data-key="paper" className={styles.cityChange} onClick={() => { chooseCity(elsewhere.id); replaceParams({ city: elsewhere.id, place: null, district: null }); }}>
            {elsewhere.name}
          </button>
        </div>
      )}
      {safetyOn && urgencyNote}

      {/* Safety layer: first on screen during an alert, a quiet row at the
          bottom otherwise (see below). The logic itself is unchanged. */}
      {safetyOn && (
        <div id="shelter" tabIndex={-1} className="mb-4 scroll-mt-24">
          <SafetyPanel safety={safety} onOpenMap={openShelterMap} onResume={resumeClinicView} />
        </div>
      )}

      <div className={styles.columns}>
        <aside className={styles.searchRail} aria-label="Пошук і фільтри">
          {!safetyOn && urgencyNote}
          {!emergencyMode && <h2 className={styles.railTitle}>Пошук і фільтри</h2>}
          {!emergencyMode && <div className={styles.quickSearch}>{searchForm}{categoryChips}</div>}
          {emergencyMode && <div className={styles.triggerRow}>
            {/* Phones in an emergency: the city and its change share one row with the filters. */}
            {emergencyMode && (
              <Link href={cityHref} className={styles.triggerCity}>
                <strong>{city.name}{compact && ` · ${grouped ? ordered.length : result.places.length}`}</strong> <span>Інше місто</span>
              </Link>
            )}
            {emergencyMode && !origin && (
              <button type="button" className={styles.nearMeIcon} onClick={nearMe} disabled={locating} aria-label="Поруч зі мною: спершу ближчі клініки" title="Поруч зі мною">
                <NearMeMark />
              </button>
            )}
            {emergencyMode && trigger}
          </div>}
          <div id="atlas-filters" className={styles.controlSheet} data-open={controlsOpen}
            onKeyDown={(event) => { if (event.key === "Escape") closeFilters(); }}>
            {compact && <div className={styles.savedMobile}><SavedPlacesLink /></div>}
            {emergencyMode && searchForm}
            {emergencyMode && categoryChips}
            {moreControls}
            <button type="button" className={styles.applyFilters} onClick={closeFilters}>Показати результати ({result.places.length})</button>
          </div>
        </aside>
        <div className={styles.resultArea}>
          {emergencyMode && <CallChain places={listed} alert={alertNow} />}
          {!emergencyMode && <QuickFilters filters={filters} onChange={update}>{trigger}</QuickFilters>}
          {filters.category === "shelter" && !urgentIntent && <CareNeeds need={need} onNeed={(id) => replaceParams({ need: id })} places={isKyiv ? kyivPublic : []} />}
          {districts.length > 0 && <DistrictPick options={districts} value={filters.district} onPick={(district) => update({ district })} />}
          <div className={styles.resultCount} data-compact={compact || undefined} data-grouped={grouped ? "" : undefined}>
            <p role="status" aria-live="polite" aria-atomic="true" className="font-semibold text-ink">
              {grouped ? <>Ветклініки з телефоном: <span className="tabular-nums">{ordered.length}</span></> : <>
              Знайдено: <span className="tabular-nums">{result.places.length}</span>
              </>}
            </p>
            {origin ? <span className="text-xs text-ink/70">{wide ? urgentWide ? "Усе місто, ближчі — вище" : "Місто й область" : `Радіус ${result.appliedRadius / 1000} км`}</span> : emergencyMode && <span className="text-xs text-ink/70">{city.name}</span>}
            <SavedPlacesLink />
            {!urgentIntent && viewToggle}
          </div>

          {kindFreshness && <p className={styles.kindFreshness}>{kindFreshness}</p>}

          {!isKyiv && cityFeed.state === "loading" && <p role="status" className="mb-3 text-sm text-ink/75">Завантажуємо заклади {city.locative}…</p>}
          {!isKyiv && cityFeed.state === "error" && (
            <div role="alert" className="mb-3 rounded-2xl border border-brand-100 bg-white px-4 py-3 text-sm leading-6">
              <p className="font-semibold text-ink">Не вдалося завантажити заклади {city.locative}.</p>
              <p className="text-ink/75">Схоже, зв’язок перервався. Якщо тварині погано, телефонуйте у найближчу ветклініку, яку знаєте, або спробуйте ще раз.</p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                <button type="button" className="min-h-11 font-semibold text-brand underline underline-offset-4" onClick={() => window.location.reload()}>Спробувати ще раз</button>
                {/* A plain search in the reader's own maps app: not our data, so not our claim — but a way forward when every minute counts. */}
                <a className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`ветклініка ${city.name}`)}`} target="_blank" rel="noopener noreferrer">Шукати ветклініки в Картах</a>
              </div>
            </div>
          )}
          {isKyiv && urgentIntent && <YourClinics places={eligiblePlaces} />}

          {result.expandedFrom && (
            <p className="mb-3 rounded-2xl bg-amber/10 px-4 py-2 text-sm text-amber">
              Нічого не знайдено в межах {result.expandedFrom / 1000} км. Показуємо
              найближчі в межах {result.appliedRadius / 1000} км.
            </p>
          )}

          {origin && result.places.length > 0 && result.places.length <= 2 && result.appliedRadius < 10000 && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-white px-4 py-3">
              <p className="text-sm leading-5 text-ink/75">У цьому радіусі мало закладів.</p>
              {nextRadius && <button type="button" onClick={() => update({ radius: nextRadius })} className="shrink-0 text-sm font-semibold text-brand hover:underline">Шукати до {nextRadius / 1000} км</button>}
            </div>
          )}

          {showingMap ? (
            <section id="directory-map" tabIndex={-1} aria-label="Місця на карті" className={styles.mapRegion}>
            {selected && supportsPublicRoute(selected) && availabilityDuringAlert(selected, alertNow) !== "closed" && <div className={styles.mapCaption}
              onClickCapture={(e) => markBeforeDetail(selected.id, e.target)}>
              <div><small>Обране на карті</small><strong>{selected.name}</strong></div>
              <button type="button" onClick={showInList}>У списку</button>
              {profileSlugs.get(selected.id) && <Link href={`/place/${profileSlugs.get(selected.id)}`}>Картка закладу</Link>}
            </div>}
            <div className={styles.resultsMap}>
              <MapView
                places={result.places.filter((place) => availabilityDuringAlert(place, alertNow) !== "closed")}
                center={origin ?? (isKyiv ? undefined : city.center)}
                origin={liveOrigin}
                activeId={selected?.id}
                onSelect={(id) => { safety.setSelectedShelterId(null); replaceParams({ place: id }); }}
                zoom={origin ? 13 : 11}
                shelters={safetyOn && safety.enabled ? safety.shelters : []}
                selectedShelterId={safety.selectedShelterId}
                onSelectShelter={safety.setSelectedShelterId}
                alert={alertNow}
                onAlertStatus={safety.acceptAlert}
              />
            </div>
            </section>
          ) : careEmpty ? (
            <CareMore category={filters.category as PlaceCategory} checked={0} empty cityName={city.name} cityLocative={city.locative} />
          ) : listEmpty ? (
            <div className={styles.emptyResults}>
              {!emergencyMode && (filters.allDay || filters.phone || filters.fresh) ? (
                <>
                  <p className="font-display text-lg font-bold">{filters.allDay
                    ? `Цілодобових місць ${origin && !wide ? `у межах ${filters.radius / 1000} км` : "тут"} поки немає`
                    : `Під ${filters.phone && filters.fresh ? "ці перемикачі" : filters.phone ? "перемикач «Є телефон»" : "перемикач «Перевірені нещодавно»"} ${origin && !wide ? `у межах ${filters.radius / 1000} км ` : ""}нічого немає`}</p>
                  <p className="mx-auto mt-1 max-w-sm text-sm">{filters.allDay
                    ? `«24/7» — це підтверджений графік або слова самого закладу. ${ALL_DAY_NOT_FROM_OPEN_MAP}`
                    : "Зніміть перемикач або шукайте далі."}</p>
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    <button type="button" className="btn btn-brand" onClick={() => update(filters.allDay
                      ? { allDay: false, phone: true } : { fresh: false, phone: false })}>
                      {filters.allDay ? "Найближчі з телефоном" : "Зняти перемикачі"}</button>
                    {nextRadius && <button type="button" className="btn btn-ghost" onClick={() => update({ radius: nextRadius })}>Шукати до {nextRadius / 1000} км</button>}
                  </div>
                </>
              ) : nextRadius ? (
                <>
                  <p className="font-display text-lg font-bold">У межах {filters.radius / 1000} км збігів немає</p>
                  <p className="mt-1 text-sm">Збільште відстань. Категорія й інші умови залишаться без змін.</p>
                  <button type="button" onClick={() => update({ radius: nextRadius })} className="btn btn-brand mt-3">Шукати до {nextRadius / 1000} км</button>
                </>
              ) : grouped && result.places.length > 0 ? (
                <>
                  <p className="text-ink/75">Ветклінік із робочим номером за цими умовами немає. Подивіться всі ветклініки {city.locative} — з адресами й сайтами.</p>
                  <Link href={allClinicsHref} className="btn btn-brand mt-3">Усі ветклініки</Link>
                </>
              ) : emergencyMode ? (
                <>
                  <p className="text-ink/75">{!urgentIntent ? EMERGENCY_EMPTY_STATE : isKyiv
                    ? `За цими умовами клінік не знайдено. Перегляньте всі ветклініки ${city.locative} та уточніть прийом телефоном.`
                    : `Терміновий прийом ${city.locative} ми ще не перевіряли. Перегляньте всі ветклініки з відкритої мапи й уточніть прийом телефоном.`}</p>
                  <Link href={`${urgentIntent ? "/nearby?intent=urgent&clinics=all&area=city" : "/nearby?category=veterinary_clinic&area=city"}${isKyiv ? "" : `&city=${city.id}`}`} className="btn btn-brand mt-3">Показати всі ветклініки</Link>
                </>
              ) : (
                <>
                  <p className="font-display font-bold text-ink">
                    За цими фільтрами нічого не знайдено
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-ink/75">
                    Спробуйте іншу назву, вулицю або категорію.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button type="button" className="btn btn-brand py-2 text-sm" onClick={() => {
                      if (origin) replaceParams({ area: "city", place: null });
                      else if (query) replaceParams({ q: null, place: null });
                      else if (filters.district !== "all") update({ district: "all" });
                      else { setControlsOpen(true); requestAnimationFrame(() => document.getElementById("atlas-filters")?.scrollIntoView({ block: "start" })); }
                    }}>{origin ? "Шукати по всьому місту" : query ? "Прибрати текст запиту" : filters.district !== "all" ? "Переглянути всі райони" : "Змінити фільтри"}</button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
            {grouped ? (
              <UrgentList
                groups={grouped}
                limit={visibleCount}
                renderRecord={(entry) => renderRecord(entry.place, entry.standing.basis)}
                listClassName={styles.records}
                hasDistance={Boolean(origin)}
                cityLocative={city.locative}
                allClinicsHref={allClinicsHref}
                restOpen={restOpen}
                moment={dayMoment(now)}
                onRestOpen={setRestOpened}
              />
            ) : (
              <ul className={styles.records}>{rows.slice(0, visibleCount).map((row) => renderRecord(row.lead, null, row.others))}</ul>
            )}
            {!restFolded && shownCount < listed.length && <button type="button" className={styles.showMore} onClick={()=>{
              const id=listed[shownCount]?.id;
              setBatch({key:batchKey,size:shownCount+PAGE_SIZE});
              requestAnimationFrame(()=>document.getElementById(`record-${id}`)?.focus());
            }}>Показати ще {Math.min(PAGE_SIZE,listed.length-shownCount)} <span>{shownCount} із {listed.length}{rows.length < result.places.length && " назв"}</span></button>}
            {isCareCategory(filters.category) && <CareMore category={filters.category as PlaceCategory} checked={careChecked} cityName={city.name} cityLocative={city.locative} />}
            {freshness && (
              <p className={urgentStyles.freshness} data-recent={freshness.recent || undefined}>
                <span><strong>{freshness.headline}</strong> · {freshness.detail}</span>
              </p>
            )}
            {urgentIntent && <p className={urgentStyles.tail}>Без мережі телефони клінік є в <Link href="/offline">офлайн-довіднику</Link>.</p>}
            </>
          )}

          {/* 1.62: more from Google, live and apart — only beside a list, never on our maps. */}
          {/* Shelters and boarding carry their own way to Google Maps (CareMore). */}
          {!showingMap && (isKyiv || cityFeed.state !== "loading") && (googleEnabled || query || !isCareCategory(filters.category)) && (
            <GoogleMore
              key={`${city.id}|${filters.category}|${query}|${origin ? `${origin.latitude.toFixed(2)},${origin.longitude.toFixed(2)}` : "city"}|${emergencyMode}`}
              enabled={googleEnabled}
              category={filters.category}
              query={query}
              center={origin ?? city.center}
              radiusKm={origin ? Math.max(2, filters.radius / 1000) : city.radiusKm}
              cityName={city.name}
              ours={isKyiv ? kyivAll : cityFeed.places}
              urgent={emergencyMode}
            />
          )}
        </div>
      </div>

      {/* Calm mode: the shelter action is one quiet row, out of the way. */}
      {isKyiv && !safetyOn && (
        <div id="shelter" tabIndex={-1} className="mt-5 scroll-mt-24">
          <SafetyPanel safety={safety} onOpenMap={openShelterMap} onResume={resumeClinicView} />
        </div>
      )}

      {cityFeed.state === "ready" && <OpenDataCredit city={city} feed={cityFeed} kyiv={isKyiv} />}
      <Disclaimer text={t.disclaimer} className="mt-4" />
      {grouped && ordered.length > 0 && (
        <NextCallBar
          groups={grouped}
          alert={alertNow}
          now={now ?? new Date()}
          mode={travelMode}
          hasDistance={Boolean(origin)}
          reportable={(id) => profileSlugs.has(id)}
          watchKey={`${showingMap ? "map" : "list"}|${visibleCount}|${ordered.map((entry) => entry.place.id).join(",")}`}
        />
      )}

    </div>
  );
}
