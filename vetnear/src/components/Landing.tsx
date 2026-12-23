import Link from "next/link";
import { Disclaimer, JsonLd } from "@/components/JsonLd";
import { PlaceRow } from "@/components/PlaceRow";
import { KindScene } from "@/components/kinds/KindScene";
import kinds from "@/components/kinds/kinds.module.css";
import directory from "@/components/AtlasDirectory.module.css";
import { browseOrder, groupBranches, PAGE_SIZE, type BranchGroup } from "@/lib/places/browse";
import { t } from "@/lib/i18n";
import { itemListJsonLd, SITE } from "@/lib/seo";
import type { Place, PlaceCategory } from "@/lib/types";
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
  const asked = new URLSearchParams(ctaHref.split("?")[1]).get("category") as PlaceCategory | null;
  const kind: PlaceCategory | "all" = emergencyMode ? "emergency_vet" : asked ?? "all";
  const rows = groupBranches(browseOrder(places));
  const row = ({ lead, others }: BranchGroup<Place>) => (
    <li key={lead.id} className={directory.recordAnchor}>
      <PlaceRow place={{ ...lead, distanceMeters: null }} others={others.map((p) => ({ ...p, distanceMeters: null }))} mixed={kind === "all"} emergencyMode={emergencyMode} />
    </li>
  );
  return (
    <div className="container-px mx-auto max-w-4xl py-6">
      <JsonLd data={itemListJsonLd(places.slice(0, 30), pageUrl)} />

      <KindScene category={kind} title={h1} line={intro}>
        <Link href={ctaHref} data-key={emergencyMode ? "urgent" : "enamel"} className={kinds.near} transitionTypes={emergencyMode ? URGENT_TRANSITION : undefined}>{ctaLabel}</Link>
        <Link href={kind === "all" || emergencyMode ? "/map?city=kyiv" : `/map?city=kyiv&category=${kind}`} data-key="paper" className={kinds.city}>На мапі</Link>
      </KindScene>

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
            href="/nearby?category=veterinary_clinic"
            className="btn btn-emergency mt-4 text-sm"
          >
            Показати ветклініки для дзвінка
          </Link>
        </div>
      ) : (
        <>
          <ul className={directory.records}>{rows.slice(0, PAGE_SIZE).map(row)}</ul>
          {/* Native <details>: the rest is on the page for search engines and for readers without scripts. */}
          {rows.length > PAGE_SIZE && <details className="group">
            <summary className={`${directory.showMore} cursor-pointer list-none [&::-webkit-details-marker]:hidden group-open:hidden`}>Показати ще {rows.length - PAGE_SIZE}</summary>
            <ul className={directory.records}>{rows.slice(PAGE_SIZE).map(row)}</ul>
          </details>}
        </>
      )}

      <div className="mt-5">
        <Disclaimer text={t.disclaimer} />
      </div>
    </div>
  );
}
