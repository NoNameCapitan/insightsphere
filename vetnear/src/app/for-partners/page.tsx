import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import styles from "@/components/AtlasGuide.module.css";
import { SocialImpact } from "@/components/SocialImpact";
import { SITE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "«Поруч» для партнерів",
  description: "Додайте ветклініку, ветаптеку, зоомагазин, грумінг або притулок у перевірений каталог «Поруч».",
  alternates: { canonical: "/for-partners" },
  openGraph: { title: "«Поруч» для партнерів", url: `${SITE.url}/for-partners`, type: "website" },
};

const VALUE = [
  ["Намір уже сформований", "Користувач бачить профіль тоді, коли шукає конкретну послугу поруч."],
  ["Дії без зайвих кроків", "Телефон і маршрут доступні без реєстрації та рекламних барʼєрів."],
  ["Довіра до профілю", "Джерело, дата перевірки й статус даних показані користувачу відкрито."],
];

const PLANS = [
  {
    name: "Базовий",
    tagline: "Базовий лістинг безкоштовний",
    price: "Безкоштовно",
    note: "Після модерації",
    features: ["Профіль у пошуку й на карті", "Телефон, сайт і маршрут", "Статус перевірки даних", "Повідомлення про неточності"],
  },
  {
    name: "Verified",
    tagline: "Verified — перевірений профіль",
    price: "449 ₴ / місяць",
    note: "Передоплата: 1, 3, 6 або 12 місяців",
    features: ["Усе з базового плану", "Розширений профіль", "Фото, послуги й ціни", "Базова аналітика дій"],
  },
  {
    name: "Promoted",
    tagline: "Promoted — більша помітність у звичайному пошуку",
    price: "За домовленістю",
    note: "Передоплата: 1 або 3 місяці",
    features: ["Усе з Verified", "Вища позиція у звичайному пошуку", "Завжди з позначкою «Промо»", "У термінових запитах не працює"],
  },
];

const STEPS = [
  ["Додайте заклад", "Коротка форма з контактами. Це безкоштовно."],
  ["Пройдіть модерацію", "Ми перевіряємо назву, адресу, категорію та джерела."],
  ["Оплатіть передоплату", "Виставляємо рахунок; після надходження коштів активуємо тариф на оплачений період."],
];

export default function ForPartnersPage() {
  return (
    <div className={styles.wrap}>
      <section className={styles.partnerHero}>
        <div>
          <p className={styles.kicker}>«Поруч» для партнерів</p>
          <h1>Станьте помітними саме тоді, коли власнику <em>потрібна допомога</em></h1>
          <p className={styles.lead}>Додайте заклад до перевіреного каталогу Києва. Базовий профіль безкоштовний, а публікація відбувається після модерації.</p>
          <div className={styles.heroActions}><Link href="/add-place" className={styles.action}>Додати або знайти свій заклад <span aria-hidden="true">→</span></Link><a href="#pricing" className={styles.secondaryAction}>Порівняти плани</a></div>
          <p className={styles.small}>Без оплати. Якщо філія вже є в каталозі, повторно вводити адресу не потрібно.</p>
        </div>
        <div className={styles.clinicPrint} aria-hidden="true">
          <Image src="/atlas/service-clinic.webp" width={240} height={240} alt="" unoptimized />
        </div>
      </section>

      <section className={styles.values} aria-label="Переваги «Поруч»">
        {VALUE.map(([title, description]) => (
          <article key={title} className={styles.value}>
            <h2 className={styles.valueTitle}>{title}</h2>
            <p className={styles.bodyCopy}>{description}</p>
          </article>
        ))}
      </section>

      <section id="pricing" className={styles.section}>
        <div className="max-w-2xl">
          <h2 className={styles.sectionTitle}>Проста модель без прихованих умов</h2>
          <p className={styles.bodyCopy}>Базовий лістинг безкоштовний. Verified і Promoted — за передоплатою: після підтвердження оплати ми активуємо тариф. Онлайн-оплату ще підключаємо, тому поки що рахунок виставляємо вручну.</p>
        </div>
        <div className={styles.plans}>
          {PLANS.map((plan, index) => (
            <article key={plan.name} className={styles.plan} data-available={index === 0 || undefined}>
              <div className={styles.planHeader}>
                <h3 className={styles.planName}>{plan.name}</h3>
                {index === 0 && <span className={styles.badge}>Рекомендовано</span>}
              </div>
              <p className={styles.planNote}>{plan.tagline}</p>
              <p className={styles.price}>{plan.price}</p>
              <p className={styles.planNote}>{plan.note}</p>
              <ul className={styles.features}>
                {plan.features.map((feature) => <li key={feature} className="flex gap-2"><span aria-hidden="true">✓</span><span>{feature}</span></li>)}
              </ul>
            </article>
          ))}
        </div>
        <p className={styles.urgentRule}>
          <strong>У термінових запитах платне просування не працює.</strong> Жоден тариф не дає позначку 24/7 чи
          «термінова допомога» — її ми ставимо лише після телефонного підтвердження.
        </p>
        <p className={styles.small}>
          Коли оплачений період закінчується, профіль повертається на базовий тариф — без автосписань.
          Для мереж із кількома філіями умови індивідуальні. Притулки та зоозахисні організації розміщуються безкоштовно.
        </p>
      </section>

      <section className={styles.section} aria-labelledby="steps-title">
        <h2 id="steps-title" className={styles.sectionTitle}>Як підключити Verified або Promoted за 3 кроки</h2>
        <ol className={styles.paidSteps}>
          {STEPS.map(([title, text], index) => (
            <li key={title}><span aria-hidden="true">{index + 1}</span><h3>{title}</h3><p>{text}</p></li>
          ))}
        </ol>
      </section>

      <section id="paid" className={styles.paid}>
        <div>
          <p className={styles.kicker}>Платні тарифи</p>
          <h2 className={styles.sectionTitle}>Запит на Verified або Promoted</h2>
          <p className={styles.bodyCopy}>Почніть із вашої філії. У тій самій заявці можна вказати план, який вас цікавить, або залишитися на безкоштовному.</p>
        </div>
        <Link href="/add-place" className={styles.secondaryAction}>Знайти свою філію</Link>
      </section>

      <section className={styles.verification}>
        <div>
          <p className={styles.kicker}>Перевірка даних</p>
          <h2 className={styles.sectionTitle}>Довіра важливіша за кількість профілів</h2>
        </div>
        <ol className={styles.stages}>
          <li><strong className="text-ink">1. Заявка.</strong> Ви надаєте основні контакти й опис послуг.</li>
          <li><strong className="text-ink">2. Модерація.</strong> «Поруч» перевіряє назву, адресу, категорію та джерела.</li>
          <li><strong className="text-ink">3. Публікація.</strong> Профіль зʼявляється з видимим статусом і датою перевірки.</li>
          <li><strong className="text-ink">4. Екстрені позначки.</strong> Статус 24/7 або невідкладної допомоги додається тільки після телефонного підтвердження.</li>
        </ol>
      </section>

      <SocialImpact className={styles.impact} />

      <section className={styles.join}>
        <div><h2 className={styles.sectionTitle}>Додайте заклад до «Поруч»</h2><p className={styles.joinNote}>Почніть із базового профілю. Рішення про платні інструменти можна прийняти пізніше.</p></div>
        <Link href="/add-place" className={styles.joinAction}>Заповнити коротку форму</Link>
      </section>
    </div>
  );
}
