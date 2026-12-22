import type { Metadata } from "next";
import Link from "next/link";
import { PartnerIntake } from "@/components/PartnerIntake";
import { SocialImpact } from "@/components/SocialImpact";
import { branchDirectory } from "@/lib/partners/branches";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import { OG_BASE, SITE } from "@/lib/seo";
import s from "@/components/PartnerDesk.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Для партнерів: заклад в атласі",
  description: "Знайдіть свою філію або подайте заявку на безкоштовне розміщення в атласі Києва.",
  alternates: { canonical: "/for-partners" },
  openGraph: { ...OG_BASE, title: "«Ветнір» для партнерів", url: SITE.url + "/for-partners" },
};

export default async function ForPartnersPage() {
  const { places } = await getPublicPlaces();
  return <div className={s.page}>
    <PartnerIntake branches={branchDirectory(places)} initial={null} unavailable={false} embedded />
    <section className={s.pricing} id="pricing" aria-labelledby="plans-title">
      <h2 id="plans-title">Умови розміщення</h2>
      <p>Базовий профіль безкоштовний. За бажанням можна обговорити додаткові можливості.</p>
      <div className={s.lines}>
        <div><h3>Базовий</h3><p>Пошук, мапа, телефон, сайт, маршрут і повідомлення про неточності.</p><b>Безкоштовно</b><Link href="/add-place">Знайти філію →</Link></div>
        <div><h3>Розширений <small>Verified</small></h3><p>Базовий профіль, фото, послуги, ціни й аналітика дій. Передоплата на 1, 3, 6 або 12 місяців.</p><b>449 ₴ / місяць</b><Link href="/add-place?plan=verified">Обговорити план →</Link></div>
        <div><h3>Просування <small>Promoted</small></h3><p>Розширений профіль і вища позиція з позначкою у звичайному пошуку. На 1 або 3 місяці.</p><b>За домовленістю</b><Link href="/add-place?plan=promoted">Обговорити план →</Link></div>
        <div><h3>Для мережі</h3><p>Кожну адресу й можливість прийому перевіряємо окремо.</p><b>Індивідуально</b><Link href="/add-place?plan=network">Обговорити мережу →</Link></div>
      </div>
      <div className={s.fine}><h3>Як працює перевірка</h3><div>
        <details open><summary>Чи впливає оплата на термінову допомогу?</summary><p>У термінових запитах платне просування не працює. Жоден тариф не дає позначку 24/7. Verified — назва тарифу. Прийом підтверджуємо окремим дзвінком у філію.</p></details>
        <details><summary>Що відбудеться після заявки?</summary><p>Ви отримаєте номер. Модератор перевірить адресу, контакти, категорію та зв’язок представника з філією. Не потрібно платити за базовий профіль. Для притулків і зоозахисних організацій розміщення безкоштовне.</p></details>
        <details><summary>Коли потрібно платити?</summary><p>Тільки за погоджений додатковий план. Поки онлайн-оплату підключаємо, рахунок виставляємо вручну, тариф активуємо після надходження коштів. Заявка не створює платежу.</p></details>
      </div></div>
    </section>
    <SocialImpact className={s.impact} />
  </div>;
}
