import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { isValidUaPhone } from "@/lib/data/quality";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { districtLabel } from "@/lib/labels";
import type { Place } from "@/lib/types";

export type NearbyQuery = Record<string, string | string[] | undefined>;

/** A short, deliberately non-ranked phone book, not a list of providers admitting patients. */
export function guestContacts(query: NearbyQuery, places: Place[] = PLACES, now = new Date()) {
  // The lite view cannot apply radius, live alert policies or complex filters.
  // Do not silently "recover" by showing other clinics as matching those requests.
  const allowed: Record<string, readonly string[]> = {
    intent: ["urgent"], clinics: ["all"], area: ["city"], sort: ["distance"], category: ["veterinary_clinic"],
  };
  if (Object.entries(query).some(([k, v]) => k !== "district" && !(typeof v === "string" && allowed[k]?.includes(v)))) return [];
  const phones = new Set<string>();
  return places.filter(p => ["veterinary_clinic", "emergency_vet"].includes(p.category)
    && (!query.district || query.district === "all" || query.district === p.district)
    && !isDemoPlace(p) && isSearchablePublicPlace(p) && p.verificationStatus !== "needs_review"
    && p.openSourceCheck?.outcome !== "not_found" && p.openSourceCheck?.outcome !== "unconfirmed"
    && p.phone && isValidUaPhone(p.phone) && recordEvidence(p, now).isoDay)
    // A phone-confirmed record outranks a source lookup, however fresh the lookup.
    .sort((a, b) => Number(b.verificationStatus === "verified") - Number(a.verificationStatus === "verified")
      || (recordEvidence(b, now).isoDay ?? "").localeCompare(recordEvidence(a, now).isoDay ?? "") || a.name.localeCompare(b.name, "uk"))
    .filter(p => { const phone = p.phone!.replace(/[^\d]/g, "").replace(/^380/, "0"); if (phones.has(phone)) return false; phones.add(phone); return true; })
    .slice(0, 2);
}

/** Actual server HTML, not a noscript tag: also works during a partial JS download. */
export function UrgentGuestContacts({ query, heading = "h1" }: { query: NearbyQuery; heading?: "h1" | "h2" }) {
  const now = new Date(), contacts = guestContacts(query, PLACES, now);
  const Heading = heading;
  return <section className="container-px mx-auto max-w-2xl py-4" aria-labelledby="urgent-guest">
    <Heading id="urgent-guest" className="font-display text-2xl font-semibold">{heading === "h1" ? "Термінова допомога" : "Подзвонити зараз"}</Heading>
    <p className="mt-2 text-sm">Перед виїздом зателефонуйте. Це номери клінік, а не підтвердження прийому зараз.</p>
    {contacts.length > 0 ? <ul className="mt-3 divide-y divide-brand-100">{contacts.map(p => {
      const proof = recordEvidence(p, now);
      return <li key={p.id} className="py-2">
        <a className="inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4" href={`tel:${p.phone}`} data-call-place={p.id} data-call-name={p.name}>{p.name} · {p.phone}</a>
        <p className="text-sm text-ink/75">{[districtLabel(p.district), p.address].filter(Boolean).join(" · ")}</p>
        <p className="text-xs text-ink/70">{proof.label} · {proof.checked}</p>
      </li>;
    })}</ul> : <p className="mt-2 text-sm">Без інтерактивного пошуку не можемо підтвердити збіги за цими умовами.</p>}
    <details className="my-2 text-sm"><summary className="cursor-pointer py-3 font-bold">Що сказати клініці</summary>
      <p>«У мене [вид тварини]. Я помітив(-ла) [що змінилося] близько [коли]. Чи є лікар, який може прийняти нас зараз? За якою адресою?»</p>
    </details>
    <a href="/offline" className="inline-flex min-h-11 items-center font-semibold text-brand underline">Усі телефони за районами</a>
  </section>;
}
