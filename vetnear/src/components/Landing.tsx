import Link from "next/link";
import { Disclaimer, JsonLd } from "@/components/JsonLd";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import { t } from "@/lib/i18n";
import { itemListJsonLd, SITE } from "@/lib/seo";
import type { Place } from "@/lib/types";
import { URGENT_TRANSITION } from "@/lib/motion";

/**
 * Reusable, statically-rendered landing layout for the SEO pages. It lists a
 * pre-filtered set of places (no geolocation needed) and routes users into the
 * live /nearby experience.
 */
export function Landing({
  h1,
  intro,
  places,
  path,
  ctaHref,
  ctaLabel,
  emergencyMode = false,
}: {
  h1: string;
  intro: string;
  places: Place[];
  path: string;
  ctaHref: string;
  ctaLabel: string;
  emergencyMode?: boolean;
}) {
  const pageUrl = `${SITE.url}${path}`;
  return (
    <div className="container-px mx-auto max-w-3xl py-6">
      <JsonLd data={itemListJsonLd(places, pageUrl)} />

      <h1
        className={`font-display text-2xl font-extrabold ${
          emergencyMode ? "text-emergency-700" : "text-ink"
        }`}
      >
        {h1}
      </h1>
      <p className="mt-2 text-ink/70">{intro}</p>

      <div className="mt-4">
        <Link
          href={ctaHref}
          className={`btn ${emergencyMode ? "btn-emergency" : "btn-brand"}`}
          transitionTypes={emergencyMode ? URGENT_TRANSITION : undefined}
        >
          {ctaLabel}
        </Link>
      </div>

      <div className="mt-5">
        <Disclaimer text={t.disclaimer} />
      </div>

      {emergencyMode && places.length === 0 ? (
        // A printed slip in brick, like the urgent note in the list: no emoji, no bubble.
        <div className="mt-5 border border-emergency/30 bg-emergency-50/60 px-5 py-5">
          <p className="text-sm font-semibold text-emergency-700 text-pretty">
            Немає закладів зі свіжим телефонним підтвердженням невідкладного прийому.
          </p>
          <p className="mt-1.5 max-w-md text-sm text-ink/70 text-pretty">
            Можна зателефонувати до клініки й уточнити, чи прийме лікар саме зараз.
          </p>
          <Link
            href="/nearby?category=veterinary_clinic&sort=distance"
            className="btn btn-emergency mt-4 text-sm"
          >
            Показати ветклініки для дзвінка
          </Link>
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {places.map((p) => (
            <li key={p.id}>
              <PlaceCardStatic place={p} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
