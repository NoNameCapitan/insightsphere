"use client";

import Link from "next/link";
import { useState } from "react";
import { track } from "@/lib/analytics";
import { recordEvidence, supportsPublicRoute } from "@/lib/data/recordEvidence";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { isOpenMapRecord } from "@/lib/cities/osm";
import { formatDistance } from "@/lib/distance";
import { feedback } from "@/lib/feedback";
import { districtLabel } from "@/lib/labels";
import { reportLead } from "@/lib/leads/report";
import { googleMapsRoute } from "@/lib/maps";
import { useTravelMode } from "@/lib/route/travelMode";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import type { KyivAlertStatus } from "@/lib/safety/types";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Coordinates, PetProfile, PlaceWithDistance } from "@/lib/types";
import { CallMark } from "./CallChain";
import { CallTicket } from "./CallTicket";
import { FavoritePlaceButton } from "./FavoritePlaceButton";
import { PetCallPocket } from "./PetCallPocket";
import { EvidenceNotes } from "./PlaceEvidence";
import { PlaceVerdict } from "./PlaceVerdict";
import styles from "./UrgentRecord.module.css";

/**
 * One clinic on the urgent call sheet: whom to dial, where it is, and what we
 * can and cannot vouch for, before the tap. Everything else (how it was
 * checked, the clinic's page, the map, the owner's notes) waits one tap away,
 * so that several numbers fit on the first screen instead of one.
 */
export function UrgentRecord({ place, publicSlug, origin, alert, activePet, branches = 1, onLocate }: {
  place: PlaceWithDistance & { phone: string };
  publicSlug?: string | null;
  origin?: Coordinates | null;
  alert?: KyivAlertStatus | null;
  activePet?: PetProfile | null;
  /** How many places in this list share the number. */
  branches?: number;
  onLocate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [travelMode] = useTravelMode();
  const availability = availabilityDuringAlert(place, alert ?? null);
  const badAddress = !supportsPublicRoute(place);
  const routeBlocked = availability === "closed" || badAddress;
  const proof = recordEvidence(place);
  const website = safeUrl(place.website);
  const panelId = `urgent-more-${place.id}`;

  return (
    <article className={styles.record}>
      <CallTicket place={place} confirmed={isPhoneConfirmedEmergency(place)} onClick={() => {
        track("call_clicked", { placeId: place.id });
        if (publicSlug) reportLead(place.id, "call");
        feedback.call(place.name, place.phone);
      }} />
      <div className={styles.facts}>
        {/* The address opens the rest of what we know; it is the widest thing to aim at. */}
        <button type="button" className={styles.about} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
          {place.distanceMeters != null && !badAddress && <span className="distance-pill">{formatDistance(place.distanceMeters)}</span>}
          <span className={styles.where}>{[place.address, place.district && districtLabel(place.district)].filter(Boolean).join(", ") || "Про заклад"}</span>
          <svg className={styles.fold} viewBox="0 0 16 16" aria-hidden="true"><path d="m3 5.5 5 5 5-5" /></svg>
          <span className="sr-only">{open ? "Згорнути" : "Докладніше"}</span>
        </button>
        {routeBlocked ? (
          <span className={styles.route} aria-disabled="true" title={badAddress ? "Адресу не підтверджено у списку мережі" : "Комунальна клініка не працює під час червоної повітряної загрози"}>Без маршруту</span>
        ) : (
          <a className={styles.route} href={googleMapsRoute(place, origin, travelMode)} aria-label={`Маршрут до ${place.name}`} {...EXTERNAL_LINK_PROPS}
            onClick={() => {
              track("route_clicked", { placeId: place.id, mode: travelMode });
              if (publicSlug) reportLead(place.id, "route");
              feedback.route(travelMode);
            }}>Маршрут</a>
        )}
        <p className={styles.proof}>
          <PlaceVerdict place={place} availability={availability} urgent brief />{" "}
          {proof.checked ? <span>{proof.label} <time dateTime={proof.isoDay ?? undefined}>{proof.checked}</time></span>
            : proof.label === "Потребує перевірки" && <span>Запис потребує перевірки</span>}
        </p>
        {branches > 1 && <p className={styles.proof}>Спільний номер: {branches} {branches < 5 ? "філії" : "філій"} у списку</p>}
        <CallMark placeId={place.id} />
      </div>
      {open && (
        <div id={panelId} className={styles.more}>
          {isOpenMapRecord(place) && (
            <p>{place.dataWarning}{" "}
              {place.sourceUrl && <a href={place.sourceUrl} {...EXTERNAL_LINK_PROPS}>Запис на OpenStreetMap</a>}</p>
          )}
          {!isOpenMapRecord(place) && <EvidenceNotes place={place} />}
          {activePet && <PetCallPocket key={activePet.id} pet={activePet} />}
          <div className={styles.links}>
            {publicSlug && <Link href={`/place/${publicSlug}`} onClick={() => track("place_profile_opened", { placeId: place.id })}>Картка закладу</Link>}
            {onLocate && !routeBlocked && <button type="button" onClick={onLocate}>На карті</button>}
            {website && <a href={website} {...EXTERNAL_LINK_PROPS} onClick={() => {
              track("website_clicked", { placeId: place.id });
              if (publicSlug) reportLead(place.id, "website");
            }}>Сайт</a>}
            {!isOpenMapRecord(place) && <FavoritePlaceButton placeId={place.id} />}
          </div>
        </div>
      )}
    </article>
  );
}
