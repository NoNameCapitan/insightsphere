// What we would like to build for each trade (1.69). None of it works yet and
// the page says so; a partner's choice only tells us where to begin.
import type { PropName } from "@/components/kinds/kindLook";

export interface Automation { id: string; title: string; how: string }
export interface Trade { id: string; prop: PropName; label: string; today: string; plans: Automation[] }

export const TRADES: Trade[] = [
  { id: "clinic", prop: "clinic", label: "Ветклініка", today: "Позначка невідкладного прийому після нашого дзвінка до вас. Її не можна купити.", plans: [
    { id: "clinic-visits", title: "Запис на прийом із картки", how: "Власник обирає вільний час, адміністратор підтверджує одним натисканням." },
    { id: "clinic-missed", title: "Пропущений дзвінок не губиться", how: "Людина лишає номер і причину, ви бачите чергу й передзвонюєте." },
    { id: "clinic-reminders", title: "Нагадування про щеплення", how: "Власник отримує нагадування за датою з медкартки тварини." },
    { id: "clinic-duty", title: "Графік чергувань без дзвінків від нас", how: "Змінюєте чергування у себе, картка оновлюється з датою зміни." },
  ] },
  { id: "pharmacy", prop: "pharmacy", label: "Ветаптека", today: "Доставка й самовивіз у картці, щоб телефонували лише по суті.", plans: [
    { id: "pharmacy-ask", title: "Запит, чи є препарат", how: "Покупець надсилає назву, ви відповідаєте «є» або «немає»." },
    { id: "pharmacy-stock", title: "Залишки з облікової програми", how: "Наявність підтягується файлом або через вашу програму." },
    { id: "pharmacy-hold", title: "Резерв на кілька годин", how: "Препарат чекає на людину, доки вона їде." },
  ] },
  { id: "store", prop: "store", label: "Зоомагазин", today: "Доставка й самовивіз у картці, посилання на ваш сайт.", plans: [
    { id: "store-prices", title: "Товари й ціни з вашого файлу", how: "Завантажуєте таблицю, картка показує актуальне з датою оновлення." },
    { id: "store-refill", title: "Нагадування, коли корм закінчується", how: "Покупець сам вмикає нагадування й повертається до вас." },
    { id: "store-hold", title: "Резерв у магазині", how: "Замовлення чекає на касі, без окремого інтернет-магазину." },
  ] },
  { id: "grooming", prop: "grooming", label: "Грумінг", today: "Перелік послуг і тварин у картці, запис телефоном.", plans: [
    { id: "grooming-book", title: "Запис за породою й вагою", how: "Тривалість візиту рахується сама, без уточнень у листуванні." },
    { id: "grooming-gap", title: "Скасовані години не пропадають", how: "Вільний час пропонується тим, хто чекає в черзі." },
    { id: "grooming-again", title: "Нагадування про наступну стрижку", how: "Клієнт отримує його через строк, який ви порадили." },
  ] },
  { id: "boarding", prop: "boarding", label: "Перетримка", today: "Умови, тварини й телефон у картці.", plans: [
    { id: "boarding-calendar", title: "Календар вільних місць", how: "Власник бачить вільні дати ще до дзвінка." },
    { id: "boarding-card", title: "Заявка з медкарткою", how: "Щеплення, корм і звички приходять разом із заявкою." },
    { id: "boarding-daily", title: "Щоденна звістка власнику", how: "Фото й два слова про день, без окремого чату." },
  ] },
];

const TITLES = new Map(TRADES.flatMap((t) => t.plans.map((p) => [p.id, `${t.label}: ${p.title}`] as const)));

/** The note that travels with a partner's request, so a person reads the choice in words. */
export function wishNote(ids: string[]): string | undefined {
  const words = ids.flatMap((id) => TITLES.get(id) ?? []);
  return words.length ? `Цікавлять майбутні функції: ${words.join("; ")}`.slice(0, 1000) : undefined;
}
