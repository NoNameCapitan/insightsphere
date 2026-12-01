// Honest data-provenance badges + warnings (P0.2). Server-safe (pure).
import { getDataBadge, getDataWarning, isDemoPlace, isVerifiedPlace, verificationLabel } from "@/lib/data/provenance";
import { isEmergencyPlace, isEmergencySearchSafe } from "@/lib/data/verification";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Place } from "@/lib/types";

import { formatCheckDate, formatCheckDateLong, freshnessOf } from "@/lib/data/quality";

// Computed once at module load (not during render) to satisfy purity rules.
const LOADED_AT = new Date();

// Provenance chips carry an icon + color code (teal = verified, amber = demo,
// neutral gray = awaiting review / unverified — honesty, not an error) so data transparency reads as a feature.
const TONE: Record<string, string> = {
  demo: "border-amber/30 bg-amber/10 text-amber",
  unverified: "border-ink/10 bg-ink/5 text-ink/75",
  review: "border-ink/10 bg-ink/[0.04] text-ink/75",
  verified: "border-brand-200 bg-brand-50 text-brand-700",
};

const ICON_PATH: Record<string, string> = {
  demo: "M8 2.5 13.5 8 8 13.5 2.5 8Z",
  unverified: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z",
  review: "M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM8 5v3.200l2 1.3",
  verified: "M8 1.8 13 3.700v3.900c0 3-2.1 5.3-5 6.4-2.9-1.1-5-3.4-5-6.400V3.700ZM5.7 8l1.7 1.7 3-3.3",
};

function ToneIcon({ tone }: { tone: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d={ICON_PATH[tone] ?? ICON_PATH.unverified} />
    </svg>
  );
}

export function DataBadgeChip({ place, className = "" }: { place: Place; className?: string }) {
  const badge = getDataBadge(place);
  if (!badge) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${TONE[badge.tone]} ${className}`}
    >
      <ToneIcon tone={badge.tone} />
      {badge.label}
    </span>
  );
}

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

/**
 * Trust badges for a verified place: "Verified", "Last checked" (lastVerifiedAt),
 * and "Source" (sourceLabel, optionally linking sourceUrl). Pure / server-safe.
 * `compact` renders a single inline "Перевірено · <date>" line for cards.
 */
export function VerifiedMeta({
  place,
  className = "",
  compact = false,
}: {
  place: Place;
  className?: string;
  compact?: boolean;
}) {
  const sourceOnly = place.verificationStatus === "source_checked";
  if (!isVerifiedPlace(place) && !sourceOnly) return null;
  const checked = compact ? formatCheckDate(place.lastVerifiedAt) : formatCheckDateLong(place.lastVerifiedAt);
  const source = place.sourceLabel;
  const sourceHref = safeUrl(place.sourceUrl);
  const stale = freshnessOf(place, LOADED_AT) === "outdated";

  if (compact) {
    return (
      <span className={`inline-flex items-center gap-1 text-[11px] text-ink/50 ${className}`}>
        {!sourceOnly && <span className="text-brand-700">✓ {verificationLabel(place)}</span>}
        {checked && <span>{!sourceOnly && "· "}{checked}</span>}
      </span>
    );
  }

  return (
    <div className={`flex flex-wrap items-center gap-1.5 text-[11px] ${className}`}>
      {!sourceOnly && <span className="rounded-full border border-brand-200 bg-brand-50 px-2 py-0.5 font-medium text-brand-700">✓ {verificationLabel(place)}</span>}
      {checked && (
        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/75">{sourceOnly ? "Джерело перевірено" : "Востаннє перевірено"}: {checked}</span>
      )}
      {source && (
        <span className="rounded-full bg-ink/5 px-2 py-0.5 text-ink/75">
          Джерело:{" "}
          {sourceHref ? (
            <a href={sourceHref} {...EXTERNAL_LINK_PROPS} className="text-brand hover:underline">
              {source}
            </a>
          ) : (
            source
          )}
        </span>
      )}
      {stale && (
        <span className="rounded-full border border-amber/30 bg-amber/10 px-2 py-0.5 text-amber">Дані можуть бути застарілими</span>
      )}
    </div>
  );
}

export { isDemoPlace };
