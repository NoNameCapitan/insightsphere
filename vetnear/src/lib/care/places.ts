// Shelters, boarding and volunteer points (1.70). Pure, server-safe.
//
// People say «притулок» about four different things. A card names which one it
// is, whether it takes animals now, and on whose word. Whatever we do not know
// is said as unknown: a full shelter shown as open costs an animal a day.
import { kyivDaysSince, FRESH_WINDOW_DAYS } from "@/lib/data/freshness";
import { isValidUaPhone } from "@/lib/data/quality";
import type { CareIntake, CareKind, Place, PlaceCategory } from "@/lib/types";

export const CARE_CATEGORIES: readonly PlaceCategory[] = ["shelter", "pet_boarding", "animal_volunteer_help"];
export const isCareCategory = (category: PlaceCategory | "all"): boolean => (CARE_CATEGORIES as readonly string[]).includes(category);

export const CARE_KIND_LABEL: Record<CareKind, string> = {
  shelter: "Притулок",
  municipal: "Муніципальний притулок",
  temporary: "Тимчасова перетримка",
  volunteer: "Волонтерський пункт",
};

/** What kind it is; an open-map record is only as precise as its category. */
export function careKind(place: Place): CareKind | null {
  if (place.care) return place.care.kind;
  if (place.category === "shelter") return "shelter";
  if (place.category === "pet_boarding") return "temporary";
  return place.category === "animal_volunteer_help" ? "volunteer" : null;
}

export interface CareIntakeView { state: CareIntake; label: string; note: string }

const INTAKE_LABEL: Record<CareIntake, string> = {
  open: "Приймає нових тварин",
  by_arrangement: "Приймає лише за домовленістю",
  closed: "Нових тварин не приймає",
  unknown: "Чи приймає зараз, невідомо",
};

/** Boarding takes guests, not surrendered animals: its «unknown» is about a free place. */
export function careIntake(place: Place): CareIntakeView | null {
  const kind = careKind(place);
  if (!kind) return null;
  const state = place.care?.intake ?? "unknown";
  const label = kind === "temporary" && state === "unknown" ? "Чи є місце, спитайте телефоном" : INTAKE_LABEL[state];
  return { state, label, note: place.care?.intakeNote ?? (place.phone ? "Зателефонуйте, перш ніж їхати." : "Телефону в записі немає. Не везіть тварину без домовленості.") };
}

/** «Волонтер підтвердив нещодавно»: a dated confirmation by a named volunteer, at most 30 days old. */
export function volunteerConfirmed(place: Place, now = new Date()): boolean {
  const by = place.care?.volunteerConfirmedBy?.trim();
  const age = kyivDaysSince(place.care?.volunteerConfirmedAt?.slice(0, 10), now);
  return Boolean(by) && age !== null && age < FRESH_WINDOW_DAYS;
}

export type CareNeed = "give" | "take";
export const careNeed = (value: string | null | undefined): CareNeed | null => value === "give" || value === "take" ? value : null;

/** What a shelter asks on the phone; copied as a template to fill in. */
export const GIVE_SCRIPT: readonly string[] = [
  "Хто це: собака чи кіт, вік, стать, вага",
  "Чи є щеплення, стерилізація, чип, паспорт",
  "Характер: діти, інші тварини, чи кусається",
  "Хвороби й ліки",
  "Чому шукаєте нове місце і скільки можете тримати тварину в себе",
  "Ваш район і телефон",
];
export const giveScriptText = () => ["Шукаю місце для тварини:", ...GIVE_SCRIPT.map((line) => `• ${line}: ____`)].join("\n");

export interface CareCall { place: Place; phone: string; note: string }

/** Whom to ring for each need, from checked records only; a shelter that says «не приймаємо» is not offered for «віддати». */
export function careCalls(places: readonly Place[], need: CareNeed): CareCall[] {
  return places.flatMap((place) => {
    if (place.category !== "shelter" || !place.care) return [];
    const phone = need === "take" ? place.care.adoptionPhone ?? place.phone : place.phone;
    if (!phone || !isValidUaPhone(phone)) return [];
    if (need === "give") return place.care.intake === "closed" ? [] : [{ place, phone, note: INTAKE_LABEL[place.care.intake] }];
    return [{ place, phone, note: place.care.visit ?? "Про візит домовтеся телефоном." }];
  });
}

/** Happy Paw, a national charity: pages read on 23.12.2026. */
export const HAPPY_PAW = {
  rehome: "https://happypaw.ua/ua/arrange_animal",
  adopt: "https://happypaw.ua/ua/shelter",
  directory: "https://happypaw.ua/ua/zoo-organization",
} as const;

export function careMapsSearch(category: PlaceCategory, cityName: string): string {
  const what = category === "pet_boarding" ? "готель для тварин" : "притулок для тварин";
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${what} ${cityName}`)}`;
}
