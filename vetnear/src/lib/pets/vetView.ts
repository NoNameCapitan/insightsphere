import { ANIMAL_LABELS } from "@/lib/labels";
import { plural } from "@/lib/text/plural";
import type { PetProfile } from "@/lib/types";

/**
 * 1.67 · «Показати лікарю»: what a vet asks first, from the owner's own card,
 * in the order it is asked. Missing facts say «не вказано» — never «немає»:
 * an empty allergy field is not proof of no allergy.
 */
export interface VetLine { label: string; value: string; note?: string }
export interface VetSheet {
  name: string;
  summary: string;
  photoUrl?: string;
  allergies: string | null;
  emergency: string | null;
  chronic: string | null;
  lines: VetLine[];
}

const SEX_WORD: Record<string, string | null> = { male: "хлопчик", female: "дівчинка", unknown: null };
const NOT_GIVEN = "не вказано";
const kg = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 2 });

function day(iso?: string | null): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const parsed = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function formatDay(iso?: string | null): string | null {
  const parsed = day(iso);
  return parsed ? `${String(parsed.getUTCDate()).padStart(2, "0")}.${String(parsed.getUTCMonth() + 1).padStart(2, "0")}.${parsed.getUTCFullYear()}` : null;
}

function years(n: number) { return `${n} ${plural(n, "рік", "роки", "років")}`; }
function months(n: number) { return `${n} ${plural(n, "місяць", "місяці", "місяців")}`; }

/** From the birth date when known; an age typed by hand is marked as approximate. */
export function petAgeText(pet: Pick<PetProfile, "birthDate" | "ageYears" | "ageMonths">, now = new Date()): string | null {
  const birth = day(pet.birthDate);
  let total: number | null = null;
  if (birth) {
    total = (now.getUTCFullYear() - birth.getUTCFullYear()) * 12 + now.getUTCMonth() - birth.getUTCMonth()
      - (now.getUTCDate() < birth.getUTCDate() ? 1 : 0);
  } else if (pet.ageYears != null || pet.ageMonths != null) {
    total = (pet.ageYears ?? 0) * 12 + (pet.ageMonths ?? 0);
  }
  if (total == null || total < 0) return null;
  const y = Math.floor(total / 12);
  const m = total % 12;
  const text = y === 0 ? (m === 0 ? "до місяця" : months(m)) : m && y < 3 ? `${years(y)} ${months(m)}` : years(y);
  return birth ? text : `≈ ${text}`;
}

function latest<T extends { date: string }>(items?: T[]): T | null {
  return [...(items ?? [])].filter((item) => day(item.date)).sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
}

export function vetSheet(pet: PetProfile, now = new Date()): VetSheet {
  const summary = [ANIMAL_LABELS[pet.animalType], pet.breed?.trim(), SEX_WORD[pet.sex ?? "unknown"], petAgeText(pet, now)]
    .filter(Boolean).join(" · ");
  const lines: VetLine[] = [];
  const weighed = latest(pet.weightHistory);
  const weight = weighed ? weighed.weightKg : pet.weightKg;
  lines.push(weight != null
    ? { label: "Вага", value: `${kg.format(weight)} кг`, note: weighed ? formatDay(weighed.date) ?? undefined : undefined }
    : { label: "Вага", value: NOT_GIVEN });
  const shot = latest(pet.vaccinations);
  lines.push(shot
    ? { label: "Останнє щеплення", value: shot.name, note: [formatDay(shot.date), shot.nextDate && `наступне ${formatDay(shot.nextDate)}`].filter(Boolean).join(" · ") }
    : { label: "Останнє щеплення", value: NOT_GIVEN });
  const parasites = latest(pet.treatments);
  if (parasites) lines.push({ label: "Від паразитів", value: parasites.name, note: formatDay(parasites.date) ?? undefined });
  if (pet.microchipNumber?.trim()) lines.push({ label: "Мікрочіп", value: pet.microchipNumber.trim() });
  return {
    name: pet.name,
    summary,
    photoUrl: pet.photoUrl,
    allergies: pet.allergies?.trim() || null,
    emergency: pet.emergencyNote?.trim() || null,
    chronic: pet.importantNotes?.trim() || null,
    lines,
  };
}

/** The same sheet as plain text, for «Поділитися» and «Скопіювати». */
export function vetSheetText(pet: PetProfile, now = new Date()): string {
  const sheet = vetSheet(pet, now);
  return [
    `${sheet.name}${sheet.summary ? ` — ${sheet.summary}` : ""}`,
    `Алергії: ${sheet.allergies ?? NOT_GIVEN}`,
    sheet.emergency && `Важливо в невідкладній ситуації: ${sheet.emergency}`,
    sheet.chronic && `Хронічні стани: ${sheet.chronic}`,
    ...sheet.lines.map((line) => `${line.label}: ${line.value}${line.note ? ` (${line.note})` : ""}`),
    "З медкартки «Ветнір», заповнено власником.",
  ].filter(Boolean).join("\n");
}
