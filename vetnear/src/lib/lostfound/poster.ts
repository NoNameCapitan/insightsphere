// Printable "lost / found" poster and the matching post for local groups.
// Pure functions only: the page renders them, tests pin them.
//
// Practice borrowed from lost-pet services (printable flyer + a ready post for
// neighbourhood groups), adapted to Kyiv and to one safety rule: never print
// every identifying detail — keep one sign back to check who is calling.

import { ANIMAL_LABELS, districtLabel } from "@/lib/labels";
import type { AnimalType, KyivDistrict, PetProfile } from "@/lib/types";
import type { LostFoundCard } from "./store";

export type PosterMode = "lost" | "found";

export interface PosterData {
  mode: PosterMode;
  petName: string;
  animalType: AnimalType;
  breed: string;
  /** Colour, collar, size — what a passer-by can actually see. */
  looks: string;
  district: KyivDistrict;
  /** Street, park, metro station: the last place the pet was seen. */
  place: string;
  /** YYYY-MM-DD */
  date: string;
  contact: string;
  note: string;
  chipped: boolean;
}

export const POSTER_TEAR_TABS = 8;

export function emptyPoster(today: string): PosterData {
  return {
    mode: "lost", petName: "", animalType: "dog", breed: "", looks: "",
    district: "shevchenkivskyi", place: "", date: today, contact: "", note: "", chipped: false,
  };
}

export function posterFromPet(pet: PetProfile, today: string): PosterData {
  return {
    ...emptyPoster(today),
    petName: pet.name,
    animalType: pet.animalType,
    breed: pet.breed ?? "",
    district: pet.preferredDistrict ?? "shevchenkivskyi",
    chipped: Boolean(pet.microchipNumber?.trim()),
  };
}

export function posterFromCard(card: LostFoundCard, today: string): PosterData {
  return {
    ...emptyPoster(today),
    mode: card.mode,
    petName: card.mode === "lost" ? card.petName : "",
    looks: card.mode === "found" ? card.petName : "",
    animalType: card.animalType,
    district: card.district,
    contact: card.contact,
    note: card.note ?? "",
    date: card.createdAt.slice(0, 10) || today,
  };
}

/** Big word on top of the sheet. Gender-neutral on purpose. */
export function posterHeadline(mode: PosterMode): string {
  return mode === "lost" ? "Загубилась тварина" : "Знайдено тварину";
}

export function formatPosterDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

/** "Собака · лабрадор · рудий, червоний нашийник" */
export function posterSummary(data: PosterData): string {
  return [ANIMAL_LABELS[data.animalType], data.breed.trim(), data.looks.trim()].filter(Boolean).join(" · ");
}

/** "Поділ, вул. Ярославська — 3 грудня" */
export function posterWhereWhen(data: PosterData): string {
  const where = [districtLabel(data.district), data.place.trim()].filter(Boolean).join(", ");
  const when = formatPosterDate(data.date);
  return when ? `${where} — ${when}` : where;
}

export function posterIsReady(data: PosterData): { ready: boolean; missing: string[] } {
  const missing: string[] = [];
  if (data.mode === "lost" && !data.petName.trim()) missing.push("імʼя тварини");
  if (!data.looks.trim() && !data.breed.trim()) missing.push("прикмети");
  if (data.contact.replace(/\D/g, "").length < 9) missing.push("телефон");
  return { ready: missing.length === 0, missing };
}

/** Text for Telegram / Viber / Facebook district groups. */
export function posterPostText(data: PosterData): string {
  const lines = [
    data.mode === "lost"
      ? `ЗАГУБИЛАСЬ ТВАРИНА${data.petName.trim() ? `: ${data.petName.trim()}` : ""}`
      : "ЗНАЙДЕНО ТВАРИНУ — шукаємо власника",
    posterSummary(data),
    `${data.mode === "lost" ? "Де і коли бачили востаннє" : "Де і коли знайдено"}: ${posterWhereWhen(data)} (Київ)`,
  ];
  if (data.chipped && data.mode === "lost") lines.push("Тварина чипована.");
  if (data.note.trim()) lines.push(data.note.trim());
  lines.push(
    data.mode === "lost"
      ? "Якщо бачили — телефонуйте, будь ласка, навіть якщо не впевнені."
      : "Впізнали? Телефонуйте — попросимо назвати прикмету, якої немає в оголошенні.",
    `Телефон: ${data.contact.trim()}`,
    "Будь ласка, поширте в групах свого району.",
  );
  return lines.filter(Boolean).join("\n");
}

/** Tear-off strip: two short lines (name or "Знайдено", then the phone). */
export function tearTab(data: PosterData): { name: string; phone: string } {
  return { name: data.mode === "lost" ? data.petName.trim() || "Тварина" : "Знайдено", phone: data.contact.trim() };
}

export function tearTabLabel(data: PosterData): string {
  const { name, phone } = tearTab(data);
  return `${name} · ${phone}`;
}
