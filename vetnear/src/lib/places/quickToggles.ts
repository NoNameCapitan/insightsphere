import type { Place } from "@/lib/types";
import { FRESH_WINDOW_DAYS } from "@/lib/data/freshness";
import { hasCallablePhone, hasRoundTheClockEvidence } from "@/lib/urgent/priority";

/**
 * 1.67 quick toggles, shared by the search list and the place map.
 *
 * «24/7» passes only a schedule confirmed on the card or the place's own
 * statement shown there — never an open-map tag, which nobody checked
 * (docs/PRODUCT_CHARTER_UK.md). «З телефоном» needs a number we can dial.
 */
export type QuickToggle = "phone" | "allDay";

export function passesQuickToggles(place: Place, on: Partial<Record<QuickToggle, boolean>>, now = new Date()): boolean {
  return (!on.phone || hasCallablePhone(place)) && (!on.allDay || hasRoundTheClockEvidence(place, now));
}

/** The map's three toggles: «Тільки перевірені» is the map's own checked-record rule. */
export type MapToggle = "checked" | QuickToggle;
export const MAP_TOGGLES: { key: MapToggle; label: string }[] = [
  { key: "checked", label: "Тільки перевірені" },
  { key: "phone", label: "З телефоном" },
  { key: "allDay", label: "24/7" },
];
export const NO_MAP_TOGGLES: Record<MapToggle, boolean> = { checked: false, phone: false, allDay: false };

/** The list's three toggles, each a URL filter (fresh=1, phone=1, allDay=1). */
export const LIST_TOGGLES: { key: "fresh" | QuickToggle; label: string; hint: string }[] = [
  { key: "fresh", label: "Перевірені нещодавно", hint: `перевірка картки за останні ${FRESH_WINDOW_DAYS} днів` },
  { key: "phone", label: "Є телефон", hint: "лише з робочим номером" },
  { key: "allDay", label: "24/7", hint: "підтверджений цілодобовий графік або слова закладу, позначені на картці" },
];

/** Said wherever «24/7» leaves nothing: why open-map tags do not count. */
export const ALL_DAY_NOT_FROM_OPEN_MAP = "Позначок «24/7» з відкритої мапи не рахуємо: їх ніхто не перевіряв.";
