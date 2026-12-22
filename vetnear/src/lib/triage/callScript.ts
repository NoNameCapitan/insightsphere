// "What to say on the phone" — a crib sheet for the call to a vet clinic in an
// urgent situation. Clinics ask the same things every time; under stress people
// forget the weight or the medicine name. We fill in what the medical card
// already knows and leave clear blanks for the rest. No diagnosis, no dosing.

import { ANIMAL_LABELS, districtLabel } from "@/lib/labels";
import { formatCheckDate } from "@/lib/data/quality";
import type { UrgentScenario } from "@/lib/urgent/scenarios";
import type { PetProfile } from "@/lib/types";

export interface CallScriptLine {
  label: string;
  /** Known value from the medical card, or a prompt for what to say. */
  value: string;
  known: boolean;
}

const plural = new Intl.PluralRules("uk");
type Forms = Partial<Record<Intl.LDMLPluralRule, string>> & { many: string };
const word = (n: number, forms: Forms) => `${n} ${forms[plural.select(n)] ?? forms.many}`;
const years = (n: number) => word(n, { one: "рік", few: "роки", many: "років", other: "року" });
const months = (n: number) => word(n, { one: "місяць", few: "місяці", many: "місяців", other: "місяця" });

/** Age from a birth date (preferred) or the stored years/months. */
export function petAgeLabel(pet: Pick<PetProfile, "birthDate" | "ageYears" | "ageMonths">, today = new Date()): string {
  if (pet.birthDate) {
    const [y, m, d] = pet.birthDate.split("-").map(Number);
    if (y && m) {
      let total = (today.getUTCFullYear() - y) * 12 + (today.getUTCMonth() + 1 - m);
      if (d && today.getUTCDate() < d) total -= 1;
      if (total >= 0) return total < 12 ? months(Math.max(total, 0)) : years(Math.floor(total / 12));
    }
  }
  if (pet.ageYears != null && pet.ageYears > 0) return years(pet.ageYears);
  if (pet.ageMonths != null && pet.ageMonths > 0) return months(pet.ageMonths);
  return "";
}

function lastVaccination(pet: PetProfile): string {
  const sorted = [...(pet.vaccinations ?? [])].filter((v) => v.date).sort((a, b) => b.date.localeCompare(a.date));
  const last = sorted[0];
  if (!last) return "";
  const [y, m, d] = last.date.split("-");
  return `${last.name}, ${d}.${m}.${y}`;
}

const kyivDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Kyiv", year: "numeric", month: "2-digit", day: "2-digit" });
const kg = (weight: number) => `${new Intl.NumberFormat("uk-UA").format(weight)} кг`;

/** A backfilled weight may be the last edit but not the latest measurement. */
export function recordedWeight(pet: PetProfile, today = new Date()): string {
  const day = kyivDay.format(today);
  const measured = [...(pet.weightHistory ?? [])].filter((row) => Number.isFinite(row.weightKg) && row.weightKg > 0
    && /^\d{4}-\d{2}-\d{2}$/.test(row.date) && formatCheckDate(row.date) && row.date <= day)
    .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || "").localeCompare(a.createdAt || ""))[0];
  if (measured) return `${kg(measured.weightKg)} · ${formatCheckDate(measured.date)}`;
  return !pet.weightHistory?.length && pet.weightKg && Number.isFinite(pet.weightKg) && pet.weightKg > 0 ? `${kg(pet.weightKg)} · дату не вказано` : "";
}

export function buildCallScript(
  pet: PetProfile | null,
  today = new Date(),
  scenario: Pick<UrgentScenario, "id" | "happened" | "ask"> | null = null,
): CallScriptLine[] {
  const who = pet
    ? [ANIMAL_LABELS[pet.animalType], pet.name, pet.breed, petAgeLabel(pet, today)].filter(Boolean).join(", ")
    : "";
  const health = pet ? [pet.emergencyNote, pet.importantNotes].map((s) => s?.trim()).filter(Boolean).join("; ") : "";
  const vaccine = pet ? lastVaccination(pet) : "";
  const weight = pet ? recordedWeight(pet, today) : "";
  const lines: CallScriptLine[] = [
    { label: "Хто", value: who || "Вид, вік і порода тварини", known: Boolean(who) },
    { label: "Вага", value: weight || "Остання відома вага", known: Boolean(weight) },
    { label: "Що сталося", value: scenario?.happened || "Що саме бачите і коли це почалося", known: false },
    // A scenario names its own questions; without one the swallowed-object line stays, it is the commonest.
    ...(scenario ? (scenario.ask ?? []).map((line) => ({ ...line, known: false }))
      : [{ label: "Що зʼїла чи ковтнула", value: "Назва і скільки — візьміть упаковку з собою", known: false }]),
    { label: "Нотатка власника", value: health || "Що лікарю варто знати", known: Boolean(health) },
    { label: "Алергії", value: pet?.allergies?.trim() || "Чи є алергії на ліки", known: Boolean(pet?.allergies?.trim()) },
  ];
  if (vaccine) lines.push({ label: "Останнє щеплення", value: vaccine, known: true });
  if (pet?.preferredDistrict) lines.push({ label: "Звідки їдете", value: districtLabel(pet.preferredDistrict), known: true });
  return lines;
}

/** Questions worth asking the clinic before you leave. */
export const CALL_QUESTIONS = [
  "Чи приймає лікар зараз і скільки чекати?",
  "Що зробити дорогою, поки ми їдемо?",
  "Чи треба взяти щось із собою — упаковку, аналізи, попередні виписки?",
];

/** Conservative, widely accepted steps while travelling. Never treatment. */
export const ON_THE_WAY = [
  "Не давайте людські ліки й не викликайте блювання без вказівки лікаря.",
  "Транспортуйте обережно: переноска або тверда поверхня при травмі; тримайте в теплі.",
  "Візьміть упаковку того, що тварина зʼїла, і медкартку або фото записів.",
];

export function callScriptText(lines: CallScriptLine[]): string {
  return [
    "Дзвінок у ветклініку — що сказати:",
    ...lines.map((line) => `• ${line.label}: ${line.known ? line.value : "____"}`),
    "",
    "Запитати:",
    ...CALL_QUESTIONS.map((q) => `• ${q}`),
  ].join("\n");
}
