import { formatCheckDate } from "@/lib/data/quality";
import { recordedDay } from "@/lib/data/recordEvidence";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Place } from "@/lib/types";
import { AllDayHoursNote } from "./AllDayHoursNote";

/** What stands behind the record, in full. */
export function EvidenceNotes({ place }: { place: Place }) {
  const check = place.openSourceCheck;
  const deskDate = formatCheckDate(recordedDay(check?.checkedAt, new Date()));
  const source = safeUrl(check?.sourceUrl) || safeUrl(place.sourceUrl);
  const label = check?.sourceUrl ? "Відкрити джерело звірки" : place.sourceLabel || "Відкрити джерело";
  return (
    <div className="space-y-1.5 pb-2 leading-relaxed">
      {check && <p>Звірка відкритого джерела{deskDate ? `: ${deskDate}` : ", дата невідома"}. Це не перевірка прийому телефоном.</p>}
      {check?.note && <p>{check.note}</p>}
      {source ? <a href={source} {...EXTERNAL_LINK_PROPS} className="underline">{label}</a> : <p>{place.sourceLabel || "Посилання на джерело не вказано."}</p>}
      <AllDayHoursNote place={place} />
      {place.nightDoctorOnSite && <p>Наявність лікаря для нічного прийому уточнюйте перед виїздом.</p>}
      {place.autonomousPower && <p>У джерелі зазначено автономне живлення.</p>}
      {!!place.oxygenBoxCount && <p>Кисневі бокси за описом: {place.oxygenBoxCount}. Наявність уточнюйте телефоном.</p>}
    </div>
  );
}

export function PlaceEvidence({ place }: { place: Place }) {
  return <details className="min-w-0 text-sm text-ink/80">
    <summary className="min-h-11 cursor-pointer content-center py-2 font-semibold text-ink">Як перевірено</summary>
    <EvidenceNotes place={place} />
  </details>;
}
