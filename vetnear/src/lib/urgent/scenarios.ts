// «Що сталося?» — five stress scenarios (1.67). Pure data, server-safe.
//
// Each scenario holds a few conservative first steps that vets and public
// health services repeat everywhere, and what to tell the clinic. Never a
// diagnosis, never a dose, never "you can wait". Every clinic scenario ends
// with the same instruction: call now.

export type ScenarioId = "poisoning" | "trauma" | "seizure" | "lost" | "rabies";

export interface UrgentScenario {
  id: ScenarioId;
  /** The chip, two words at most. */
  chip: string;
  title: string;
  /** One sentence: what matters first. */
  lead: string;
  /** Do now, in order. At most four. */
  steps: string[];
  /** The one most dangerous mistake. */
  avoid: string;
  /** Prefills «Що сталося» in the crib sheet. */
  happened?: string;
  /** Extra lines the clinic will ask about in this scenario. */
  ask?: { label: string; value: string }[];
  /** Whether the next step is a vet clinic list. */
  clinics: boolean;
  /** A page that helps beyond the clinic list. */
  link?: { href: string; label: string; external?: boolean };
}

export const SCENARIOS: UrgentScenario[] = [
  {
    id: "poisoning",
    chip: "Отруєння",
    title: "Можливе отруєння",
    lead: "Телефонуйте в клініку зараз, навіть якщо тварина поводиться звично: деякі речовини діють через години.",
    steps: [
      "Приберіть від тварини залишки того, що вона зʼїла або лизнула.",
      "Збережіть упаковку, етикетку чи фото — лікар спитає назву і склад.",
      "Запишіть, коли це сталося і скільки приблизно потрапило всередину.",
    ],
    avoid: "Не викликайте блювання і не давайте молоко, олію, вугілля чи ліки без вказівки лікаря.",
    happened: "Можливе отруєння: що саме, коли і скільки",
    ask: [{ label: "Що зʼїла чи лизнула", value: "Назва, склад і кількість — упаковку візьміть із собою" }],
    clinics: true,
  },
  {
    id: "trauma",
    chip: "Травма, кров",
    title: "Травма або кровотеча",
    lead: "Зупиніть кровотечу тиском і їдьте; про вас краще попередити клініку дорогою.",
    steps: [
      "Притисніть рану чистою тканиною чи бинтом і тримайте; промокло — кладіть новий шар зверху.",
      "Переносьте обережно, підтримуючи спину й шию; велику тварину — на ковдрі, як на ношах.",
      "Від болю навіть спокійна тварина може вкусити — тримайте обличчя подалі від морди.",
    ],
    avoid: "Не давайте знеболювальне з домашньої аптечки: багато людських ліків отруйні для тварин.",
    happened: "Травма або кровотеча: що сталося і коли",
    clinics: true,
  },
  {
    id: "seizure",
    chip: "Судоми, не ходить",
    title: "Судоми або тварина не може ходити",
    lead: "Під час нападу головне — безпечне місце довкола і час на годиннику.",
    steps: [
      "Не тримайте тварину й нічого не кладіть їй у рот; відсуньте гострі й тверді предмети.",
      "Засічіть час. Напад понад 5 хвилин або кілька поспіль — їдьте негайно.",
      "Якщо раптом не встає чи тягне лапи — не змушуйте йти, переносьте на рівній твердій поверхні.",
    ],
    avoid: "Не лийте воду в рот і не давайте ліки під час нападу.",
    happened: "Судоми або не може ходити: коли почалося, скільки тривало",
    ask: [{ label: "Тривалість нападу", value: "Скільки хвилин і чи повторювався" }],
    clinics: true,
  },
  {
    id: "lost",
    chip: "Загубилася",
    title: "Загубилася тварина",
    lead: "Перші години найважливіші: шукайте поруч і одразу розкажіть про пропажу.",
    steps: [
      "Обійдіть найближчі двори, підвали й укриття — налякані тварини часто ховаються неподалік.",
      "Кличте знайомим голосом, візьміть ласощі чи улюблену іграшку.",
      "Зробіть оголошення з фото й телефоном і повідомте найближчі ветклініки та притулки.",
    ],
    avoid: "Не женіться за твариною, яку побачили: присядьте й кличте спокійно, щоб вона не втекла далі.",
    clinics: false,
    link: { href: "/lost-found", label: "Зробити оголошення" },
  },
  {
    id: "rabies",
    chip: "Підозра на сказ",
    title: "Укус або підозра на сказ",
    lead: "Якщо тварина вкусила чи подряпала людину — спершу допомога людині, того ж дня.",
    steps: [
      "Промийте місце укусу чи подряпини водою з милом 10–15 хвилин.",
      "Того ж дня зверніться до медичного закладу: антирабічна допомога безоплатна, потребу в щепленні визначає лікар.",
      "Тварину, що поводиться дивно, не ловіть і не торкайтеся голими руками; свою відокремте, якщо це безпечно.",
    ],
    avoid: "Не відкладайте звернення «подивитися, як буде»: рішення про щеплення ухвалює лікар.",
    happened: "Укус або дивна поведінка тварини: коли і за яких обставин",
    clinics: true,
    link: { href: "/kyiv-updates#animal-bite", label: "Пункти антирабічної допомоги" },
  },
];

export function scenarioById(id: string | null | undefined): UrgentScenario | null {
  return SCENARIOS.find((scenario) => scenario.id === id) ?? null;
}

/** Where a scenario chip leads: clinic scenarios open the urgent list with steps on top. */
export function scenarioHref(scenario: UrgentScenario): string {
  return scenario.clinics ? `/nearby?intent=urgent&need=${scenario.id}` : scenario.link?.href ?? "/nearby?intent=urgent";
}

/** Plain text for «Скопіювати» and «Надіслати собі». */
export function scenarioText(scenario: UrgentScenario): string {
  return [
    scenario.title,
    scenario.lead,
    ...scenario.steps.map((step, index) => `${index + 1}. ${step}`),
    `Не робіть: ${scenario.avoid}`,
  ].join("\n");
}
