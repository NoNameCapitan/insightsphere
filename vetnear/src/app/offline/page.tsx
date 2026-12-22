import type { Metadata } from "next";
import Link from "next/link";
import { OfflineCityBooks } from "@/components/OfflineCityBooks";
import { OfflineYourPlaces } from "@/components/OfflineYourPlaces";
import styles from "@/components/Offline.module.css";
import { PLACES } from "@/lib/data/places";
import { displayPhone } from "@/lib/places/phone";
import { offlineClinicsByDistrict, offlineDataDate, offlinePhoneBook } from "@/lib/offline/directory";
import { AtlasPlate } from "@/components/AtlasScenes";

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
        <h1>Телефони під рукою</h1>
        <p>Тут можна знайти номер без геолокації та акаунта. Без інтернету довідник відкриється, якщо пристрій уже зберіг його; для дзвінка потрібен телефонний зв’язок.</p>
        <p className={styles.callFirst}><strong>Спочатку зателефонуйте.</strong> Графік у довіднику не гарантує, що лікар приймає зараз. Під час тривоги комунальні клініки можуть не приймати.</p>
      </header>

      <OfflineCityBooks />
      <OfflineYourPlaces book={BOOK} />

      <section className={styles.directory} aria-labelledby="offline-clinics">
        <div className={styles.sectionHead}>
          <h2 id="offline-clinics">Ветклініки Києва за районами</h2>
          <p>{clinicsLabel(total)} з телефоном{AS_OF ? ` · найсвіжіша перевірка — ${formatDate(AS_OF)}` : ""}</p>
        </div>
        <details className="my-2 text-sm"><summary className="cursor-pointer py-3 font-semibold">Перейти до свого району</summary>
          <ul className="flex flex-wrap gap-x-4">{GROUPS.map((g, i) => <li key={g.district}><a href={`#district-${i}`} className="inline-flex min-h-11 items-center underline">{g.district}</a></li>)}</ul>
        </details>
        {GROUPS.map((group, i) => (
          <section key={group.district} id={`district-${i}`} className={styles.district + " scroll-mt-20"} aria-label={group.district}>
            <h3>{group.district}</h3>
            <ul>
              {group.clinics.map((clinic) => (
                <li key={clinic.id} className={styles.entry}>
                  <div>
                    <p className={styles.name}>{clinic.name}</p>
                    {clinic.address && <p className={styles.address}>{clinic.address}</p>}
                    <p className={styles.address}>{clinic.lastVerifiedAt ? "Остання перевірка: " + formatDate(clinic.lastVerifiedAt) : "Дата перевірки невідома"}</p>
                    {clinic.underReview && <p className={styles.reviewMark}>Дані ще на перевірці — уточніть адресу телефоном</p>}
                  </div>
                  <a href={`tel:${clinic.phone}`} className={styles.call} aria-label={`Зателефонувати у ${clinic.name}: ${displayPhone(clinic.phone)}`}>
                    <span>Зателефонувати</span>
                    <span className={styles.number}>{displayPhone(clinic.phone)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </section>

      <AtlasPlate name="offline" small caption="Ця сторінка зберігається на пристрої: номери відкриються навіть під час відключення світла, якщо ви вже заходили сюди з мережею." />

      <p className={styles.footnote}>
        Коли мережа повернеться — <Link href="/nearby?intent=urgent">відкрийте термінову допомогу</Link>: там карта, відстань і актуальний статус тривоги.
      </p>
    </div>
  );
}
