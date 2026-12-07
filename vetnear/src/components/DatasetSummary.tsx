// Small, honest production dataset summary. Counts are derived from
// the bundled dataset so the numbers stay correct if the data changes.
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { hasPhoneConfirmedEmergency } from "@/lib/data/verification";
import { PLACES } from "@/lib/data/places";
import type { PlaceCategory } from "@/lib/types";

/** One, few (2–4), many. */
const ORDER: { category: PlaceCategory; label: [string, string, string] }[] = [
  { category: "veterinary_clinic", label: ["ветклініка", "ветклініки", "ветклінік"] },
  { category: "pet_store", label: ["зоомагазин", "зоомагазини", "зоомагазинів"] },
  { category: "vet_pharmacy", label: ["ветаптека", "ветаптеки", "ветаптек"] },
  { category: "grooming", label: ["салон грумінгу", "салони грумінгу", "салонів грумінгу"] },
  { category: "pet_boarding", label: ["перетримка", "перетримки", "перетримок"] },
  { category: "shelter", label: ["притулок", "притулки", "притулків"] },
  { category: "dog_training", label: ["школа дресури", "школи дресури", "шкіл дресури"] },
  { category: "pet_friendly_place", label: ["місце, дружнє до тварин", "місця, дружні до тварин", "місць, дружніх до тварин"] },
];
const plurals = new Intl.PluralRules("uk");
const counted = (n: number, [one, few, many]: [string, string, string]) => {
  const form = plurals.select(n);
  return `${n} ${form === "one" ? one : form === "few" ? few : many}`;
};

export function DatasetSummary({ className = "" }: { className?: string }) {
  const publicPlaces = PLACES.filter(isSearchablePublicPlace);
  const verifiedCount = publicPlaces.filter((p) => p.verificationStatus === "verified").length;
  const reviewCount = publicPlaces.filter((p) => p.verificationStatus === "needs_review").length;
  const counts = publicPlaces.reduce<Partial<Record<PlaceCategory, number>>>((m, p) => {
    m[p.category] = (m[p.category] ?? 0) + 1;
    return m;
  }, {});
  const parts = ORDER.filter(({ category }) => (counts[category] ?? 0) > 0).map(
    ({ category, label }) => counted(counts[category] ?? 0, label),
  );
  const emergencyNote = hasPhoneConfirmedEmergency(PLACES)
    ? "Невідкладну допомогу підтверджено дзвінком."
    : "Невідкладні/цілодобові заклади додаються тільки після підтвердження дзвінком.";

  return (
    <section className={`container-px mx-auto max-w-3xl ${className}`}>
      <p>
        <strong className="text-ink">База «Поруч» у Києві: {counted(publicPlaces.length, ["місце", "місця", "місць"])}.</strong>{" "}
        {verifiedCount} перевірено за публічними джерелами, {reviewCount} очікують ручної перевірки.{" "}
        Це {parts.join(", ")}. Перед візитом зателефонуйте. {emergencyNote}
      </p>
    </section>
  );
}
