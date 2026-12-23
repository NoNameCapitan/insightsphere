import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { PlaceActions } from "@/components/PlaceActions";
import { displayPhone } from "@/lib/places/phone";
import { HolidayNote } from "@/components/HolidayNote";
import { PlaceDetailMap } from "@/components/PlaceDetailMap";
import { PlaceSend } from "@/components/PlaceSend";
import { PlaceSignals } from "@/components/PlaceSignals";
import { careKind } from "@/lib/care/places";
import { PlaceFacts } from "@/components/PlaceFacts";
import { PlaceBadges } from "@/components/PlaceBadges";
import { Disclaimer, JsonLd } from "@/components/JsonLd";
import { DataWarningNote } from "@/components/DataBadge";
import { PlaceEvidence } from "@/components/PlaceEvidence";
import { RecordEvidenceLine } from "@/components/RecordEvidenceLine";
import { ReportIncorrectButton } from "@/components/ReportIncorrectButton";
import { ServiceEngraving } from "@/components/AtlasRecordArt";
import styles from "@/components/AtlasDirectory.module.css";
import { DISTRICT_SHAPES, KYIV_MAP_VIEWBOX } from "@/lib/geo/kyivDistrictShapes";
import { PlaceDetailUtilityActions } from "@/components/PlaceDetailUtilityActions";
import { isPhoneConfirmedEmergency } from "@/lib/data/verification";
import { AllDayHoursNote } from "@/components/AllDayHoursNote";
import { cache } from "react";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { CATEGORY_LABELS, ANIMAL_LABELS, ALL_DISTRICTS, districtLabel, normalizeDistrict } from "@/lib/labels";
import { placeJsonLd, OG_BASE, SITE } from "@/lib/seo";
import type { PlaceWithDistance } from "@/lib/types";
import { RecentPlaceRecorder } from "@/components/RecentPlaces";
import { DirectoryReturnLink } from "@/components/DirectoryReturnLink";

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
      ...OG_BASE,
      title,
      description: place.description,
      url: `${SITE.url}/place/${place.slug}`,
    },
    twitter: { card: "summary_large_image", title, description: place.description, images: ["/og.png"] },
  };
}

function HoursTable({ place }: { place: PlaceWithDistance }) {
  if (place.isOpen24_7 || place.reportedHours24) return <AllDayHoursNote place={place} />;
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

  return (
    <article className={styles.profile}>
      <JsonLd data={placeJsonLd(place)} />
      <RecentPlaceRecorder place={{ id: place.id, slug: place.slug, name: place.name, category: place.category, address: place.address ?? "" }} />

      <DirectoryReturnLink placeId={place.id} className={styles.backLink} />

      <header className={styles.profileHeader}>
        <div className={styles.profileTitleBlock}>
          <p className={styles.profileCategory}>
            {CATEGORY_LABELS[place.category]}
            {district && <span className={styles.profileDistrict}> · {districtLabel(district)}</span>}
          </p>
          <h1 className={styles.profileTitle}>{place.name}</h1>
          <RecordEvidenceLine place={place} />
          {place.address && <p className={styles.profileStreet}>{place.address}</p>}
          <PlaceBadges place={place} />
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

      <DataWarningNote place={place} className={styles.profileWarning} />
      {isEmergency && (
        <div className="mt-3 rounded-2xl border border-emergency/30 bg-emergency-50 px-4 py-3 text-sm text-emergency-700">
          Заклад підтвердив невідкладний прийом телефоном. Перед виїздом зателефонуйте, щоб уточнити, чи приймуть саме зараз.
        </div>
      )}

      <div className={styles.profileColumns}>
        <div className={styles.contactPanel}>
          <PlaceActions place={place} />
          <PlaceSend place={place} publicSlug={place.slug || place.id} source="page" layout="buttons" />
          {/* 1.67: the status line above says how fresh the record is; the details sit below the call. */}
          <PlaceEvidence place={place} />
          {!isDemoPlace(place) && <PlaceSignals placeId={place.id} patients={!careKind(place)} />}
          <PlaceDetailUtilityActions placeId={place.id} />
        </div>
        <div className={styles.profileSections}>

          <section>
            <h2>Про заклад</h2>
            <p className="text-ink/80">{place.description}</p>
            {place.care && <PlaceFacts place={place} full />}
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

          {!place.care && place.animalTypes.length > 0 && <section>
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
              <p><span className="font-semibold">Телефон: </span>{place.phone ? displayPhone(place.phone) : "Немає підтвердженого номера"}</p>
              {place.email && <p><span className="font-semibold">Email: </span>{place.email}</p>}
              {place.website && <p className="truncate"><span className="font-semibold">Сайт: </span>{place.website}</p>}
            </div>
          </section>

          <section>
            <h2>Графік роботи</h2>
            <HoursTable place={place} />
            {place.workingHours.length > 0 && <HolidayNote />}
          </section>

          <section className={styles.detailMap}>
            <PlaceDetailMap place={place} />
          </section>

        </div>
      </div>
      <div className="mt-6">
        <ReportIncorrectButton placeId={place.id} placeName={place.name} />
        {!isDemoPlace(place) && <Link href={`/add-place?branch=${encodeURIComponent(place.id)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline underline-offset-4">Представляєте цей заклад?</Link>}
        <Disclaimer text="«Ветнір» — інформаційний сервіс. Ми не ставимо діагнози та не призначаємо лікування. У невідкладних випадках звертайтесь до ветеринара." />
      </div>
    </article>
  );
}
