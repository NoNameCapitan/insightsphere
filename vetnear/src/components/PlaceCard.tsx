"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DataBadgeChip } from "@/components/DataBadge";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { TrustBadges } from "@/components/TrustBadges";
import { AtlasActionIcon, ServiceEngraving } from "./AtlasRecordArt";
import styles from "./AtlasDirectory.module.css";
import { track } from "@/lib/analytics";
import { reportLead } from "@/lib/leads/report";
import { shouldLabelAsPromoted } from "@/lib/places/tier";
import { formatDistance, getOpenNowStatus } from "@/lib/distance";
import { ANIMAL_LABELS, CATEGORY_LABELS, districtLabel } from "@/lib/labels";
import { googleMapsRoute } from "@/lib/maps";
import { feedback } from "@/lib/feedback";
import { useTravelMode } from "@/lib/route/travelMode";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import { computeBadges } from "@/lib/trust";
import { formatCheckDate } from "@/lib/data/quality";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import type { KyivAlertStatus } from "@/lib/safety/types";
import type { AnimalType, Coordinates, PlaceWithDistance } from "@/lib/types";
import { SocialRow } from "@/components/SocialRow";
import { FavoritePlaceButton } from "@/components/FavoritePlaceButton";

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
  alert,
}: {
  place: PlaceWithDistance;
  /** Null for browser-only places, which have no canonical public profile. */
  publicSlug?: string | null;
  origin?: Coordinates | null;
  emergencyMode?: boolean;
  petAnimal?: AnimalType;
  activePetId?: string;
  alert?: KyivAlertStatus | null;
}) {
  const suitsPet = petAnimal ? place.animalTypes.includes(petAnimal) : false;
  // Paid placement is always disclosed, and never shown in emergency mode
  // (where the boost is switched off anyway — see lib/places/tier.ts).
  const promoted = shouldLabelAsPromoted(place, { emergency: emergencyMode });
  // Compute open-now after mount to avoid hydration mismatch.
  const [open, setOpen] = useState<boolean | null>(null);
  const [travelMode] = useTravelMode();
  useEffect(() => setOpen(getOpenNowStatus(place)), [place]);

  const website = safeUrl(place.website);
  const isEmergency = isPhoneConfirmedEmergency(place);
  // Verification is communicated once, by the provenance badge (DataBadgeChip);
  // "open now" has its own live chip — so only the remaining signals stay here.
  const badges = computeBadges(place).filter((b) =>
    b === "data_outdated" || (b === "emergency" && place.emergencyAvailable),
  );
  const meta = [
    CATEGORY_LABELS[place.category],
    place.district ? districtLabel(place.district) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const alertAvailability = availabilityDuringAlert(place, alert ?? null);
  // Trust is visible: when the record was last checked, right next to how.
  const checkedOn = formatCheckDate(place.lastVerifiedAt);
  const routeBlocked = alertAvailability === "closed";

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
          <p className={styles.meta}>{meta}</p>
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
        <FavoritePlaceButton placeId={place.id} />
      </div>

      {/* One scannable row: distance first, then live status and data trust. */}
      <div className={styles.statusRow}>
        {place.distanceMeters != null && (
          <span className="distance-pill">{formatDistance(place.distanceMeters)}</span>
        )}
        {alertAvailability === "closed" && (
          <span className="rounded-full bg-emergency px-2 py-0.5 text-[11px] font-semibold text-white">
            Зачинено через червону загрозу
          </span>
        )}
        {alertAvailability === "call_first" && (
          <span className="rounded-full bg-amber/15 px-2 py-0.5 text-[11px] font-semibold text-amber">
            Під час тривоги — спочатку зателефонуйте
          </span>
        )}
        {open !== null && alertAvailability === "normal" && (
          <span className={`status-pill ${open ? "status-pill--open" : "status-pill--closed"}`}>
            <span aria-hidden className="status-pill__dot" />
            {open ? "За графіком відкрито" : "За графіком зачинено"}
          </span>
        )}
        {!place.isOpen24_7 && !place.workingHours.length && (
          <span className="rounded-full bg-ink/5 px-2 py-0.5 text-[11px] text-ink/75">Графік не підтверджено</span>
        )}
        <DataBadgeChip place={place} />
        {checkedOn && <span className="text-[11px] tabular-nums text-ink/70">перевірка {checkedOn}</span>}
        {promoted && (
          <span
            title="Заклад оплатив просування. Це не впливає на перевірку даних і не діє в термінових запитах."
            className="rounded-full border border-ink/10 bg-ink/[0.04] px-2 py-0.5 text-[11px] font-medium text-ink/75"
          >
            Промо
          </span>
        )}
        <TrustBadges badges={badges} />
        {suitsPet && (
          <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
            Підходить вашому улюбленцю
          </span>
        )}
      </div>

      <div className={styles.recordActions}>
        {place.phone && <a
          href={`tel:${place.phone}`}
          aria-label={`Зателефонувати у ${place.name}`}
          onClick={() => {
            track("call_clicked", { placeId: place.id });
            if (publicSlug) reportLead(place.id, "call");
            feedback.call(place.name, place.phone!);
          }}
          className="btn btn-brand min-h-11 min-w-0 px-1.5 py-2 text-[13px] sm:text-sm"
        >
          <AtlasActionIcon name="phone" />
          Зателефонувати
        </a>}
        {routeBlocked ? (
          <span
            aria-disabled="true"
            title="Комунальна клініка не працює під час червоної повітряної загрози"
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

      {(place.openSourceCheck?.outcome === "not_found" || place.openSourceCheck?.outcome === "unconfirmed") && (
        <p className="mt-2 text-sm leading-5 text-amber">
          {place.openSourceCheck.outcome === "not_found"
            ? "Цієї адреси немає в офіційному списку мережі. Зателефонуйте, перш ніж їхати."
            : "Дані не підтверджено у відкритих джерелах. Зателефонуйте, перш ніж їхати."}
        </p>
      )}
      <AllDayHoursNote place={place} />
      {!emergencyMode && place.services.length > 0 && (
        <p className="mt-2 text-sm leading-5 text-ink/70">
          {place.services.slice(0, VISIBLE_SERVICES).join(" · ")}
        </p>
      )}

      {(place.nightDoctorOnSite || place.autonomousPower || place.oxygenBoxCount) && (
        <div className="mt-2 flex flex-wrap items-center gap-1.5" aria-label="Заявлені можливості закладу">
          <span className="text-xs text-ink/75">За даними закладу:</span>
          {place.nightDoctorOnSite && (
            <span className="rounded-full border border-brand-100 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
              Лікар вночі
            </span>
          )}
          {place.autonomousPower && (
            <span className="rounded-full border border-brand-100 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
              Автономне живлення
            </span>
          )}
          {Boolean(place.oxygenBoxCount) && (
            <span className="rounded-full border border-brand-100 bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700">
              Кисневі бокси: {place.oxygenBoxCount}
            </span>
          )}
        </div>
      )}

      <div className={styles.recordLinks}>
        {publicSlug ? (
          <Link href={`/place/${publicSlug}`} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
            Деталі закладу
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
        {activePetId && (
          <Link href={`/my-pets/${activePetId}`} className="font-medium text-ink/75 hover:text-brand hover:underline">
            До медкартки
          </Link>
        )}
        {website && (
          <a
            href={website}
            {...EXTERNAL_LINK_PROPS}
            onClick={() => {
              track("website_clicked", { placeId: place.id });
              if (publicSlug) reportLead(place.id, "website");
            }}
            className="inline-flex min-h-11 items-center text-ink/70 hover:text-brand hover:underline"
          >
            Відкрити сайт
          </a>
        )}
      </div>
    </article>
  );
}
