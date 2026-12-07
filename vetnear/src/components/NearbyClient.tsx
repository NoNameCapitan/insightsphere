"use client";

import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import styles from "./AtlasDirectory.module.css";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { clearDirectoryBookmark, directoryBookmark, directoryHref, rememberDirectory } from "@/lib/geo/directoryReturn";
import { useGeolocation as useGeo } from "@/hooks/useGeolocation";
import { CallScript } from "@/components/CallScript";
import { TravelModeSwitch } from "@/components/TravelModeSwitch";
import { YourClinics } from "@/components/YourClinics";
import { ActivePetSelector } from "@/components/ActivePetSelector";
import { FiltersBar } from "@/components/Filters";
import { GeoFallback } from "@/components/GeoFallback";
import { Disclaimer } from "@/components/JsonLd";
import { PlaceCard } from "@/components/PlaceCard";
import { UrgentRecord } from "@/components/UrgentRecord";
import { GoogleMore } from "@/components/GoogleMore";
import { CallChain } from "@/components/CallChain";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { EMERGENCY_EMPTY_STATE, getUrgentSearchFilters, hasPhoneConfirmedEmergency, isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { RadiusSelector } from "@/components/RadiusSelector";
import { SafetyPanel, useSafetyOverlay } from "@/components/SafetyOverlay";
import { track } from "@/lib/analytics";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";
import { t } from "@/lib/i18n";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import Link from "next/link";
import { ALL_ANIMALS, ALL_CATEGORIES, CATEGORY_LABELS, districtLabel, normalizeDistrict } from "@/lib/labels";
import { getActivePet } from "@/lib/pets/store";
import { sharedNumbers } from "@/lib/phone";
import { printedCount } from "@/lib/places/paging";
import { mergePlaceLayers } from "@/lib/places/publish";
import { getPlaces, hydratePublishedPlaces } from "@/lib/store";
import { cityById, KYIV, KYIV_ID, nearestCity, STAGE_NOTES } from "@/lib/cities";
import { useCityPlaces, useSelectedCity } from "@/lib/cities/selection";
import { OpenDataCredit } from "./OpenDataCredit";
import type {
  AnimalType,
  FilterState,
  PetProfile,
  Place,
  PlaceCategory,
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

/**
 * How many records the list prints at once (1.63). Kyiv alone has over eight
 * hundred: printed whole, the list was 300 000 px tall on a phone, and nobody
 * could reach what stands under it.
 */
const PAGE_SIZE = 20;
const URGENT_PAGE_SIZE = 40;
const plural = new Intl.PluralRules("uk");
function clinicsLabel(n: number) {
  const form = plural.select(n);
  return `${n} ${form === "one" ? "клініка" : form === "few" ? "клініки" : "клінік"}`;
}

const SORT_KEYS: FilterState["sort"][] = ["distance", "pet_match", "open_now", "emergency", "verified", "recent", "rating"];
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

function normalizeSearch(value: string) {
  return value.toLocaleLowerCase("uk").replace(/[’ʼ']/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function NearbyClient({ googleEnabled = false }: { googleEnabled?: boolean } = {}) {
  const params = useSearchParams();
  const geo = useGeo();
  // 1.60: the city comes from the link, else from the reader's earlier choice, else Kyiv.
  const [storedCity, chooseCity] = useSelectedCity();
  const city = cityById(params.get("city")) ?? storedCity ?? KYIV;
  const isKyiv = city.id === KYIV_ID;
  // 1.61: every city's open-data records ship with the site; in Kyiv they stand beside the checked set.
  const cityFeed = useCityPlaces(city.id);
  const urgentIntent = params.get("intent") === "urgent";
  const allUrgentClinics = urgentIntent && params.get("clinics") === "all";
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
  const origin = params.get("area") === "city" ? null : geo.coords;
  const liveOrigin = origin && geo.status === "granted" ? origin : null;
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
  const here = liveOrigin ? nearestCity(liveOrigin) : null;
  const elsewhere = here && here.city.id !== city.id && !params.get("city") ? here.city : null;
  const filters = useMemo(() => {
    const seeded = seedFilters(params);
    if (allUrgentClinics) return { ...seeded, category: "veterinary_clinic" as const, emergency: false };
    // An explicitly requested emergency-only filter is never silently relaxed.
    return urgentIntent && !seeded.emergency && seeded.category !== "emergency_vet"
      ? { ...seeded, ...getUrgentSearchFilters(eligiblePlaces) } : seeded;
  }, [params, urgentIntent, allUrgentClinics, eligiblePlaces]);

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
  const result = useMemo(() => {
    const words = normalizeSearch(query).split(" ").filter(Boolean);
    const matching = words.length ? eligiblePlaces.filter((place) => {
      const text = normalizeSearch([place.name, place.address, CATEGORY_LABELS[place.category],
        place.district && districtLabel(place.district), ...place.services].filter(Boolean).join(" "));
      return words.every((word) => text.includes(word));
    }) : eligiblePlaces;
    return getRecommendedPlaces(matching, origin, { pet, filters, urgentIntent, exactRadius: true });
  }, [query, eligiblePlaces, origin, pet, filters, urgentIntent]);

  const emergencyMode = urgentIntent || filters.emergency || filters.category === "emergency_vet";
  const selectedIndex = result.places.findIndex((p) => p.id === selectedId);
  const selected = selectedIndex >= 0 ? result.places[selectedIndex] : undefined;
  // One page of records, more on request. A new search starts from its first
  // page; a record opened from a link or on the way back is always printed.
  const pageSize = emergencyMode ? URGENT_PAGE_SIZE : PAGE_SIZE;
  const listKey = `${city.id}|${query}|${JSON.stringify(filters)}`;
  const [printed, setPrinted] = useState({ key: listKey, count: pageSize });
  const limit = printedCount(printed.key === listKey ? printed.count : pageSize, selectedIndex, pageSize);
  const listed = result.places.slice(0, limit);
  const waiting = result.places.length - listed.length;
  const branches = useMemo(() => sharedNumbers(result.places), [result.places]);
  const confirmed = emergencyMode ? result.places.filter((p) => isPhoneConfirmedEmergency(p)).length : 0;
  const showingMap = view === "map" && (result.places.length > 0 || safetyOn && safety.enabled);
  const nextRadius = origin ? VALID_RADII.find((r) => r > filters.radius) : undefined;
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
    if ("category" in patch) changes.type = null;
    if ("category" in patch || "emergency" in patch) { changes.intent = null; changes.clinics = null; }
    replaceParams(changes);
  };
  const reset = () => {
    replaceParams({ category: null, type: null, animal: null, district: null, radius: null,
      openNow: null, verified: null, emergency: null, sort: null, q: null, intent: null, clinics: null, place: null });
  };

  const viewToggle = (
    <div role="group" aria-label="Вигляд результатів" className={styles.viewSwitch}>
          {(["list", "map"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => option === "list" && selected ? showInList() : setView(option)}
              className={styles.viewButton}>
              {option === "list" ? "Список" : "Карта"}
            </button>
          ))}
        </div>
  );

  const presentKinds = new Set(eligiblePlaces.map((p) => p.category));
  const categoryChips = (
    <div className={styles.categories} role="group" aria-label="Категорія">
      {QUICK_CATEGORIES.filter((c) => !c.rare || presentKinds.has(c.id as PlaceCategory) || filters.category === c.id).map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={filters.category === c.id}
          onClick={() => update({ category: c.id })}
          className={styles.categoryButton}
        >
          {c.label}
        </button>
      ))}
    </div>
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
            className="min-h-11 text-[.95rem] font-semibold underline underline-offset-4" onClick={() => setChooseOrigin(!chooseOrigin)}>
            {chooseOrigin ? "Згорнути" : "Місце пошуку"}
          </button>
        </div>
        {chooseOrigin && <div id="nearby-location-options" className="pb-2">
          <div className="mb-2 flex flex-wrap gap-2">
            <button type="button" disabled={geo.status === "prompting"} className="btn btn-ghost"
              onClick={() => { replaceParams({ area: null }); geo.request(); }}>
              Визначити моє місце
            </button>
            {origin && <button type="button" className="min-h-11 px-2 font-semibold underline underline-offset-4"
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

  const urgencyNote = emergencyMode && (
    <div className={styles.urgentNote}>
      {result.places.length > 0 && <h2>Дзвоніть підряд, доки не приймуть.</h2>}
      {result.places.length > 0 && <p>
        {confirmed === 0 ? "Невідкладний прийом жодна ще не підтвердила."
          : confirmed === result.places.length ? "Невідкладний прийом підтвердили дзвінком. Чи вільний лікар зараз, уточніть."
          : `Невідкладний прийом підтвердили дзвінком ${confirmed} із ${result.places.length}, вони позначені червоним.`}
      </p>}
      <CallScript pet={pet} compact />
      <a href="/offline" className={styles.offlineLink}>Телефони без мережі</a>
    </div>
  );
  const cityHref = `/cities?next=${encodeURIComponent(urgentIntent ? "/nearby?intent=urgent" : "/nearby")}`;
  // In an emergency the trigger names only what narrows the list; the city has its own link beside it.
  const triggerLabel = filters.district !== "all" ? districtLabel(filters.district) : origin ? "Біля вас" : emergencyMode ? clinicsLabel(result.places.length) : "Тварина, район, сортування";
  // Category and text sit in sight; "Ще фільтри" counts only what is behind it.
  // "Clinics only" comes with the urgent search itself: it is not a filter someone has set.
  const hiddenCount = filterCount - Number(filters.category !== DEFAULT_FILTERS.category)
    - (emergencyMode ? Number(urgentIntent && filters.emergency) : Number(Boolean(query)));

  return (
    <div className={styles.directory} data-urgent={emergencyMode || undefined}>
      <div className={styles.masthead}>
        <h1 className={styles.directoryTitle}>{urgentIntent ? "Термінова допомога" : "Місця поруч"}</h1>
        {viewToggle}
      </div>
      <div className={styles.cityBar}>
        <p>
          <span className={styles.cityName}>{city.name}</span>
          <span className={styles.cityNote}>{STAGE_NOTES[city.stage]}</span>
        </p>
        <Link href={cityHref} className={styles.cityChange}>Інше місто</Link>
      </div>
      {elsewhere && (
        <div className={styles.cityBar} role="status">
          <p><span className={styles.cityNote}>Схоже, ви {elsewhere.locative}. Показати заклади там?</span></p>
          <button type="button" className={styles.cityChange} onClick={() => { chooseCity(elsewhere.id); replaceParams({ city: elsewhere.id, place: null, district: null }); }}>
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
          <div className={styles.triggerRow}>
            {/* Phones in an emergency: the city and its change share one row with the filters. */}
            {emergencyMode && (
              <Link href={cityHref} className={styles.triggerCity}>
                <strong>{city.name}</strong> <span>Інше місто</span>
              </Link>
            )}
            <button ref={filterTrigger} type="button" aria-expanded={controlsOpen} aria-controls="atlas-filters"
              className={styles.filterTrigger} onClick={() => setControlsOpen(!controlsOpen)}>
              <span>{triggerLabel}{origin && `, ${filters.radius / 1000} км`}</span>
              <strong>{controlsOpen ? "Згорнути" : emergencyMode ? "Фільтри" : "Ще фільтри"}{hiddenCount > 0 && ` (${hiddenCount})`}</strong>
            </button>
          </div>
          <div id="atlas-filters" className={styles.controlSheet} data-open={controlsOpen}
            onKeyDown={(event) => { if (event.key === "Escape") closeFilters(); }}>
            {emergencyMode && searchForm}
            {emergencyMode && categoryChips}
            {moreControls}
            <button type="button" className={styles.applyFilters} onClick={closeFilters}>Показати результати ({result.places.length})</button>
          </div>
        </aside>
        <div className={styles.resultArea}>
          <div className={styles.resultCount}>
            <p role="status" aria-live="polite" aria-atomic="true" className="font-semibold text-ink">
              {emergencyMode ? clinicsLabel(result.places.length) : <>Знайдено: <span className="tabular-nums">{result.places.length}</span></>}
            </p>
            {origin && <span className="text-sm text-ink/75">Радіус {result.appliedRadius / 1000} км</span>}
            <SavedPlacesLink />
          </div>

          {!isKyiv && cityFeed.state === "loading" && <p role="status" className="mb-3 text-sm text-ink/75">Завантажуємо заклади {city.locative}…</p>}
          {!isKyiv && cityFeed.state === "error" && (
            <div role="alert" className="mb-3 border-y border-ink py-3 leading-6">
              <p className="font-display text-2xl font-bold leading-tight text-ink">Не вдалося завантажити заклади {city.locative}</p>
              <p className="mt-1">Схоже, зв’язок перервався. Якщо тварині погано, телефонуйте у найближчу ветклініку, яку знаєте, або спробуйте ще раз.</p>
              <div className="mt-1 flex flex-wrap gap-x-5">
                <button type="button" className="min-h-11 font-semibold underline underline-offset-4" onClick={() => window.location.reload()}>Спробувати ще раз</button>
                {/* A plain search in the reader's own maps app: not our data, so not our claim — but a way forward when every minute counts. */}
                <a className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`ветклініка ${city.name}`)}`} target="_blank" rel="noopener noreferrer">Шукати ветклініки в Картах</a>
              </div>
            </div>
          )}
          {isKyiv && urgentIntent && <YourClinics places={eligiblePlaces} />}

          {result.expandedFrom && (
            <p className="mb-3 leading-6">
              У межах {result.expandedFrom / 1000} км нічого немає. Показуємо
              найближчі в межах {result.appliedRadius / 1000} км.
            </p>
          )}

          {origin && result.places.length > 0 && result.places.length <= 2 && result.appliedRadius < 10000 && (
            <div className="mb-3 flex flex-wrap items-center gap-x-4 leading-6">
              <p>У цьому радіусі мало закладів.</p>
              {nextRadius && <button type="button" onClick={() => update({ radius: nextRadius })} className="min-h-11 font-semibold underline underline-offset-4">Шукати до {nextRadius / 1000} км</button>}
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
          ) : result.places.length === 0 ? (
            <div className={styles.emptyResults}>
              {nextRadius ? (
                <>
                  <p className={styles.emptyTitle}>У межах {filters.radius / 1000} км збігів немає</p>
                  <p>Збільште відстань. Категорія й інші умови залишаться без змін.</p>
                  <button type="button" onClick={() => update({ radius: nextRadius })} className="btn btn-brand mt-3">Шукати до {nextRadius / 1000} км</button>
                </>
              ) : emergencyMode ? (
                <>
                  <p>{!urgentIntent ? EMERGENCY_EMPTY_STATE : isKyiv
                    ? `За цими умовами клінік не знайдено. Перегляньте всі ветклініки ${city.locative} та уточніть прийом телефоном.`
                    : `Терміновий прийом ${city.locative} ми ще не перевіряли. Перегляньте всі ветклініки з відкритої мапи й уточніть прийом телефоном.`}</p>
                  <Link href={`${urgentIntent ? "/nearby?intent=urgent&clinics=all&area=city" : "/nearby?category=veterinary_clinic&area=city"}${isKyiv ? "" : `&city=${city.id}`}`} className="btn btn-brand mt-3">Показати всі ветклініки</Link>
                </>
              ) : filters.category === "shelter" && !allPlaces.some((p) => p.category === "shelter" && isSearchablePublicPlace(p)) ? (
                <>
                  <p className={styles.emptyTitle}>Перевірених притулків у базі поки немає</p>
                  <p>
                    Ми додаємо притулок лише після перевірки контактів, тому не показуємо
                    непідтверджені адреси. Ось що можна зробити зараз:
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link href="/care/adoption" className="btn btn-brand">Притулки: як взяти тварину</Link>
                    <Link href="/lost-found" className="btn btn-ghost">Знайшли тварину?</Link>
                    <Link href="/add-place" className="btn btn-ghost">Додати притулок</Link>
                  </div>
                </>
              ) : (
                <>
                  <p className={styles.emptyTitle}>За цими фільтрами нічого не знайдено</p>
                  <p>Спробуйте іншу назву, вулицю або категорію.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" className="btn btn-brand" onClick={() => {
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
            {emergencyMode && <CallChain places={result.places} />}
            <ul className={styles.records}>
              {listed.map((p) => (
                <li key={p.id} id={`record-${p.id}`} tabIndex={-1} className={styles.recordAnchor}
                  data-selected={p.id === selectedId || undefined} onClickCapture={(e) => markBeforeDetail(p.id, e.target)}>
                  {emergencyMode && p.phone ? (
                    <UrgentRecord
                      place={{ ...p, phone: p.phone }}
                      publicSlug={profileSlugs.get(p.id) ?? null}
                      origin={liveOrigin}
                      alert={alertNow}
                      activePet={pet}
                      branches={branches.get(p.phone)}
                      onLocate={() => selectOnMap(p.id)}
                    />
                  ) : (
                    <PlaceCard
                      place={p}
                      publicSlug={profileSlugs.get(p.id) ?? null}
                      origin={liveOrigin}
                      emergencyMode={emergencyMode}
                      petAnimal={pet?.animalType}
                      activePetId={pet?.id}
                      activePet={pet}
                      alert={alertNow}
                      onLocate={() => selectOnMap(p.id)}
                    />
                  )}
                </li>
              ))}
            </ul>
            {waiting > 0 && (
              <div className={styles.nextPage}>
                <button type="button" onClick={() => setPrinted({ key: listKey, count: limit + pageSize })}>Показати ще {Math.min(pageSize, waiting)}</button>
                <p role="status">Показано {listed.length} із {result.places.length}</p>
              </div>
            )}
            </>
          )}

          {/* 1.62: more from Google, live and apart — only beside a list, never on our maps. */}
          {!showingMap && (isKyiv || cityFeed.state !== "loading") && (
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

    </div>
  );
}
