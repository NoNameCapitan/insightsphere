// «Зберегти номер» and «Надіслати» (1.67). Pure, server-safe.
//
// What leaves the device is the place itself: its name, number, address and
// public page. Never the reader's location, search query, pet or call log.
import { cityById } from "@/lib/cities";
import { trustStatus } from "@/lib/data/freshness";
import { displayPhone } from "@/lib/places/phone";
import type { Place } from "@/lib/types";

export type ContactPlace = Pick<Place, "id" | "slug" | "name" | "phone" | "address" | "city">;

/** The public page of a place, from its canonical slug only. */
export function publicPlacePath(slug: string): string {
  return "/place/" + encodeURIComponent(slug);
}

function cityName(place: Pick<Place, "city">): string | null {
  return cityById(place.city)?.name ?? null;
}

/** Street and city on one line, without repeating a city the address already names. */
export function placeAddressLine(place: Pick<Place, "address" | "city">): string | null {
  const street = place.address?.trim() || null;
  const city = cityName(place);
  if (!street) return city;
  if (!city || street.toLowerCase().includes(city.toLowerCase())) return street;
  return `${street}, ${city}`;
}

/** Three short lines a person can read in a messenger and dial from. */
export function placeShareText(place: ContactPlace): string {
  return [place.name.trim(), place.phone ? displayPhone(place.phone) : null, placeAddressLine(place)]
    .filter(Boolean)
    .join("\n");
}

/** RFC 6350 text escaping: backslash, comma, semicolon and line breaks. */
export function escapeVCard(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/**
 * A vCard 3.0 contact: the format both iPhone and Android contacts open.
 * The note says how fresh the number is, so the contact stays honest later.
 */
export function buildVCard(place: ContactPlace & Partial<Place>, { url, now = new Date() }: { url?: string | null; now?: Date } = {}): string {
  const name = escapeVCard(place.name.trim());
  const status = trustStatus(place as Place, now);
  const checked = status.checked ? `${status.label.toLowerCase()}, перевірка ${status.checked}` : status.label.toLowerCase();
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${name};;;;`,
    `FN:${name}`,
    `ORG:${name}`,
    "X-ABShowAs:COMPANY",
    place.phone ? `TEL;TYPE=WORK,VOICE:${place.phone.replace(/[^+\d]/g, "")}` : null,
    place.address?.trim() ? `ADR;TYPE=WORK:;;${escapeVCard(place.address.trim())};${escapeVCard(cityName(place) ?? "")};;;Україна` : null,
    url ? `URL:${url}` : null,
    `NOTE:${escapeVCard(`Ветнір: ${checked}. Перед виїздом зателефонуйте і запитайте, чи приймуть зараз.`)}`,
    "END:VCARD",
  ];
  return lines.filter((line): line is string => line !== null).join("\r\n") + "\r\n";
}

/** A file name the phone shows in its download bar: latin, short, no spaces. */
export function vcardFileName(place: Pick<Place, "id" | "slug">): string {
  const base = (place.slug || place.id || "vetnir").toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
  return `${base || "vetnir"}.vcf`;
}
