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
import { CallChain } from "@/components/CallChain";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { EMERGENCY_EMPTY_STATE, getUrgentSearchFilters, hasPhoneConfirmedEmergency } from "@/lib/data/verification";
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
import { mergePlaceLayers } from "@/lib/places/publish";
import { getPlaces, hydratePublishedPlaces } from "@/lib/store";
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

/** One-tap category chips; everything else stays behind "Фільтри". */
const QUICK_CATEGORIES: { id: FilterState["category"]; label: string }[] = [
  { id: "all", label: "Усі" },
  { id: "veterinary_clinic", label: "Ветклініки" },
  { id: "vet_pharmacy", label: "Ветаптеки" },
  { id: "pet_store", label: "Зоомагазини" },
  { id: "grooming", label: "Грумінг" },
  { id: "pet_boarding", label: "Перетримка" },
  { id: "shelter", label: "Притулки" },
];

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

export function NearbyClient() {
  const params = useSearchParams();
  const geo = useGeo();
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
  const safety = useSafetyOverlay(liveOrigin);

  // Start from the deterministic seed dataset so server and client render the
  // same HTML, then merge localStorage additions (approved submissions, admin
  // edits) after mount — otherwise an approved local place causes a hydration
  // mismatch on this page.
  const [allPlaces, setAllPlaces] = useState<Place[]>(PLACES);
  const [publishedPlaces, setPublishedPlaces] = useState<Place[]>([]);
  const publicPlaces = useMemo(() => mergePlaceLayers(PLACES, publishedPlaces).filter(isSearchablePublicPlace), [publishedPlaces]);
  const profileSlugs = useMemo(() => new Map(publicPlaces.map((p) => [p.id, p.slug])), [publicPlaces]);
  const eligiblePlaces = useMemo(() => urgentIntent
    ? publicPlaces.filter((place) => availabilityDuringAlert(place, safety.alert) !== "closed")
    : allPlaces, [allPlaces, publicPlaces, safety.alert, urgentIntent]);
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
  }, [safety.active]);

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
  const selected = result.places.find((p) => p.id === selectedId);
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

  const searchControls = (
    <>
      <form role="search" aria-label="Пошук закладів Києва" className={styles.searchForm}
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("q");
          replaceParams({ q: typeof value === "string" ? value.trim() : null, place: null });
          closeFilters();
        }}>
        <input key={query} type="search" name="q" aria-label="Назва закладу, вулиця або район" autoComplete="off" enterKeyHint="search"
          placeholder="Назва закладу, вулиця або район" defaultValue={query}
          className="min-h-11 min-w-0 flex-1 rounded-xl bg-transparent px-2 text-base text-ink placeholder:text-ink/75 sm:px-3" />
        <button type="submit" className="btn btn-brand min-h-11 px-4 py-2 text-sm">Знайти</button>
      </form>

      <div className={styles.origin}>
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <p role="status" className="text-sm font-medium text-ink/75">
            {geo.status === "prompting" ? "Визначаємо місце…" : liveOrigin ? "Від вашого місця"
              : origin ? geo.status === "manual" ? "Від вибраної точки" : "Від збереженої точки" : "По всьому Києву"}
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
              onClick={() => { replaceParams({ area: "city" }); setChooseOrigin(false); }}>Шукати по всьому Києву</button>}
          </div>
          {(geo.status === "denied" || geo.status === "unavailable") &&
            <p role="status" className="mb-2 text-sm text-ink/75">Геолокація недоступна. Оберіть місце вручну або переглядайте заклади по всьому Києву.</p>}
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
        <FiltersBar filters={filters} onChange={update} onReset={reset} showEmergency={hasPhoneConfirmedEmergency(publicPlaces)} />
      </div>

      <div className={styles.categories} role="group" aria-label="Категорія">
        {QUICK_CATEGORIES.map((c) => (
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

      <div className="mt-2.5 empty:hidden">
        <ActivePetSelector onChange={setPet} hideWhenEmpty />
      </div>
      <TravelModeSwitch className="mt-3" />
    </>
  );

  const urgencyNote = emergencyMode && (
    <div className={styles.urgentNote}>
      <h2 className="font-semibold">Спочатку зателефонуйте у клініку.</h2>{" "}
      <p className="mt-1 text-sm leading-5">
        {urgentIntent && !filters.emergency ? "Прийом у звичайних ветклініках потребує підтвердження. " : ""}
        Перед виїздом уточніть, чи приймає лікар зараз.
      </p>
      <CallScript pet={pet} compact />
      <a href="/offline" className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4">Телефони за районами без карти</a>
    </div>
  );

  return (
    <div className={styles.directory} data-urgent={emergencyMode || undefined}>
      <div className={styles.masthead}>
        <h1 className={styles.directoryTitle}>{urgentIntent ? "Термінова допомога" : "Місця поруч"}</h1>
        {viewToggle}
      </div>
      {safety.active && urgencyNote}

      {/* Safety layer: first on screen during an alert, a quiet row at the
          bottom otherwise (see below). The logic itself is unchanged. */}
      {safety.active && (
        <div id="shelter" tabIndex={-1} className="mb-4 scroll-mt-24">
          <SafetyPanel safety={safety} onOpenMap={openShelterMap} onResume={resumeClinicView} />
        </div>
      )}

      <div className={styles.columns}>
        <aside className={styles.searchRail} aria-label="Пошук і фільтри">
          {!safety.active && urgencyNote}
          {!emergencyMode && <h2 className={styles.railTitle}>Пошук і фільтри</h2>}
          <button ref={filterTrigger} type="button" aria-expanded={controlsOpen} aria-controls="atlas-filters"
            className={styles.filterTrigger} onClick={() => setControlsOpen(!controlsOpen)}>
            <span>{filters.district !== "all" ? districtLabel(filters.district) : origin ? "Поруч" : "Київ"}{origin && ` · ${filters.radius / 1000} км`}</span>
            <strong>{controlsOpen ? "Згорнути" : "Фільтри"}{filterCount > 0 && ` (${filterCount})`}</strong>
          </button>
          <div id="atlas-filters" className={styles.controlSheet} data-open={controlsOpen}
            onKeyDown={(event) => { if (event.key === "Escape") closeFilters(); }}>
            {searchControls}
            <button type="button" className={styles.applyFilters} onClick={closeFilters}>Показати результати ({result.places.length})</button>
          </div>
        </aside>
        <div className={styles.resultArea}>
          <div className={styles.resultCount}>
            <p role="status" aria-live="polite" aria-atomic="true" className="font-semibold text-ink">
              Знайдено: <span className="tabular-nums">{result.places.length}</span>
              {filters.category !== "all" && ` · ${CATEGORY_LABELS[filters.category]}`}
            </p>
            {origin ? <span className="text-xs text-ink/70">Радіус {result.appliedRadius / 1000} км</span> : emergencyMode && <span className="text-xs text-ink/70">Київ</span>}
            <SavedPlacesLink />
          </div>

          {urgentIntent && <YourClinics places={eligiblePlaces} />}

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

          {view === "map" && (result.places.length > 0 || safety.active && safety.enabled) ? (
            <section id="directory-map" tabIndex={-1} aria-label="Місця на карті" className={styles.mapRegion}>
            {selected && supportsPublicRoute(selected) && availabilityDuringAlert(selected, safety.alert) !== "closed" && <div className={styles.mapCaption}
              onClickCapture={(e) => markBeforeDetail(selected.id, e.target)}>
              <div><small>Обране на карті</small><strong>{selected.name}</strong></div>
              <button type="button" onClick={showInList}>У списку</button>
              {profileSlugs.get(selected.id) && <Link href={`/place/${profileSlugs.get(selected.id)}`}>Картка закладу</Link>}
            </div>}
            <div className={styles.resultsMap}>
              <MapView
                places={result.places.filter((place) => availabilityDuringAlert(place, safety.alert) !== "closed")}
                center={origin ?? undefined}
                origin={liveOrigin}
                activeId={selected?.id}
                onSelect={(id) => { safety.setSelectedShelterId(null); replaceParams({ place: id }); }}
                zoom={origin ? 13 : 11}
                shelters={safety.active && safety.enabled ? safety.shelters : []}
                selectedShelterId={safety.selectedShelterId}
                onSelectShelter={safety.setSelectedShelterId}
                alert={safety.alert}
                onAlertStatus={safety.acceptAlert}
              />
            </div>
            </section>
          ) : result.places.length === 0 ? (
            <div className={styles.emptyResults}>
              {nextRadius ? (
                <>
                  <p className="font-display text-lg font-bold">У межах {filters.radius / 1000} км збігів немає</p>
                  <p className="mt-1 text-sm">Збільште відстань. Категорія й інші умови залишаться без змін.</p>
                  <button type="button" onClick={() => update({ radius: nextRadius })} className="btn btn-brand mt-3">Шукати до {nextRadius / 1000} км</button>
                </>
              ) : emergencyMode ? (
                <>
                  <p className="text-ink/75">{urgentIntent ? "За цими умовами клінік не знайдено. Перегляньте всі ветклініки Києва та уточніть прийом телефоном." : EMERGENCY_EMPTY_STATE}</p>
                  <Link href={urgentIntent ? "/nearby?intent=urgent&clinics=all&area=city" : "/nearby?category=veterinary_clinic&area=city"} className="btn btn-brand mt-3">Показати ветклініки Києва</Link>
                </>
              ) : filters.category === "shelter" && !allPlaces.some((p) => p.category === "shelter" && isSearchablePublicPlace(p)) ? (
                <>
                  <p className="font-display text-lg font-bold text-ink">
                    Перевірених притулків у базі поки немає
                  </p>
                  <p className="mx-auto mt-1 max-w-sm text-sm text-ink/75">
                    Ми додаємо притулок лише після перевірки контактів, тому не показуємо
                    непідтверджені адреси. Ось що можна зробити зараз:
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Link href="/care/adoption" className="btn btn-brand py-2 text-sm">Притулки: як взяти тварину</Link>
                    <Link href="/lost-found" className="btn btn-ghost py-2 text-sm">Знайшли тварину?</Link>
                    <Link href="/add-place" className="btn btn-ghost py-2 text-sm">Додати притулок</Link>
                  </div>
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
                    }}>{origin ? "Шукати по всьому Києву" : query ? "Прибрати текст запиту" : filters.district !== "all" ? "Переглянути всі райони" : "Змінити фільтри"}</button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <>
            {emergencyMode && <CallChain places={result.places} />}
            <ul className={styles.records}>
              {result.places.map((p) => (
                <li key={p.id} id={`record-${p.id}`} tabIndex={-1} className={styles.recordAnchor}
                  data-selected={p.id === selectedId || undefined} onClickCapture={(e) => markBeforeDetail(p.id, e.target)}>
                  <PlaceCard
                    place={p}
                    publicSlug={profileSlugs.get(p.id) ?? null}
                    origin={liveOrigin}
                    emergencyMode={emergencyMode}
                    petAnimal={pet?.animalType}
                    activePetId={pet?.id}
                    activePet={pet}
                    alert={safety.alert}
                  />
                  {supportsPublicRoute(p) && availabilityDuringAlert(p, safety.alert) !== "closed" && <button type="button" className={styles.locateRecord}
                    aria-label={`На карті: ${p.name}`} onClick={() => selectOnMap(p.id)}>
                    <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="2"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/></svg>
                    На карті
                  </button>}
                </li>
              ))}
            </ul>
            </>
          )}

        </div>
      </div>

      {/* Calm mode: the shelter action is one quiet row, out of the way. */}
      {!safety.active && (
        <div id="shelter" tabIndex={-1} className="mt-5 scroll-mt-24">
          <SafetyPanel safety={safety} onOpenMap={openShelterMap} onResume={resumeClinicView} />
        </div>
      )}

      <Disclaimer text={t.disclaimer} className="mt-4" />

    </div>
  );
}
