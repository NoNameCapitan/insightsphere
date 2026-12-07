// Server-safe place card for STATIC pages (SEO landings, district pages).
// No "use client", no hooks, no analytics — pure HTML so static generation is
// fast and cannot block. The interactive client PlaceCard is used only on the
// dynamic /nearby surface; since 1.63 both are the same printed record.
import Link from "next/link";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { AtlasActionIcon, ServiceEngraving } from "@/components/AtlasRecordArt";
import { RecordEvidenceLine } from "@/components/RecordEvidenceLine";
import { supportsPublicRoute } from "@/lib/data/recordEvidence";
import { CATEGORY_LABELS, districtLabel } from "@/lib/labels";
import { googleMapsRoute } from "@/lib/maps";
import { localPhone } from "@/lib/phone";
import { EXTERNAL_LINK_PROPS, safeUrl } from "@/lib/security/url";
import type { Place } from "@/lib/types";
import styles from "./AtlasDirectory.module.css";

export function PlaceCardStatic({ place }: { place: Place }) {
  const website = safeUrl(place.website);
  return (
    <article className={styles.record}>
      <div className={styles.recordHeader}>
        <div className={styles.recordEngraving}><ServiceEngraving category={place.category} /></div>
        <div className={styles.recordIdentity}>
          <p className={styles.meta}>{[CATEGORY_LABELS[place.category], place.district && districtLabel(place.district)].filter(Boolean).join(", ")}</p>
          <h2 className={styles.recordName}><Link href={`/place/${place.slug}`}>{place.name}</Link></h2>
          {place.address && <p className={styles.street}>{place.address}</p>}
        </div>
      </div>
      <RecordEvidenceLine place={place} />
      <AllDayHoursNote place={place} />
      <div className={styles.recordActions}>
        {place.phone && (
          <a href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name} className="btn btn-brand" aria-label={`Зателефонувати у ${place.name}: ${localPhone(place.phone)}`}>
            <AtlasActionIcon name="phone" />
            <span className={styles.dial}>{localPhone(place.phone)}</span>
          </a>
        )}
        {supportsPublicRoute(place) && (
          <a href={googleMapsRoute(place)} {...EXTERNAL_LINK_PROPS} className={place.phone ? "btn btn-ghost" : "btn btn-brand"} aria-label={`Маршрут до ${place.name}`}>
            <AtlasActionIcon name="route" />
            Маршрут
          </a>
        )}
      </div>
      <div className={styles.recordLinks}>
        <Link href={`/place/${place.slug}`}>Картка закладу</Link>
        {website && <a href={website} {...EXTERNAL_LINK_PROPS}>Сайт</a>}
      </div>
    </article>
  );
}
