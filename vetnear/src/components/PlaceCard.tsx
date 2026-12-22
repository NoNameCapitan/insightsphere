"use client";

import Link from "next/link";
import { PlaceEvidence } from "./PlaceEvidence";
import { RecordEvidenceLine } from "./RecordEvidenceLine";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import { PlaceVerdict } from "./PlaceVerdict";
import { PetCallPocket } from "./PetCallPocket";
import { CallMark } from "./CallChain";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { displayPhone } from "@/lib/places/phone";
import { AtlasActionIcon, ServiceEngraving } from "./AtlasRecordArt";
import styles from "./AtlasDirectory.module.css";
import { track } from "@/lib/analytics";
import { reportLead } from "@/lib/leads/report";
import { shouldLabelAsPromoted } from "@/lib/places/tier";
import { formatDistance } from "@/lib/distance";
import { ANIMAL_LABELS, CATEGORY_LABELS, districtLabel } from "@/lib/labels";
import { googleMapsRoute } from "@/lib/maps";
import { feedback } from "@/lib/feedback";
import { useTravelMode } from "@/lib/route/travelMode";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import type { KyivAlertStatus } from "@/lib/safety/types";
import type { AnimalType, Coordinates, PetProfile, PlaceWithDistance } from "@/lib/types";
import { SocialRow } from "@/components/SocialRow";
import { FavoritePlaceButton } from "@/components/FavoritePlaceButton";
import { isOpenMapRecord } from "@/lib/cities/osm";

// Re-export for older imports.
export { googleMapsRoute };

/** Keep the search result compact. The full service list is on the place page. */
const VISIBLE_SERVICES = 3;

export function PlaceCard({
  place,
  publicSlug = place.slug,
  origin,
  emergencyMode = false,
  petAnimal,
  activePetId,
  activePet,
  onLocate,
  alert,
}: {
  place: PlaceWithDistance;
  /** Null for browser-only places, which have no canonical public profile. */
  publicSlug?: string | null;
  origin?: Coordinates | null;
  emergencyMode?: boolean;
  petAnimal?: AnimalType;
  activePetId?: string;
  activePet?: PetProfile | null;
  onLocate?: () => void;
  alert?: KyivAlertStatus | null;
}) {
  const suitsPet = petAnimal ? place.animalTypes.includes(petAnimal) : false;
  const showCallPocket = activePet && place.phone && ["veterinary_clinic", "emergency_vet"].includes(place.category);
  // Paid placement is always disclosed, and never shown in emergency mode
  // (where the boost is switched off anyway — see lib/places/tier.ts).
  const promoted = shouldLabelAsPromoted(place, { emergency: emergencyMode });
  const [travelMode] = useTravelMode();
  const website = safeUrl(place.website);
  const isEmergency = isPhoneConfirmedEmergency(place);
  const meta = [
    CATEGORY_LABELS[place.category],
    place.district ? districtLabel(place.district) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const alertAvailability = availabilityDuringAlert(place, alert ?? null);
  const badAddress = !supportsPublicRoute(place);
  const routeBlocked = alertAvailability === "closed" || badAddress;
  const openMap = isOpenMapRecord(place);

  return (
    <article
      className={styles.record}
      data-cat={place.category}
      data-urgent={emergencyMode && isEmergency || undefined}
    >
      <div className={styles.recordHeader}>
        <div className={styles.recordEngraving}>
          <ServiceEngraving category={place.category} />
        </div>
        <div className={styles.recordIdentity}>
          <p className={styles.meta}>{meta}{promoted && <span title="Просування оплачене й не впливає на перевірку прийому."> · Платне просування</span>}</p>
          <h2 className={styles.recordName}>
            {publicSlug ? (
              <Link href={`/place/${publicSlug}`}
                onClick={() => track("place_profile_opened", { placeId: place.id })}>
                {place.name}
              </Link>
            ) : place.name}
          </h2>
          {place.address && <p className={styles.street}>{place.address}</p>}
        </div>
        {!openMap && <FavoritePlaceButton placeId={place.id} />}
      </div>

      {/* One scannable row: distance first, then live status and data trust. */}
      <div className={styles.statusRow}>
        {place.distanceMeters != null && !badAddress && (
          <span className="distance-pill">{formatDistance(place.distanceMeters)}</span>
        )}
        <PlaceVerdict place={place} availability={alertAvailability} urgent={emergencyMode} />
      </div>

      <RecordEvidenceLine place={place} />
      <CallMark placeId={place.id} />
      <div className={styles.recordActions}>
        {place.phone && <a
          href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name}
          aria-label={`Зателефонувати у ${place.name}${emergencyMode ? ", " + place.phone : ""}`}
          onClick={() => {
            track("call_clicked", { placeId: place.id });
            if (publicSlug) reportLead(place.id, "call");
            if (!emergencyMode) feedback.call(place.name, place.phone!);
          }}
          className="btn btn-brand min-h-11 min-w-0 px-1.5 py-2 text-[13px] sm:text-sm"
        >
          <AtlasActionIcon name="phone" />
          {emergencyMode ? <span className={styles.dialNumber}>{displayPhone(place.phone)}</span> : "Зателефонувати"}
        </a>}
        {routeBlocked ? (
          <span
            aria-disabled="true"
            title={badAddress ? "Адресу не підтверджено у списку мережі" : "Комунальна клініка не працює під час червоної повітряної загрози"}
            className="btn cursor-not-allowed bg-ink/5 px-3 py-2.5 text-[13px] text-ink/40 sm:text-sm"
          >
            Маршрут недоступний
          </span>
        ) : (
          <a
            href={googleMapsRoute(place, origin, travelMode)}
            aria-label={`Маршрут до ${place.name}`}
            {...EXTERNAL_LINK_PROPS}
            onClick={() => {
              track("route_clicked", { placeId: place.id, mode: travelMode });
              if (publicSlug) reportLead(place.id, "route");
              feedback.route(travelMode);
            }}
            className={`btn min-h-11 min-w-0 px-1.5 py-2 text-[13px] sm:text-sm ${place.phone ? "btn-ghost" : "btn-brand"}`}
          >
            <AtlasActionIcon name="route" />
            Маршрут
          </a>
        )}
      </div>

      <div className={styles.statusRow}>
        {suitsPet && (
          <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
            Для вашого виду тварини
          </span>
        )}
      </div>
      <PlaceEvidence place={place} />
      {!emergencyMode && place.services.length > 0 && (
        <p className="mt-2 text-sm leading-5 text-ink/70">
          {place.services.slice(0, VISIBLE_SERVICES).join(" · ")}
        </p>
      )}

      {activePet && showCallPocket && <PetCallPocket key={activePet.id} pet={activePet} />}

      <div className={styles.recordLinks}>
        {openMap ? (
          <details className="w-full">
            <summary className="min-h-11 cursor-pointer content-center py-2 font-semibold text-brand hover:underline">
              Звідки цей запис
            </summary>
            <div className="space-y-2 pb-3 leading-6 text-ink/80">
              <p>{place.dataWarning}</p>
              {place.openingHoursText && <p><strong>Години на мапі</strong> <span className="tabular-nums">{place.openingHoursText}</span> <span className="text-ink/65">(не перевірено, тому не показуємо «відчинено зараз»)</span></p>}
              {!place.phone && <p>Телефону на мапі немає. Перевірте сайт закладу або зателефонуйте в іншу ветклініку поруч.</p>}
              {place.sourceUrl && <p><a href={place.sourceUrl} {...EXTERNAL_LINK_PROPS} className="text-brand underline underline-offset-2">Запис на OpenStreetMap</a> · можна виправити самостійно</p>}
            </div>
          </details>
        ) : publicSlug ? (
          <Link href={`/place/${publicSlug}`} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
            Деталі
          </Link>
        ) : (
          <details className="w-full">
            <summary className="min-h-11 cursor-pointer content-center py-2 font-semibold text-brand hover:underline">
              Деталі локального запису
            </summary>
            <div className="space-y-2 pb-3 leading-6 text-ink/80">
              <p className="text-xs font-semibold text-ink/75">Запис збережено у цьому браузері.</p>
              {place.description && <p>{place.description}</p>}
              {place.phone && <p><strong>Телефон</strong> {place.phone}</p>}
              {place.email && <p><a href={`mailto:${place.email}`} className="break-all text-brand underline">{place.email}</a></p>}
              {place.services.length > 0 && <p><strong>Послуги</strong> {place.services.join(" · ")}</p>}
              {place.animalTypes.length > 0 && <p><strong>Тварини</strong> {place.animalTypes.map((a) => ANIMAL_LABELS[a]).join(" · ")}</p>}
              {!place.isOpen24_7 && place.workingHours.length > 0 && (
                <ul aria-label="Графік роботи" className="text-sm tabular-nums">
                  {place.workingHours.map((hours) => <li key={hours.day}>
                    {["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"][hours.day]} · {hours.closed ? "Зачинено" : `${hours.open}–${hours.close}`}
                  </li>)}
                </ul>
              )}
              <SocialRow links={place.socialLinks} />
            </div>
          </details>
        )}
        {activePetId && !showCallPocket && (
          <Link href={`/my-pets/${activePetId}`} className="font-medium text-ink/75 hover:text-brand hover:underline">
            До медкартки
          </Link>
        )}
        {onLocate && !routeBlocked && <button type="button" className={styles.locateRecord}
          aria-label={`На карті: ${place.name}`} onClick={onLocate}>
          <svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="10" cy="10" r="6"/><circle cx="10" cy="10" r="2"/><path d="M10 1v4m0 10v4M1 10h4m10 0h4"/></svg>
          На карті
        </button>}        {website && (
          <a
            href={website}
            {...EXTERNAL_LINK_PROPS}
            onClick={() => {
              track("website_clicked", { placeId: place.id });
              if (publicSlug) reportLead(place.id, "website");
            }}
            className="inline-flex min-h-11 items-center text-ink/70 hover:text-brand hover:underline"
          >
            Сайт закладу
          </a>
        )}
      </div>
    </article>
  );
}
