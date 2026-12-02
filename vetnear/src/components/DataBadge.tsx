import { getDataWarning } from "@/lib/data/provenance";
import { isEmergencyPlace, isEmergencySearchSafe } from "@/lib/data/verification";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Place } from "@/lib/types";

/** Inline warning shown on cards/profiles for demo/unverified data. */
export function DataWarningNote({ place, className = "" }: { place: Place; className?: string }) {
  const warning = getDataWarning(place);
  const emergencyUnsafe = isEmergencyPlace(place) && !isEmergencySearchSafe(place);
  if (!warning && !emergencyUnsafe) return null;
  return (
    <div className={`rounded-2xl border border-amber/30 bg-amber/5 px-3 py-2 text-xs text-ink/70 ${className}`}>
      {warning && <p>{warning}</p>}
      {place.openSourceCheck && (
        <p className="mt-1 text-ink/70">
          Звірка з відкритими джерелами: {place.openSourceCheck.note}{" "}
          {safeUrl(place.openSourceCheck.sourceUrl) && (
            <a href={safeUrl(place.openSourceCheck.sourceUrl)!} {...EXTERNAL_LINK_PROPS} className="font-semibold text-brand underline">Джерело</a>
          )}
        </p>
      )}
      {emergencyUnsafe && (
        <p className="mt-1 font-medium text-amber">
          Прийом невідкладних пацієнтів не підтверджено дзвінком. Не покладайтеся на цей запис як на екстрений маршрут.
        </p>
      )}
    </div>
  );
}
