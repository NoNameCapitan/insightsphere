import type { Metadata } from "next";
import Link from "next/link";
import styles from "@/components/Gazette.module.css";
import { CalendarArchive, KyivInfoCards } from "@/components/KyivInfoCards";
import {
  EMERGENCY_VERIFICATION_FIELDS,
  KYIV_OPERATIONAL_UPDATES,
  KYIV_UPDATES_AS_OF,
  type KyivOperationalUpdate,
} from "@/lib/data/kyivUpdates";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";

export const metadata: Metadata = {
  title: "Актуальні зміни ветсервісів Києва",
  description:
    "Перевірені зміни ветклінік, документів, адопції та екстреної маршрутизації у Києві.",
  alternates: { canonical: "/kyiv-updates" },
};

const STATUS_LABELS: Record<KyivOperationalUpdate["status"], string> = {
  confirmed: "Підтверджено офіційно",
  source_checked: "Перевірено за першоджерелом",
};

const issueDate = new Intl.DateTimeFormat("uk-UA", {
  day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Kyiv",
});

function displayDate(date: string) {
  return issueDate.format(new Date(`${date}T12:00:00Z`));
}

export default function KyivUpdatesPage() {
  return (
    <div className={styles.gazette}>
      <header className={styles.masthead}>
        <h1>Київські вісті</h1>
        <p>Новини, події та перевірені зміни у ветсервісах міста. Зведення оновлено <time dateTime={KYIV_UPDATES_AS_OF}>{displayDate(KYIV_UPDATES_AS_OF)}</time></p>
      </header>

      <section aria-labelledby="news-events-heading" className={styles.section}>
        <h2 id="news-events-heading" className={styles.sectionTitle}>Новини та події</h2>
        <KyivInfoCards />
        <CalendarArchive />
        <noscript><p className="mt-3 text-sm text-ink/70">Для календаря подій з актуальними датами відкрийте <a className="font-semibold text-brand underline" href="https://ukc.org.ua/vistavki/" {...EXTERNAL_LINK_PROPS}>сторінку організатора</a>.</p></noscript>
      </section>

      <section id="animal-bite" tabIndex={-1} aria-labelledby="bite-title" className={styles.urgent}>
        <h2 id="bite-title">Тварина вкусила або подряпала людину</h2>
        <p>
          Промийте місце контакту водою з милом 10–15 хвилин і якнайшвидше зверніться до медичного закладу. Антирабічна допомога надається безоплатно, а потребу у вакцинації визначає лікар. Тварину маршрутизуйте до ветеринара окремо.
        </p>
        <a href="https://kyiv.cdc.gov.ua/article/ukus-podryapyna-chy-oslynennya-tvarynoyu-kudy-zvertatysya-u-kyyevi-za-antyrabichnoyu-dopomogoyu/" {...EXTERNAL_LINK_PROPS} className="btn btn-emergency mt-4">
          Пункти антирабічної допомоги
        </a>
      </section>

      <section aria-labelledby="changes-heading" className={styles.section}>
        <h2 id="changes-heading" className={styles.sectionTitle}>Хроніка змін у Києві</h2>
        <p className={styles.intro}>Публічні джерела підтверджують адреси й заяви надавачів послуг. Перед поїздкою уточніть умови телефоном.</p>
        <div>
          {KYIV_OPERATIONAL_UPDATES.map((item) => (
            <article key={item.id} id={item.id} className={`${styles.dispatch} scroll-mt-24`}>
              <div className={styles.dispatchMeta}>
                <time dateTime={item.date}>{displayDate(item.date)}</time>
                <span>{item.area}</span>
              </div>
              <div>
                <p className={styles.verification}>{STATUS_LABELS[item.status]}</p>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <dl className={styles.notes}>
                  <div><dt>Чому це важливо</dt><dd>{item.whyItMatters}</dd></div>
                  <div><dt>Що зробити</dt><dd>{item.action}</dd></div>
                </dl>
                <div className={styles.sources}>
                  {item.related && <Link href={item.related.href}>{item.related.label}</Link>}
                  {item.sources.map((source) => (
                    <a key={source.url} href={source.url} {...EXTERNAL_LINK_PROPS}>{source.label} <span aria-hidden="true">↗</span></a>
                  ))}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.ask}>
        <h2>Перевірка термінового прийому</h2>
        <p>Позначка 24/7 зʼявляється у «Поруч» лише після дзвінка. Перед нічним візитом уточніть:</p>
        <ul>
          {EMERGENCY_VERIFICATION_FIELDS.map((field) => <li key={field}>{field}</li>)}
        </ul>
        <Link href="/emergency-vet-near-me" className="btn btn-brand mt-4">
          Телефони для термінового дзвінка
        </Link>
      </section>

    </div>
  );
}
