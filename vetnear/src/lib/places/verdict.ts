import { isOpenMapRecord } from "@/lib/cities/osm";
import { confirmedAllDayHours, scheduledSession } from "@/lib/distance";
import { formatCheckDate } from "@/lib/data/quality";
import { isDemoPlace } from "@/lib/data/provenance";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import type { AlertAvailability } from "@/lib/safety/placeAvailability";
import type { Place } from "@/lib/types";

/** What every clinic we have not called says in urgent mode; the call sheet states it once in full and briefly in each row. */
export const URGENT_UNCONFIRMED = "Невідкладний прийом не підтверджено дзвінком";
export const URGENT_UNCONFIRMED_BRIEF = "Прийом не підтверджено.";

/** Never infer patient intake from paid tier, all-day hours or a night ward. */
export function placeVerdict(place: Place, alert: AlertAvailability, urgent: boolean, now: Date | null): string {
  if (alert === "closed") return "Зачинено через червону загрозу";
  if (alert === "call_first") return "Під час тривоги — спочатку зателефонуйте";
  if (isDemoPlace(place)) return "Демонстраційний запис";
  if (place.openSourceCheck?.outcome === "not_found") return "Адресу не підтверджено — уточніть перед поїздкою";
  if (place.openSourceCheck?.outcome === "unconfirmed") return "Дані не підтверджено — уточніть перед поїздкою";
  const clinic = ["veterinary_clinic", "emergency_vet"].includes(place.category);
  if (clinic && (urgent || place.emergencyAvailable) && isPhoneConfirmedEmergency(place, now ?? new Date()))
    return `Невідкладний прийом підтверджено дзвінком · ${formatCheckDate(place.phoneConfirmedAt)}`;
  if (urgent && clinic) return URGENT_UNCONFIRMED;
  if (place.isOpen24_7 || place.reportedHours24 || (clinic && place.nightDoctorOnSite)) {
    if (clinic) return "Нічний прийом уточніть перед виїздом";
    // A volunteer's tag on the open map is not the place's own word (1.60.1).
    if (isOpenMapRecord(place)) return "Графік 24/7 — так позначено на відкритій мапі";
    return confirmedAllDayHours(place, now ?? new Date()) ? "Графік 24/7 підтверджено" : "Графік 24/7 зі слів закладу";
  }
  if (!place.workingHours.length) return "Графік не підтверджено";
  if (!now) return "Є опублікований графік";
  const { closesAt, hasToday, isNight } = scheduledSession(place.workingHours, now);
  if (clinic && isNight && closesAt) return "Нічний прийом уточніть перед виїздом";
  return closesAt ? `За графіком — до ${closesAt}` : hasToday ? "За графіком зачинено" : "Графік на сьогодні не вказано";
}
