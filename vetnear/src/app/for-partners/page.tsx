import type { Metadata } from "next";
import Link from "next/link";
import { PartnerProgram } from "@/components/PartnerProgram";
import { Prop } from "@/components/kinds/Prop";
import kinds from "@/components/kinds/kinds.module.css";
import { SocialImpact } from "@/components/SocialImpact";
import { branchDirectory } from "@/lib/partners/branches";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import { OG_BASE, SITE } from "@/lib/seo";
import s from "@/components/PartnerDesk.module.css";
import p from "@/components/PartnerProgram.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Для партнерів: заклад в атласі",
  description: "Безкоштовна картка закладу для тварин на мапі Києва: телефон, адреса, маршрут і дата перевірки.",
  alternates: { canonical: "/for-partners" },
  openGraph: { ...OG_BASE, title: "«Ветнір» для партнерів", url: SITE.url + "/for-partners" },
};

export default async function ForPartnersPage() {
  const { places } = await getPublicPlaces();
  return <div className={s.page}>
    <section className={`${kinds.set} ${p.hero}`} data-prop="partners" data-prop-zone="">
      <div>
        <h1>Вас знайдуть поруч. І подзвонять.</h1>
        <p>Безкоштовна картка вашого закладу на мапі Києва: телефон, адреса, маршрут і дата перевірки. Дзвінок іде прямо до вас, без посередника.</p>
        <a className={p.go} href="#branch-desk">Знайти свій заклад</a>
      </div>
      <Prop name="partners" className={p.heroProp} eager />
    </section>
    <section className={p.promises} aria-label="Чому це чесно">
      <div><h2>Довіра видима</h2><p>Біля назви стоїть спосіб і дата перевірки. Людина бачить, що даним можна вірити, ще до дзвінка.</p></div>
      <div><h2>Терміновість не продається</h2><p>Коли тварині погано, порядок клінік визначають відстань і перевірені дані. Гроші на нього не впливають.</p></div>
      <div><h2>Картку веде людина</h2><p>Знайшли помилку або змінили графік? Напишіть, модератор перевірить і виправить.</p></div>
    </section>
    <PartnerProgram branches={branchDirectory(places)} />
    <section className={s.pricing} id="pricing" aria-labelledby="plans-title">
      <h2 id="plans-title">Умови розміщення</h2>
      <p>Базовий профіль безкоштовний. За бажанням можна обговорити додаткові можливості.</p>
      <div className={s.lines}>
        <div><h3>Базовий</h3><p>Пошук, мапа, телефон, сайт, маршрут і повідомлення про неточності.</p><b>Безкоштовно</b><Link href="/add-place">Знайти філію</Link></div>
        <div><h3>Розширений <small>Verified</small></h3><p>Базовий профіль, фото, послуги, ціни й аналітика дій. Передоплата на 1, 3, 6 або 12 місяців.</p><b>449 ₴ / місяць</b><Link href="/add-place?plan=verified">Обговорити план</Link></div>
        <div><h3>Просування <small>Promoted</small></h3><p>Розширений профіль і вища позиція з позначкою у звичайному пошуку. На 1 або 3 місяці.</p><b>За домовленістю</b><Link href="/add-place?plan=promoted">Обговорити план</Link></div>
        <div><h3>Для мережі</h3><p>Кожну адресу й можливість прийому перевіряємо окремо.</p><b>Індивідуально</b><Link href="/add-place?plan=network">Обговорити мережу</Link></div>
      </div>
      <div className={s.fine}><h3>Як працює перевірка</h3><div>
        <details open><summary>Чи впливає оплата на термінову допомогу?</summary><p>У термінових запитах платне просування не працює. Жоден тариф не дає позначку 24/7. Verified — назва тарифу. Прийом підтверджуємо окремим дзвінком у філію.</p></details>
        <details><summary>Мій заклад уже є на мапі. Звідки?</summary><p>Ми збираємо публічні дані: сайти закладів і відкриту мапу OpenStreetMap. Такі записи позначені як неперевірені. Знайдіть свій і підтвердьте, що дані правильні.</p></details>
        <details><summary>Коли запрацюють записи, нагадування й залишки?</summary><p>Поки що їх немає, і дат ми не обіцяємо. Спершу збираємо, що потрібно закладам найбільше. Позначені вами функції побачить людина, яка планує розробку.</p></details>
        <details><summary>Що відбудеться після заявки?</summary><p>Ви отримаєте номер. Модератор перевірить адресу, контакти, категорію та зв’язок представника з філією. Не потрібно платити за базовий профіль. Для притулків і зоозахисних організацій розміщення безкоштовне.</p></details>
        <details><summary>Коли потрібно платити?</summary><p>Тільки за погоджений додатковий план. Поки онлайн-оплату підключаємо, рахунок виставляємо вручну, тариф активуємо після надходження коштів. Заявка не створює платежу.</p></details>
      </div></div>
    </section>
    <SocialImpact className={s.impact} />
  </div>;
}
