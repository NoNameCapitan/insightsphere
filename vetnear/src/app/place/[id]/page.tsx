import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PlaceActions } from "@/components/PlaceActions";
import { PlaceDetailMap } from "@/components/PlaceDetailMap";
import { Disclaimer, JsonLd } from "@/components/JsonLd";
import { TrustBadges } from "@/components/TrustBadges";
import { DataBadgeChip, DataWarningNote, VerifiedMeta } from "@/components/DataBadge";
import { ReportIncorrectButton } from "@/components/ReportIncorrectButton";
import { ServiceEngraving } from "@/components/AtlasRecordArt";
import styles from "@/components/AtlasDirectory.module.css";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { PlaceDetailUtilityActions } from "@/components/PlaceDetailUtilityActions";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { cache } from "react";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import { isSearchablePublicPlace, isVerifiedPlace } from "@/lib/data/provenance";
import { CATEGORY_LABELS, ANIMAL_LABELS, ALL_DISTRICTS, districtLabel, normalizeDistrict } from "@/lib/labels";
import { placeJsonLd, SITE } from "@/lib/seo";
import { computeBadges } from "@/lib/trust";
import { isAlertRelevantClinic } from "@/lib/safety/placeAvailability";
import type { PlaceWithDistance } from "@/lib/types";
import { RecentPlaceRecorder } from "@/components/RecentPlaces";

const DAY_LABELS = ["Нд", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];

const findPlace = cache(async (id: string) => {
  const { places } = await getPublicPlaces();
  return places.find((place) => (place.slug === id || place.id === id) && isSearchablePublicPlace(place)) ?? null;
});

// Detail pages render the interactive client graph (PlaceActions, Leaflet map).
// They are rendered ON DEMAND rather than prerendered: this keeps `next build`
// fast/deterministic on constrained environments. Each request still returns
// full SSR HTML + JSON-LD, so the pages remain crawlable for SEO.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const place = await findPlace(id);
  if (!place) return { title: "404" };
  const title = `${place.name} — ${CATEGORY_LABELS[place.category]}`;
  return {
    title,
    description: place.description,
    alternates: { canonical: `/place/${place.slug}` },
    openGraph: {
      title,
      description: place.description,
      url: `${SITE.url}/place/${place.slug}`,
      type: "website",
    },
  };
}

function HoursTable({ place }: { place: PlaceWithDistance }) {
  if (place.isOpen24_7) return <AllDayHoursNote place={place} />;
  if (!place.workingHours.length) return <p className="text-ink/70">Графік не підтверджено.</p>;
  const order = [1, 2, 3, 4, 5, 6, 0];
  return (
    <ul className={styles.hours}>
      {order.map((day) => {
        const wh = place.workingHours.find((w) => w.day === day);
        return (
          <li key={day} className="flex justify-between px-4 py-2 text-sm">
            <span className="font-medium text-ink/80">{DAY_LABELS[day]}</span>
            <span className="tabular-nums text-ink/75">
              {!wh ? "Немає даних" : wh.closed ? "Зачинено" : `${wh.open}–${wh.close}`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default async function PlaceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const base = await findPlace(id);
  if (!base) notFound();
  const place: PlaceWithDistance = { ...base, distanceMeters: null };
  const isEmergency = isPhoneConfirmedEmergency(place);
  const district = normalizeDistrict(place.district);
  // A weekly schedule alone cannot establish that a clinic is admitting
  // patients now. The client action panel applies the current alert policy.
  const badges = computeBadges(place).filter((badge) =>
    !["free", "verified", "updated_recently"].includes(badge) && (badge !== "open_now" || !isAlertRelevantClinic(place)));

  return (
    <article className={styles.profile}>
      <JsonLd data={placeJsonLd(place)} />
      <RecentPlaceRecorder place={{ id: place.id, slug: place.slug, name: place.name, category: place.category, address: place.address ?? "" }} />

      <Link href="/nearby" className={styles.backLink}>
        ← Пошук поруч
      </Link>

      <header className={styles.profileHeader}>
        <div className={styles.profileTitleBlock}>
          <p className={styles.profileCategory}>{CATEGORY_LABELS[place.category]}</p>
          <h1 className={styles.profileTitle}>{place.name}</h1>
          {place.address && <p className={styles.profileStreet}>{place.address}</p>}
          <div className={styles.statusRow}>
            {!isVerifiedPlace(place) && <DataBadgeChip place={place} />}
            <TrustBadges badges={badges} />
          </div>
          <VerifiedMeta place={place} className={styles.verifiedMeta} />
        </div>
        {district ? (
          <figure className={styles.locator}>
            <svg viewBox={`0 0 ${KYIV_MAP_VIEWBOX.width} ${KYIV_MAP_VIEWBOX.height}`} aria-hidden="true">
              {ALL_DISTRICTS.map((key) => (
                <path key={key} d={DISTRICT_SHAPES[key].path} fillRule="evenodd"
                  fill={key === district ? "#f3c963" : "#326052"} stroke="#f6f2e7" strokeWidth="2" strokeLinejoin="round" />
              ))}
            </svg>
            <figcaption>
              <span className={styles.locatorCity}>Київ</span>
              <strong>{districtLabel(district)}</strong>
              <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
            </figcaption>
          </figure>
        ) : <div className={styles.profileArt}><ServiceEngraving category={place.category} /></div>}
      </header>

      <DataWarningNote place={place} className="mt-4" />
      {isEmergency && (
        <div className="mt-3 rounded-2xl border border-emergency/30 bg-emergency-50 px-4 py-3 text-sm text-emergency-700">
          Заклад підтвердив невідкладний прийом телефоном. Перед виїздом зателефонуйте, щоб уточнити, чи приймуть саме зараз.
        </div>
      )}

      <div className={styles.profileColumns}>
        <div className={styles.contactPanel}>
          <PlaceActions place={place} />
          <PlaceDetailUtilityActions placeId={place.id} />
        </div>
        <div className={styles.profileSections}>

          <section>
            <h2>Про заклад</h2>
            <p className="text-ink/80">{place.description}</p>
          </section>

          {place.services.length > 0 && (
            <section>
              <h2>Послуги</h2>
              <div className={styles.inlineList}>
                {place.services.map((s) => (
                  <span key={s} className="rounded-full bg-ink/5 px-3 py-1 text-sm text-ink/70">{s}</span>
                ))}
              </div>
            </section>
          )}

          {place.animalTypes.length > 0 && <section>
            <h2>Які тварини</h2>
            <div className={styles.inlineList}>
              {place.animalTypes.map((a) => (
                <span key={a} className="rounded-full bg-brand-50 px-3 py-1 text-sm text-brand-700">
                  {ANIMAL_LABELS[a]}
                </span>
              ))}
            </div>
          </section>}

          <section>
            <h2>Контакти</h2>
            <div className="space-y-1 text-sm text-ink/80">
              <p><span className="font-semibold">Телефон: </span>{place.phone || "Немає підтвердженого номера"}</p>
              {place.email && <p><span className="font-semibold">Email: </span>{place.email}</p>}
              {place.website && <p className="truncate"><span className="font-semibold">Сайт: </span>{place.website}</p>}
            </div>
          </section>

          <section>
            <h2>Графік роботи</h2>
            <HoursTable place={place} />
          </section>

          <section className={styles.detailMap}>
            <PlaceDetailMap place={place} />
          </section>

        </div>
      </div>
      <div className="mt-6">
        <ReportIncorrectButton placeId={place.id} placeName={place.name} />
        <Disclaimer text="VetNear — інформаційний сервіс. Ми не ставимо діагнози та не призначаємо лікування. У невідкладних випадках звертайтесь до ветеринара." />
      </div>
    </article>
  );
}
