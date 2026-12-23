"use client";

import { useEffect, useId, useRef, useState } from "react";
import { SocialRow } from "@/components/SocialRow";
import { track } from "@/lib/analytics";
import { reportLead } from "@/lib/leads/report";
import { googleMapsRoute } from "@/lib/maps";
import { feedback } from "@/lib/feedback";
import { useTravelMode } from "@/lib/route/travelMode";
import { TravelModeSwitch } from "@/components/TravelModeSwitch";
import { getActivePet, getActivePetId } from "@/lib/pets/store";
import { CallScript } from "@/components/CallScript";
import { PlaceVerdict } from "./PlaceVerdict";
import { createRequest } from "@/lib/requests/store";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { PetProfile, Place } from "@/lib/types";
import { displayPhone } from "@/lib/places/phone";
import { AtlasActionIcon } from "./AtlasRecordArt";
import styles from "./AtlasDirectory.module.css";
import { useKyivAlert } from "@/hooks/useKyivAlert";
import { availabilityDuringAlert, isAlertRelevantClinic } from "@/lib/safety/placeAvailability";
import { OFFICIAL_ALERT_MAP } from "@/lib/safety/client";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import type { KyivAlertStatus } from "@/lib/safety/types";

export function PlaceActions({ place }: { place: Place }) {
  return isAlertRelevantClinic(place) ? <ClinicActions place={place} /> : <Actions place={place} alert={null} />;
}

function ClinicActions({ place }: { place: Place }) {
  const { alert } = useKyivAlert();
  return <Actions place={place} alert={alert} />;
}

function Actions({ place, alert }: { place: Place; alert: KyivAlertStatus | null }) {
  const noteId = useId();
  const [travelMode] = useTravelMode();
  const isClinic = place.category === "veterinary_clinic" || place.category === "emergency_vet";
  const [pet, setPet] = useState<PetProfile | null>(null);
  useEffect(() => { if (isClinic) setPet(getActivePet()); }, [isClinic]);
  const onCall = () => {
    track("call_clicked", { placeId: place.id });
    reportLead(place.id, "call");
    if (place.phone) feedback.call(place.name, place.phone);
  };
  const onRoute = () => {
    track("route_clicked", { placeId: place.id, mode: travelMode });
    reportLead(place.id, "route");
    feedback.route(travelMode);
  };
  const quickActions = useRef<HTMLDivElement>(null);
  const [showDock, setShowDock] = useState(false);
  useEffect(() => {
    if (!quickActions.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setShowDock(!entry.isIntersecting && entry.boundingClientRect.top < 70);
    }, { rootMargin: "-70px 0px 0px" });
    observer.observe(quickActions.current);
    return () => observer.disconnect();
  }, []);
  const availability = availabilityDuringAlert(place, alert);
  const addressDisputed = !supportsPublicRoute(place);
  const blocked = availability === "closed" || addressDisputed;
  const unavailable = alert?.state === "unavailable";
  const note = addressDisputed ? "Адресу філії не підтверджено. Маршрут не показуємо; уточніть адресу через офіційний контакт мережі."
    : blocked ? "Комунальна клініка не приймає під час підтвердженої червоної загрози."
    : availability === "call_first" ? "Під час тривоги спочатку зателефонуйте: уточніть, чи приймає лікар і який вхід працює."
    : unavailable ? "Статус тривоги недоступний. Маршрут показує адресу закладу, а не підтверджує прийом." : null;
  const unknownAlert = unavailable && !blocked && availability !== "call_first";
  const website = safeUrl(place.website);
  const email = place.email;
  const [reqOpen, setReqOpen] = useState(false);
  const [reqDone, setReqDone] = useState(false);
  const [reqMsg, setReqMsg] = useState("");

  const submitRequest = () => {
    createRequest({
      petId: getActivePetId() ?? undefined,
      placeId: place.id,
      serviceType: place.category,
      message: reqMsg.trim() || undefined,
    });
    setReqDone(true);
    setReqOpen(false);
  };

  return (
    <div className={`${styles.profileActions} space-y-4`}>
      {/* Quick actions */}
      {(!note || unknownAlert) && <PlaceVerdict place={place} availability={availability} />}
      {note && !unknownAlert && <p id={noteId} role="status" className="rounded-2xl border border-brand-100 bg-brand-50 p-3 text-sm text-ink">{note}</p>}
      <div ref={quickActions} className={styles.quickActions}>
        {place.phone && <a
          href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name}
          onClick={onCall}
          className="btn btn-brand min-w-0 px-2 text-sm sm:text-base"
        >
          <AtlasActionIcon name="phone" />
          <span className="sr-only">Зателефонувати </span><span className={styles.dialNumber}>{displayPhone(place.phone)}</span>
        </a>}
        {blocked ? <span aria-disabled="true" aria-describedby={noteId} className="btn bg-ink/5 text-ink/75">Маршрут недоступний</span> : <a
          href={googleMapsRoute(place, null, travelMode)}
          aria-describedby={note ? noteId : undefined}
          {...EXTERNAL_LINK_PROPS}
          onClick={onRoute}
          className={place.phone ? "btn btn-ghost min-w-0 px-2 text-sm sm:text-base" : "btn btn-brand"}
        >
          <AtlasActionIcon name="route" />
          Маршрут
        </a>}
      </div>
      {!blocked && <TravelModeSwitch />}
      {isClinic && place.phone && <CallScript pet={pet} />}

      {(website || email) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          {website && (
            <a
              href={website}
              {...EXTERNAL_LINK_PROPS}
              onClick={() => {
                track("website_clicked", { placeId: place.id });
                reportLead(place.id, "website");
              }}
              className="font-medium text-brand hover:underline"
            >
              Відкрити сайт
            </a>
          )}
          {email && <a href={`mailto:${email}`} className="text-ink/75 hover:text-brand hover:underline">Написати email</a>}
        </div>
      )}

      <SocialRow links={place.socialLinks} placeId={place.id} />

      <div className="border-t border-brand-100 pt-2">
        {reqDone ? (
          <p role="status" className="text-sm text-brand">Нотатку збережено на вашому пристрої.</p>
        ) : reqOpen ? (
          <form className="space-y-2" onSubmit={(event) => { event.preventDefault(); submitRequest(); }}>
            <label className="block text-sm font-semibold text-ink">
              Нотатка перед дзвінком
              <textarea name="request" maxLength={2000}
                className="mt-1 w-full rounded-xl border border-brand-100 bg-surface px-3 py-2 text-base"
                rows={2} placeholder="Що потрібно уточнити у закладу?"
                value={reqMsg} onChange={(e) => setReqMsg(e.target.value)} />
            </label>
            <p className="text-xs text-ink/75">Зберігається на цьому пристрої. Для запису зверніться до закладу.</p>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-brand flex-1 py-2 text-sm">Зберегти нотатку</button>
              <button type="button" className="btn btn-ghost py-2 text-sm" onClick={() => setReqOpen(false)}>Скасувати</button>
            </div>
          </form>
        ) : (
          <button type="button" className="min-h-11 text-sm font-semibold text-brand hover:underline" onClick={() => setReqOpen(true)}>
            Додати нотатку перед дзвінком
          </button>
        )}
      </div>

      {/* «Не знаємо» arrives after the page: last, so no key moves under a finger (1.72). */}
      {unknownAlert && <p id={noteId} role="status" className="text-sm text-ink/80" style={{ marginBottom: ".9rem" }}>
        {note} <a href={OFFICIAL_ALERT_MAP} {...EXTERNAL_LINK_PROPS} className="font-semibold text-brand underline">Офіційна карта тривог</a>
      </p>}

      {/* Sticky bottom actions (mobile) */}
      <div hidden={!showDock} style={{ bottom: "var(--mobile-nav-height, calc(57px + env(safe-area-inset-bottom)))" }}
        className="fixed inset-x-0 z-30 border-t border-brand-100 bg-surface px-3 py-2 sm:hidden">
        <div className="mx-auto flex max-w-3xl gap-2">
          {place.phone && <a
            href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name}
            onClick={onCall}
            className="btn btn-brand min-h-11 min-w-0 flex-1 px-2 py-2.5 text-sm"
          >
            <AtlasActionIcon name="phone" />
            Зателефонувати
          </a>}
          {blocked ? <span aria-disabled="true" aria-describedby={noteId} className="btn flex-1 bg-ink/5 py-2.5 text-ink/75">Маршрут недоступний</span> : <a
            href={googleMapsRoute(place, null, travelMode)}
            aria-describedby={note ? noteId : undefined}
            {...EXTERNAL_LINK_PROPS}
            onClick={onRoute}
            className={`btn min-h-11 min-w-0 flex-1 px-2 py-2.5 text-sm ${place.phone ? "btn-ghost" : "btn-brand"}`}
          >
            <AtlasActionIcon name="route" />
            Маршрут
          </a>}
        </div>
      </div>
    </div>
  );
}
