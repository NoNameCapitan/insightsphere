// How a Ukrainian number is read aloud and dialled inside the country.
// "+380975639279" → "097 563 92 79", "+380800351088" → "0 800 351 088".
// Anything else is shown as it was written: a number is never guessed.
export function localPhone(phone: string): string {
  const digits = phone.replace(/[\s()-]/g, "").match(/^(?:\+?38)?(0\d{9})$/)?.[1];
  if (!digits) return phone;
  return digits.startsWith("0800")
    ? `0 800 ${digits.slice(4, 7)} ${digits.slice(7)}`
    : `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 8)} ${digits.slice(8)}`;
}

/** How many of the listed places answer on the same number (a network's hotline). */
export function sharedNumbers(places: { phone?: string }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const { phone } of places) if (phone) counts.set(phone, (counts.get(phone) ?? 0) + 1);
  return counts;
}
