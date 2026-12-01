"use client";

import { SavedPlacesLink } from "@/components/SavedPlacesLink";
import styles from "./AtlasDirectory.module.css";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useGeolocation as useGeo } from "@/hooks/useGeolocation";
import { CallScript } from "@/components/CallScript";
import { TravelModeSwitch } from "@/components/TravelModeSwitch";
import { YourClinics } from "@/components/YourClinics";
import { ActivePetSelector } from "@/components/ActivePetSelector";
import { FiltersBar } from "@/components/Filters";
import { GeoFallback } from "@/components/GeoFallback";
import { Disclaimer } from "@/components/JsonLd";
import { PlaceCard } from "@/components/PlaceCard";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import { EMERGENCY_EMPTY_STATE, getUrgentSearchFilters } from "@/lib/data/verification";
import { RadiusSelector } from "@/components/RadiusSelector";
import { SafetyControls, useSafetyOverlay } from "@/components/SafetyOverlay";
import { NearestShelterButton } from "@/components/NearestShelterButton";
import { track } from "@/lib/analytics";
import { DEFAULT_FILTERS, getRecommendedPlaces } from "@/lib/geo/ranking";
import { t } from "@/lib/i18n";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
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
    return urgentIntent ? { ...seeded, ...getUrgentSearchFilters(eligiblePlaces) } : seeded;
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
    return getRecommendedPlaces(matching, origin, { pet, filters, urgentIntent });
  }, [query, eligiblePlaces, origin, pet, filters, urgentIntent]);

  const emergencyMode = urgentIntent || filters.emergency || filters.category === "emergency_vet";
  const update = (patch: Partial<FilterState>) => {
    const changes: Record<string, string | null> = {};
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
      openNow: null, verified: null, emergency: null, sort: null, q: null, intent: null, clinics: null });
  };

  const viewToggle = (
    <div role="group" aria-label="Вигляд результатів" className={styles.viewSwitch}>
          {(["list", "map"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={view === option} onClick={() => setView(option)}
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
          replaceParams({ q: typeof value === "string" ? value.trim() : null });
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
        <FiltersBar filters={filters} onChange={update} onReset={reset} />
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
    </div>
  );

  return (
    <div className={styles.directory} data-urgent={emergencyMode || undefined}>
      <div className={styles.masthead}>
        <h1 className={styles.directoryTitle}>{urgentIntent ? "Термінова допомога" : "Місця поруч"}</h1>
        {!emergencyMode && viewToggle}
      </div>
      {safety.active && urgencyNote}

      {/* Safety layer: first on screen during an alert, a quiet row at the
          bottom otherwise (see below). The logic itself is unchanged. */}
      {safety.active && (
        <div id="shelter" tabIndex={-1} className="mb-4 scroll-mt-24">
          <NearestShelterButton
            alert={safety.alert}
            onAlertStatus={safety.acceptAlert}
            onRefresh={safety.refreshAlert}
          />
          {emergencyMode ? (
            <details className="mt-1"><summary className="cursor-pointer py-2 text-sm font-semibold text-brand">Укриття на карті</summary>
              <SafetyControls safety={safety} onOpenMap={() => setView("map")} />
            </details>
          ) : <SafetyControls safety={safety} onOpenMap={() => setView("map")} />}
        </div>
      )}

      <div className={styles.columns}>
        <aside className={styles.searchRail} aria-label="Пошук і фільтри">
          {!safety.active && urgencyNote}
          {!emergencyMode && <h2 className={styles.railTitle}>Пошук і фільтри</h2>}
          {emergencyMode ? (
            <details className={styles.urgentFilters}>
              <summary className="min-h-11 cursor-pointer content-center py-2 text-sm font-semibold text-brand">Пошук, місце та фільтри</summary>
              <div className="space-y-3 pb-2">{viewToggle}{searchControls}</div>
            </details>
          ) : searchControls}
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
              <button type="button" onClick={() => update({ radius: 10000 })} className="shrink-0 text-sm font-semibold text-brand hover:underline">Показати до 10 км</button>
            </div>
          )}

          {view === "map" && (result.places.length > 0 || safety.active && safety.enabled) ? (
            <div className={styles.resultsMap}>
              <MapView
                places={result.places.filter((place) => availabilityDuringAlert(place, safety.alert) !== "closed")}
                center={origin ?? undefined}
                origin={liveOrigin}
                zoom={origin ? 13 : 11}
                shelters={safety.active && safety.enabled ? safety.shelters : []}
                selectedShelterId={safety.selectedShelterId}
                onSelectShelter={safety.setSelectedShelterId}
                alert={safety.alert}
                onAlertStatus={safety.acceptAlert}
              />
            </div>
          ) : result.places.length === 0 ? (
            <div className={styles.emptyResults}>
              {emergencyMode ? (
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
                    <Link href="/city/kyiv/shelters" className="btn btn-brand py-2 text-sm">Притулки Києва</Link>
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
                    <button
                      onClick={reset}
                      className="btn btn-brand py-2 text-sm"
                    >
                      Очистити пошук і фільтри
                    </button>
                    {origin && <button type="button" onClick={() => replaceParams({ area: "city" })}
                      className="btn btn-ghost py-2 text-sm">Шукати по всьому Києву</button>}
                  </div>
                </>
              )}
            </div>
          ) : (
            <ul className={styles.records}>
              {result.places.map((p) => (
                <li key={p.id}>
                  <PlaceCard
                    place={p}
                    publicSlug={profileSlugs.get(p.id) ?? null}
                    origin={liveOrigin}
                    emergencyMode={emergencyMode}
                    petAnimal={pet?.animalType}
                    activePetId={pet?.id}
                    alert={safety.alert}
                  />
                </li>
              ))}
            </ul>
          )}

        </div>
      </div>

      {/* Calm mode: the shelter action is one quiet row, out of the way. */}
      {!safety.active && (
        <div id="shelter" tabIndex={-1} className="mt-5 scroll-mt-24">
          <NearestShelterButton
            alert={safety.alert}
            onAlertStatus={safety.acceptAlert}
            onRefresh={safety.refreshAlert}
          />
          <SafetyControls safety={safety} onOpenMap={() => setView("map")} />
        </div>
      )}

      <Disclaimer text={t.disclaimer} className="mt-4" />

    </div>
  );
}
