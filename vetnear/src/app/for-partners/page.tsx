import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import styles from "@/components/AtlasGuide.module.css";
import { PartnerInterestForm } from "@/components/PartnerInterestForm";
import { SocialImpact } from "@/components/SocialImpact";
import { SITE } from "@/lib/seo";

export const metadata: Metadata = {
  title: "VetNear для партнерів",
  description: "Додайте ветклініку, ветаптеку, зоомагазин, грумінг або притулок у перевірений каталог VetNear.",
  alternates: { canonical: "/for-partners" },
  openGraph: { title: "VetNear для партнерів", url: `${SITE.url}/for-partners`, type: "website" },
};

const VALUE = [
  ["Намір уже сформований", "Користувач бачить профіль тоді, коли шукає конкретну послугу поруч."],
  ["Дії без зайвих кроків", "Телефон і маршрут доступні без реєстрації та рекламних барʼєрів."],
  ["Довіра до профілю", "Джерело, дата перевірки й статус даних показані користувачу відкрито."],
];

const PLANS = [
  {
    name: "Базовий",
    price: "Безкоштовно",
    note: "Доступно зараз",
    features: ["Профіль у пошуку й на карті", "Телефон, сайт і маршрут", "Модерація контактів", "Повідомлення про неточності"],
  },
  {
    name: "Verified",
    price: "449 ₴ / місяць",
    note: "Підключаємо вручну після модерації",
    features: ["Усе з базового плану", "Розширений профіль", "Фото, послуги й ціни", "Базова аналітика дій"],
  },
  {
    name: "Promoted",
    price: "За домовленістю",
    note: "Завжди з кінцевою датою",
    features: ["Усе з Verified", "Вища позиція у звичайному пошуку", "Завжди з позначкою «Промо»", "Не діє в термінових запитах"],
  },
];

export default function ForPartnersPage() {
  return (
    <div className={styles.wrap}>
      <section className={styles.partnerHero}>
        <div>
          <p className={styles.kicker}>VetNear для партнерів</p>
          <h1>Станьте помітними саме тоді, коли власнику <em>потрібна допомога</em></h1>
          <p className={styles.lead}>Додайте заклад до перевіреного каталогу Києва. Базовий профіль безкоштовний, а публікація відбувається після модерації.</p>
          <div className={styles.heroActions}><Link href="/add-place" className={styles.action}>Додати заклад <span aria-hidden="true">→</span></Link><a href="#paid" className={styles.secondaryAction}>Запит на Verified</a></div>
          <p className={styles.small}>Форма займає близько двох хвилин. Оплата не потрібна.</p>
        </div>
        <div className={styles.clinicPrint} aria-hidden="true">
          <Image src="/atlas/service-clinic.webp" width={240} height={240} alt="" unoptimized />
        </div>
      </section>

      <section className={styles.values} aria-label="Переваги VetNear">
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
          <p className={styles.bodyCopy}>Базовий профіль безкоштовний. Verified і Promoted підключаємо після модерації, за вашим запитом. Онлайн-оплату вмикаємо поступово — поки що рахунок виставляємо вручну.</p>
        </div>
        <div className={styles.plans}>
          {PLANS.map((plan, index) => (
            <article key={plan.name} className={styles.plan} data-available={index === 0 || undefined}>
              <div className={styles.planHeader}>
                <h3 className={styles.planName}>{plan.name}</h3>
                {index === 0 && <span className={styles.badge}>Рекомендовано</span>}
              </div>
              <p className={styles.price}>{plan.price}</p>
              <p className={styles.planNote}>{plan.note}</p>
              <ul className={styles.features}>
                {plan.features.map((feature) => <li key={feature} className="flex gap-2"><span aria-hidden="true">✓</span><span>{feature}</span></li>)}
              </ul>
            </article>
          ))}
        </div>
        <p className={styles.small}>
          <strong>Verified</strong> — про довіру: розширений профіль, який ми перевірили.{" "}
          <strong>Promoted</strong> — про помітність: вища позиція з чесною позначкою «Промо».
          Жоден тариф не дає статус 24/7 чи «термінова допомога» — його ми ставимо лише після дзвінка.
          Для мереж із кількома філіями умови індивідуальні. Притулки та зоозахисні організації розміщуються безкоштовно.
        </p>
      </section>

      <section id="paid" className={styles.paid}>
        <div>
          <p className={styles.kicker}>Платні тарифи</p>
          <h2 className={styles.sectionTitle}>Запит на Verified або Promoted</h2>
          <p className={styles.bodyCopy}>Спершу додайте заклад — базовий профіль безкоштовний. Якщо потрібен платний тариф, залиште контакт: ми зателефонуємо або напишемо, узгодимо умови й підключимо тариф вручну.</p>
        </div>
        <PartnerInterestForm />
      </section>

      <section className={styles.verification}>
        <div>
          <p className={styles.kicker}>Перевірка даних</p>
          <h2 className={styles.sectionTitle}>Довіра важливіша за кількість профілів</h2>
        </div>
        <ol className={styles.stages}>
          <li><strong className="text-ink">1. Заявка.</strong> Ви надаєте основні контакти й опис послуг.</li>
          <li><strong className="text-ink">2. Модерація.</strong> VetNear перевіряє назву, адресу, категорію та джерела.</li>
          <li><strong className="text-ink">3. Публікація.</strong> Профіль зʼявляється з видимим статусом і датою перевірки.</li>
          <li><strong className="text-ink">4. Екстрені позначки.</strong> Статус 24/7 або невідкладної допомоги додається тільки після телефонного підтвердження.</li>
        </ol>
      </section>

      <SocialImpact className={styles.impact} />

      <section className={styles.join}>
        <div><h2 className={styles.sectionTitle}>Додайте заклад до VetNear</h2><p className={styles.joinNote}>Почніть із базового профілю. Рішення про платні інструменти можна прийняти пізніше.</p></div>
        <Link href="/add-place" className={styles.joinAction}>Заповнити коротку форму</Link>
      </section>
    </div>
  );
}
