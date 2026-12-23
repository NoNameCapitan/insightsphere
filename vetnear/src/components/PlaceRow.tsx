"use client";
// A place in one line (1.69): who, where, how far, how sure we are — and the
// phone under the thumb. Everything else unfolds from the same row. A native
// <details>, so it opens without JavaScript and the browser's own search on
// the page reaches inside it.
import { Fragment, useEffect, useState, type ComponentProps } from "react";
import { AtlasActionIcon } from "./AtlasRecordArt";
import { AtlasGlyph } from "./icons/AtlasGlyphs";
import { glyphOf } from "./icons/ServiceIcons";
import { CallMark } from "./CallChain";
import { PlaceCard } from "./PlaceCard";
import { ToneIcon } from "./RecordEvidenceLine";
import { kindLook } from "./kinds/kindLook";
import kinds from "./kinds/kinds.module.css";
import { careIntake } from "@/lib/care/places";
import { track } from "@/lib/analytics";
import { shouldLabelAsPromoted } from "@/lib/places/tier";
import { checkedWithin, FRESH_WINDOW_DAYS, trustStatus } from "@/lib/data/freshness";
import { isHoliday } from "@/lib/dayMoment";
import { formatDistance, scheduledSession } from "@/lib/distance";
import { feedback } from "@/lib/feedback";
import { CATEGORY_LABELS, districtLabel } from "@/lib/labels";
import { reportLead } from "@/lib/leads/report";
import { googleMapsRoute } from "@/lib/maps";
import { displayPhone } from "@/lib/places/phone";
import { useTravelMode } from "@/lib/route/travelMode";
import { formatTravel, travelMinutes } from "@/lib/route/eta";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import { availabilityDuringAlert } from "@/lib/safety/placeAvailability";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";
import { plural } from "@/lib/text/plural";
import { useMinuteClock } from "@/hooks/useMinuteClock";
import type { Place, PlaceWithDistance } from "@/lib/types";
import s from "./PlaceRow.module.css";

/** The one line on trust, with its source said out loud before anything is tapped. */
export function rowTrust(place: Place, now = new Date()): { tone: "good" | "source" | "stale"; text: string } {
  const status = trustStatus(place, now);
  if (status.method === "open_map") return { tone: "stale", text: "Відкрита мапа, не перевірено" };
  if (status.tone === "call") return { tone: "good", text: `Перевірено дзвінком ${status.checked}` };
  if (status.tone === "source") return { tone: checkedWithin(place, FRESH_WINDOW_DAYS, now) ? "good" : "source", text: `За джерелом ${status.checked ?? ""}`.trim() };
  return { tone: "stale", text: status.checked ? `Перевірка застаріла: ${status.checked}` : "Потребує перевірки" };
}

/** «А-Вет» stays one word: a short hyphenated name never breaks at its hyphen. */
const unbroken = (name: string) => name.split(" ").map((word, i) => <Fragment key={i}>{i > 0 && " "}{word.includes("-") && word.length <= 14 ? <span className={s.whole}>{word}</span> : word}</Fragment>);

export function PlaceRow({ others = [], mixed = false, startOpen = false, ...card }: ComponentProps<typeof PlaceCard> & {
  /** Records of the same name, folded into this row. */
  others?: PlaceWithDistance[];
  /** Several kinds in one list: each row then carries the mark of its own. */
  mixed?: boolean;
  startOpen?: boolean;
}) {
  const { place, publicSlug = place.slug, origin, emergencyMode = false, alert } = card;
  const [open, setOpen] = useState(startOpen);
  const [used, setUsed] = useState(startOpen);
  useEffect(() => { if (startOpen) { setOpen(true); setUsed(true); } }, [startOpen]);
  const clock = useMinuteClock();
  const [mode] = useTravelMode();
  const trust = rowTrust(place, clock ?? undefined);
  const tone = trustStatus(place, clock ?? undefined).tone;
  const closed = availabilityDuringAlert(place, alert ?? null) === "closed";
  const routable = supportsPublicRoute(place) && !closed;
  const promoted = shouldLabelAsPromoted(place, { emergency: emergencyMode });
  const far = place.distanceMeters != null && supportsPublicRoute(place) ? place.distanceMeters : null;
  const eta = far != null ? formatTravel(travelMinutes(far, mode, clock), mode) : null;
  const street = place.address?.trim();
  const where = [street, far == null && place.district ? districtLabel(place.district) : null].filter(Boolean).join(", ");
  // Shelters: the answer that decides the trip stands on the folded row (1.70).
  const intake = place.care ? careIntake(place) : null;
  const until = clock && place.workingHours.length ? scheduledSession(place.workingHours, clock).closesAt : null;
  return <article className={s.row} data-cat={place.category} data-open={open || undefined}>
    <details open={open} onToggle={(e) => { const now = e.currentTarget.open; setOpen(now); if (now) setUsed(true); }}>
      <summary className={s.head}>
        {mixed && <span className={`${kinds.set} ${s.mark}`} data-prop={kindLook(place.category).prop} title={CATEGORY_LABELS[place.category]}><AtlasGlyph name={glyphOf(place.category)} /><span className="sr-only">{CATEGORY_LABELS[place.category]}. </span></span>}
        <span className={s.text}>
          <h2 className={s.name}>{unbroken(place.name)}</h2>
          {far != null && <span className={s.far}><strong>{formatDistance(far)}</strong>{eta && <> {eta}</>}</span>}
          {where && <span className={s.where}>{where}</span>}
          <span className={s.state} data-tone={closed ? "stale" : trust.tone}><span className={s.trust}>{!closed && <ToneIcon tone={tone} />}{closed ? "Зачинено через червону загрозу" : trust.text}</span>{!closed && !emergencyMode && until && <span className={s.until}>{clock && isHoliday(clock) ? "За звичайним графіком" : "За графіком"} до {until}</span>}</span>
          {intake && <span className={s.where} data-intake={intake.state}>{intake.label}</span>}
          {others.length > 0 && <span className={s.more}>Ще {others.length} {plural(others.length, "адреса", "адреси", "адрес")} з такою назвою</span>}
          {promoted && <span className={s.where}>Платне просування</span>}
        </span>
        <svg className={s.turn} viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </summary>
      {/* The body is in the page from the start for search and for readers without scripts; its live parts wake on first opening. */}
      <div className={s.body}>
        <PlaceCard {...card} embedded quiet={!used} />
        {others.length > 0 && <div className={s.others}>
          <h3>Інші адреси з такою назвою</h3>
          <ul>{others.map((o) => <li key={o.id}>
            <span><strong>{o.address || (o.district ? districtLabel(o.district) : "Адресу не вказано")}</strong><small>{rowTrust(o, clock ?? undefined).text}</small></span>
            {o.phone ? <a href={`tel:${o.phone}`} data-call-place={o.id} data-call-name={o.name} aria-label={`Зателефонувати: ${o.name}, ${o.address ?? ""}`} onClick={() => { track("call_clicked", { placeId: o.id }); feedback.call(o.name, o.phone!); }}>{displayPhone(o.phone)}</a>
              : supportsPublicRoute(o) && <a href={googleMapsRoute(o, origin, mode)} {...EXTERNAL_LINK_PROPS}>Маршрут</a>}
          </li>)}</ul>
        </div>}
      </div>
    </details>
    {place.phone ? <a className={s.call} data-key="enamel" href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name}
      aria-label={`Зателефонувати у ${place.name}, ${displayPhone(place.phone)}`}
      onClick={() => {
        track("call_clicked", { placeId: place.id });
        if (publicSlug) reportLead(place.id, "call");
        if (!emergencyMode) feedback.call(place.name, place.phone!);
      }}><AtlasActionIcon name="phone" /><span className={s.number} aria-hidden="true">{displayPhone(place.phone)}</span></a>
      : routable && <a className={s.call} data-key="paper" data-kind="route" href={googleMapsRoute(place, origin, mode)} {...EXTERNAL_LINK_PROPS} aria-label={`Маршрут до ${place.name}`}
        onClick={() => { track("route_clicked", { placeId: place.id, mode }); if (publicSlug) reportLead(place.id, "route"); feedback.route(mode); }}><AtlasActionIcon name="route" /><span className={s.number} aria-hidden="true">Маршрут</span></a>}
    <div className={s.log}><CallMark placeId={place.id} /></div>
  </article>;
}
