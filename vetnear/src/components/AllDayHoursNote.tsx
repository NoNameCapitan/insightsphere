import { confirmedAllDayHours } from "@/lib/distance";
import { formatCheckDate } from "@/lib/data/quality";
import type { Place } from "@/lib/types";

/** A schedule is not a real-time capacity signal, or an emergency-care badge. */
export function AllDayHoursNote({ place }: { place: Place }) {
  if (!place.isOpen24_7 && !place.reportedHours24) return null;
  const clinical = place.category === "veterinary_clinic" || place.category === "emergency_vet";
  return (
    <p className="mt-2 text-sm leading-5 text-ink/70">
      {confirmedAllDayHours(place)
        ? `Графік 24/7 підтверджено дзвінком · ${formatCheckDate(place.hours24ConfirmedAt)}.`
        : "За даними закладу — 24/7; актуального підтвердження дзвінком немає."}
      {" "}{clinical ? "Нічний прийом уточніть перед виїздом." : "Це графік закладу, не невідкладний ветприйом."}
      {" "}{place.phone ? "Спочатку зателефонуйте." : "Перевірте актуальність у джерелі."}
    </p>
  );
}
