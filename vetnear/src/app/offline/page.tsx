import type { Metadata } from "next";
import Link from "next/link";
import { OfflineYourPlaces } from "@/components/OfflineYourPlaces";
import styles from "@/components/Offline.module.css";
import { PLACES } from "@/lib/data/places";
import { offlineClinicsByDistrict, offlineDataDate, offlinePhoneBook } from "@/lib/offline/directory";

export const metadata: Metadata = {
  title: "Без мережі — телефони ветклінік",
  description: "Телефони ветклінік Києва, що працюють і без інтернету: збережені на пристрої разом зі шпаргалкою для дзвінка.",
  alternates: { canonical: "/offline" },
};

// Built once with the catalogue; the service worker stores this page and its
// assets, so the list below is plain HTML that works with no network and no JS.
export const dynamic = "force-static";

const BOOK = offlinePhoneBook(PLACES);
const GROUPS = offlineClinicsByDistrict(BOOK);
const AS_OF = offlineDataDate(BOOK);

const plural = new Intl.PluralRules("uk");
function clinicsLabel(n: number): string {
  const form = plural.select(n);
  return `${n} ${form === "one" ? "клініка" : form === "few" ? "клініки" : "клінік"}`;
}

function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)));
}

export default function OfflinePage() {
  const total = GROUPS.reduce((sum, group) => sum + group.clinics.length, 0);
  return (
    <div className={styles.wrap}>
      <header className={styles.intro}>
        <p className={styles.kicker}>Довідка атласу · працює без мережі</p>
        <h1>Телефони <em>під рукою</em></h1>
        <p>Ця сторінка збережена на вашому пристрої. Дзвінок працює і без інтернету — потрібен лише мобільний звʼязок.</p>
        <p className={styles.callFirst}><strong>Спочатку зателефонуйте.</strong> Графік у довіднику не гарантує, що лікар приймає зараз. Під час тривоги комунальні клініки можуть не приймати.</p>
      </header>

      <OfflineYourPlaces book={BOOK} />

      <section className={styles.directory} aria-labelledby="offline-clinics">
        <div className={styles.sectionHead}>
          <h2 id="offline-clinics">Ветклініки Києва за районами</h2>
          <p>{clinicsLabel(total)} з телефоном{AS_OF ? ` · найсвіжіша перевірка — ${formatDate(AS_OF)}` : ""}</p>
        </div>
        {GROUPS.map((group) => (
          <section key={group.district} className={styles.district} aria-label={group.district}>
            <h3>{group.district}</h3>
            <ul>
              {group.clinics.map((clinic) => (
                <li key={clinic.id} className={styles.entry}>
                  <div>
                    <p className={styles.name}>{clinic.name}</p>
                    {clinic.address && <p className={styles.address}>{clinic.address}</p>}
                    {clinic.confirmedUrgent && <p className={styles.urgentMark}>Невідкладний прийом підтверджено дзвінком</p>}
                    {clinic.underReview && <p className={styles.reviewMark}>Дані ще на перевірці — уточніть адресу телефоном</p>}
                  </div>
                  <a href={`tel:${clinic.phone}`} className={styles.call} aria-label={`Зателефонувати у ${clinic.name}: ${clinic.phone}`}>
                    <span>Зателефонувати</span>
                    <span className={styles.number}>{clinic.phone}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <p className={styles.footnote}>
        Коли мережа повернеться — <Link href="/nearby?intent=urgent">відкрийте термінову допомогу</Link>: там карта, відстань і актуальний статус тривоги.
      </p>
    </div>
  );
}
