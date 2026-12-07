import { recordEvidence, recordedDay } from "@/lib/data/recordEvidence";
import { formatCheckDate } from "@/lib/data/quality";
import type { Place } from "@/lib/types";

/** An atlas annotation rather than a seal: always legible, including before hydration. */
export function RecordEvidenceLine({ place }: { place: Place }) {
  const info = recordEvidence(place);
  const deskDay = recordedDay(place.openSourceCheck?.checkedAt, new Date());
  const deskOutcome = place.openSourceCheck?.outcome;
  const deskLabel = deskOutcome === "not_found" ? "В офіційному списку не знайдено"
    : deskOutcome === "unconfirmed" ? "Без підтвердження у джерелі"
    : deskOutcome === "corrected" ? "Відомості уточнено за джерелом" : "Адресу звірено з джерелом";
  return <p className="my-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13.5px] leading-5 text-ink/75" aria-label="Довіра до даних">
    <strong className="font-semibold text-ink">{info.label}</strong>
    <span>{info.checked && info.isoDay ? <>Перевірка картки: <time dateTime={info.isoDay}>{info.checked}</time></> : "Дати перевірки картки немає"}</span>
    {deskOutcome && deskDay && <span>{deskLabel}: <time dateTime={deskDay}>{formatCheckDate(deskDay)}</time></span>}
  </p>;
}
