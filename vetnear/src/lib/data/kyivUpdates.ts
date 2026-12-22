export type KyivInfoKind = "event" | "safety" | "campaign" | "service";
export interface KyivUpdateSource { label: string; url: string }
export interface KyivOperationalUpdate {
  id: string; date: string; status: "confirmed" | "source_checked";
  title: string; area: string; summary: string; whyItMatters: string; action: string;
  sources: KyivUpdateSource[]; related?: { href: string; label: string };
}
export interface KyivInfoItem {
  id: string; kind: KyivInfoKind; dateLabel: string; title: string; summary: string;
  sources: KyivUpdateSource[]; activeFrom?: string; activeUntil?: string;
  area: string; actionLabel: string; actionHref?: string;
  /** Without a new verified date a postponement must never expire into a scheduled event. */
  scheduleStatus?: "scheduled" | "postponed" | "cancelled";
}

export const KYIV_UPDATES_AS_OF = "2026-11-23";

// A dated editorial snapshot, never the source of a live status or route.
export const KYIV_OPERATIONAL_UPDATES: KyivOperationalUpdate[] = [
  {
    id: "hau-temporarily-paused", date: "2026-11-23", status: "source_checked",
    title: "Служба порятунку HAU повідомляє про призупинення роботи",
    area: "Київ та Київська область",
    summary: "На момент перевірки Help Animals Of Ukraine попереджала про тимчасову зупинку діяльності. Дату відновлення служба не назвала.",
    whyItMatters: "Опис попередніх виїздів на сайті не означає, що бригада зараз приймає виклики.",
    action: "Не очікуйте виїзду HAU. Якщо тварині потрібне лікування, зв’яжіться з ветклінікою; для знайденої тварини скористайтеся окремим розділом допомоги.",
    related: {href: "/lost-found", label: "Допомога знайденій тварині"},
    sources: [{label: "Оголошення служби HAU", url: "https://hau.com.ua/303"}],
  },
  {
    id: "service-disruptions-november", date: "2026-11-20", status: "confirmed",
    title: "Перебої з транспортом і комунальними послугами можуть змінити дорогу до клініки",
    area: "Київ, різні райони · 17, 18 та 20 листопада",
    summary: "Міські служби повідомляли про наслідки атак та зміни руху. Ці зведення описують ситуацію на відповідну дату, а не чинні перекриття чи закриття клінік.",
    whyItMatters: "Позначка на карті не підтверджує, що лікар приймає або що до закладу можна безперешкодно доїхати.",
    action: "Перш ніж їхати, уточніть прийом і вхід телефоном та перевірте поточні міські повідомлення.",
    sources: [
      {label: "17 листопада · повідомлення РДА", url: "https://obolon.kyivcity.gov.ua/news/informatsiia-pro-naslidky-vorozhoi-ataky-na-kyiv-17-lystopada"},
      {label: "18 листопада · міське зведення", url: "https://dnipr.kyivcity.gov.ua/news/vorozha-ataka-na-stolytsiu-18-lystopada"},
      {label: "20 листопада · міське зведення", url: "https://dnipr.kyivcity.gov.ua/news/vorozha-ataka-na-stolytsiu-20-lystopada"},
    ],
  },
  {
    id: "pukhnasti-spravy-desna-sky-opening", date: "2026-11-16", status: "source_checked",
    title: "На Троєщині відкрився зоомагазин «Пухнасті справи»",
    area: "Деснянський район · ТРЦ Desna Sky, вул. Оноре де Бальзака, 85",
    summary: "14 листопада мережа «Велмарт» відкрила тут перший окремий магазин бренду. Мережа опублікувала повідомлення 16 листопада.",
    whyItMatters: "Це адреса для купівлі корму й товарів для тварин, а не пункт ветеринарної допомоги.",
    action: "Відкрийте картку з адресою. Години роботи та можливість зайти з твариною ще не підтверджені.",
    related: {href: "/place/pukhnasti-spravy-desna-sky", label: "Картка зоомагазину"},
    sources: [
      {label: "Повідомлення «Велмарт»", url: "https://velmart.ua/puhnasti-spravy-vidkryly-pershyj-okremyj-magazyn-u-kyyevi/"},
      {label: "Українська Рада Торгових Центрів", url: "https://www.ucsc.org.ua/velmart-vidkryv-pershyj-okremyj-magazyn-puhnasti-spravy-u-kyyevi-v-trcz-desna-sky/"},
    ],
  },
];

const showSources = [
  {label: "Календар організатора", url: "https://ukc.org.ua/vistavki/"},
  {label: "Календар WKU", url: "https://worldkennel.org/schedule.html"},
];
const showConditions = "У календарі Кінологічного клубу України. Адресу, час та умови відвідування уточніть в організатора перед поїздкою.";

/** Discovery window (local dates), not necessarily the dates of the event. */
export const KYIV_INFO_ITEMS: KyivInfoItem[] = [
  {
    id: "kyiv-miniature-pinscher-show", kind: "event", dateLabel: "28 листопада 2026",
    title: "Виставка цвергпінчерів", summary: showConditions, area: "Київ · район не вказано", actionLabel: "Уточнити місце й час",
    sources: showSources, activeFrom: "2026-11-23", activeUntil: "2026-11-28",
  },
  {
    id: "kyiv-labrador-show", kind: "event", dateLabel: "29 листопада 2026",
    title: "Виставка лабрадорів-ретриверів", summary: showConditions, area: "Київ · район не вказано", actionLabel: "Уточнити місце й час",
    sources: showSources, activeFrom: "2026-11-23", activeUntil: "2026-11-29",
  },
  {
    id: "winter-outside-shops", kind: "safety", dateLabel: "17 листопада 2026",
    title: "Чи можна зайти до магазину з твариною?", area: "Київ", actionLabel: "Знайти зоомагазин і зателефонувати", actionHref: "/nearby?category=pet_store",
    summary: "Київські ветеринари радять не залишати тварину прив’язаною біля входу в мороз. Уточніть правила конкретного магазину до візиту.",
    sources: [{label: "Порада київських ветеринарів", url: "https://www.ovm.gov.ua/index.php/1490-bezpeka-tvaryn-u-moroznyi-period-shcho-varto-znaty-vlasnykam-tvaryn-i-zakladam-torhivli"}],
    activeFrom: "2026-11-17", activeUntil: "2027-02-28",
  },
  {
    id: "happy-paw-warmth", kind: "campaign", dateLabel: "12 листопада 2026 — 6 січня 2027",
    title: "«Поділись теплом»: зимовий збір для притулків", area: "Вся Україна · можна долучитися з Києва", actionLabel: "Відкрити умови збору",
    summary: "Happy Paw та EVA за підтримки Purina збирають кошти на утеплення притулків по Україні. Долучитися з Києва можна через офіційну сторінку кампанії.",
    sources: [
      {label: "Умови від Happy Paw", url: "https://happypaw.ua/ua/news/one/38955"},
      {label: "Повідомлення EVA", url: "https://blog.eva.ua/poky-vony-chekayut-na-svoyu-lyudynu-startuvav-zbir-na-teplu-zymu-dlya-tvaryn-u-prytulkah/"},
    ],
    activeFrom: "2026-11-12", activeUntil: "2027-01-06",
  },
  {
    id: "power-coins-2026", kind: "campaign", dateLabel: "до 30 листопада 2026",
    title: "#PowerCoins на допомогу тваринам", area: "Вся Україна", actionLabel: "Перевірити умови кампанії", summary: "Кошти спрямовують на корм, лікування та облаштування притулків для евакуйованих тварин.",
    sources: [{label: "Умови від UAnimals", url: "https://uanimals.org/novyny/partnerstva/uanimals-ta-nbu-vdruhe-zapuskaiut-powercoins-monety-dopomozhut-tvarynam-iaki-postrazhdaly-vid-viyny/"}],
    activeFrom: "2026-09-07", activeUntil: "2026-11-30",
  },
  {
    id: "lost-or-found-resource", kind: "service", dateLabel: "Довідка",
    title: "Шукаєте власника тварини?", area: "Київ", actionLabel: "Відкрити пошук власника", actionHref: "/lost-found",
    summary: "Перевірте оголошення міського реєстру. У розділі знайдених тварин можна також подати повідомлення про знахідку.",
    sources: [{label: "Міський реєстр тварин", url: "https://pets.kyivcity.gov.ua/lost-animals/found"}],
  },
];

const formatter = new Intl.DateTimeFormat("sv-SE", {timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit"});
export function kyivDay(now: Date = new Date()): string {
  return formatter.format(now); // ISO calendar, yyyy-mm-dd, irrespective of device timezone
}

export function itemPhase(item: KyivInfoItem, day: string | null) {
  if (item.scheduleStatus === "postponed" || item.scheduleStatus === "cancelled") return item.scheduleStatus;
  if (!day && (item.activeFrom || item.activeUntil)) return "unknown";
  if (day && item.activeFrom && day < item.activeFrom) return "hidden";
  if (day && item.activeUntil && day > item.activeUntil) return "archived";
  return "visible";
}

export function itemAction(item: KyivInfoItem) {
  return item.scheduleStatus === "postponed" || item.scheduleStatus === "cancelled"
    ? { href: item.sources[0].url, label: "Перевірити статус в організатора" }
    : { href: item.actionHref || item.sources[0].url, label: item.actionLabel };
}

/** Editorial dispatches remain in the dated archive; home shows the last seven Kyiv dates only. */
export function recentDispatches(day: string | null) {
  if (!day) return [];
  const cutoff = new Date(Date.parse(day + "T12:00:00Z") - 6 * 86400000).toISOString().slice(0, 10);
  return KYIV_OPERATIONAL_UPDATES.filter(item => item.date >= cutoff && item.date <= day);
}

/** Null is the static/offline shell's safe fallback: show only undated resources. */
export function activeKyivInfo(day: string | null, featured = false): KyivInfoItem[] {
  const items = KYIV_INFO_ITEMS.filter((item) => itemPhase(item, day) === "visible");
  if (!featured) return items;
  const seen = new Set<KyivInfoKind>();
  return items.filter(({kind}) => {
    if (seen.has(kind)) return false;
    seen.add(kind);
    return true;
  }).slice(0, 3);
}

export const EMERGENCY_VERIFICATION_FIELDS = [
  "Чи є лікар на місці й чи прийме тварину зараз?",
  "Чи потрібен запис або попередній дзвінок?",
  "Які правила прийому під час тривоги?",
  "Чи доступні потрібні обстеження саме цієї ночі?",
  "Чи є живлення, стаціонар і доступний нічний вхід?",
] as const;
