// Server-safe place card for STATIC pages (SEO landings, district pages).
// No "use client", no hooks, no analytics — pure HTML so static generation is
// fast and cannot block. The interactive client PlaceCard is used only on the
// dynamic /nearby surface.
import Link from "next/link";
import { RecordEvidenceLine } from "@/components/RecordEvidenceLine";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { ServiceEngraving } from "@/components/AtlasRecordArt";
import { CATEGORY_LABELS } from "@/lib/labels";
import { googleMapsRoute } from "@/lib/maps";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Place } from "@/lib/types";

export function PlaceCardStatic({ place }: { place: Place }) {
  const website = safeUrl(place.website);
  const isEmergency = isPhoneConfirmedEmergency(place);

  return (
    <div className={`card p-4 ${isEmergency ? "ring-1 ring-emergency/40" : ""}`}>
      <div className="flex items-start gap-3">
        <div
          aria-hidden
          className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl p-2 ${
            isEmergency ? "bg-emergency-50 text-emergency-700" : "bg-brand-50 text-ink"
          }`}
        >
          <ServiceEngraving category={place.category} />
        </div>

        <div className="min-w-0 flex-1">
          <Link
            href={`/place/${place.slug}`}
            className="font-display font-bold text-ink transition-colors hover:text-brand"
          >
            {place.name}
          </Link>
          <p className="text-sm text-ink/60">{CATEGORY_LABELS[place.category]}</p>
          <RecordEvidenceLine place={place} />
          <AllDayHoursNote place={place} />
          {place.services.length > 0 && (
            <p className="mt-2 line-clamp-1 text-xs text-ink/50">
              {place.services.join(" · ")}
            </p>
          )}
        </div>
      </div>

      <div className={`mt-3 grid gap-2 ${place.phone ? "grid-cols-3" : "grid-cols-2"}`}>
        {place.phone && <a href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name} className="btn btn-brand py-2 text-sm">
          Зателефонувати
        </a>}
        {supportsPublicRoute(place) && <a
          href={googleMapsRoute(place)}
          {...EXTERNAL_LINK_PROPS}
          className={`btn py-2 text-sm ${place.phone ? "btn-ghost" : "btn-brand"}`}
        >
          Маршрут
        </a>}
        {website ? (
          <a href={website} {...EXTERNAL_LINK_PROPS} className="btn btn-ghost py-2 text-sm">
            Сайт
          </a>
        ) : (
          <Link href={`/place/${place.slug}`} className="btn btn-ghost py-2 text-sm">
            Деталі
          </Link>
        )}
      </div>
    </div>
  );
}
