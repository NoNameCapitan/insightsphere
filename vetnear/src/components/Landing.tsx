import Link from "next/link";
import { Disclaimer, JsonLd } from "@/components/JsonLd";
import { PlaceCardStatic } from "@/components/PlaceCardStatic";
import styles from "./Landing.module.css";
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
  intro: React.ReactNode;
  places: Place[];
  path: string;
  ctaHref: string;
  ctaLabel: string;
  emergencyMode?: boolean;
}) {
  const pageUrl = `${SITE.url}${path}`;
  // On the urgent page the numbers come first and carry the h1; this is what follows them.
  const Heading = emergencyMode ? "h2" : "h1";
  return (
    <div className={styles.landing} data-urgent={emergencyMode || undefined}>
      <JsonLd data={itemListJsonLd(places, pageUrl)} />

      <Heading>{h1}</Heading>
      <p className={styles.intro}>{intro}</p>

      <div className={styles.cta}>
        <Link
          href={ctaHref}
          className={`btn ${emergencyMode ? "btn-emergency" : "btn-brand"}`}
          transitionTypes={emergencyMode ? URGENT_TRANSITION : undefined}
        >
          {ctaLabel}
        </Link>
      </div>

      {emergencyMode && places.length === 0 ? (
        <p className={styles.intro}>
          <strong>Свіжого телефонного підтвердження невідкладного прийому поки немає в жодної клініки.</strong>{" "}
          Зателефонуйте й уточніть, чи прийме лікар саме зараз.
        </p>
      ) : (
        <ul className={styles.list}>
          {places.map((p) => (
            <li key={p.id}>
              <PlaceCardStatic place={p} />
            </li>
          ))}
        </ul>
      )}
      <Disclaimer text={t.disclaimer} className={styles.note} />
    </div>
  );
}
