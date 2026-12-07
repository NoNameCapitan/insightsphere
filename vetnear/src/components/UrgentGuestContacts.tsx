import { PLACES } from "@/lib/data/places";
import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import { isValidUaPhone } from "@/lib/data/quality";
import { recordEvidence } from "@/lib/data/recordEvidence";
import { districtLabel } from "@/lib/labels";
import type { Place } from "@/lib/types";
import { CallTicket } from "./CallTicket";
import styles from "./UrgentGuest.module.css";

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
export function UrgentGuestContacts({ query, title = "Термінова допомога" }: { query: NearbyQuery; title?: string }) {
  const now = new Date(), contacts = guestContacts(query, PLACES, now);
  return <section className={styles.guest} aria-labelledby="urgent-guest">
    <h1 id="urgent-guest">{title}</h1>
    <p className={styles.lead}>Перед виїздом зателефонуйте. Це номери клінік, а не підтвердження прийому зараз.</p>
    {contacts.length > 0 ? <ul className={styles.list}>{contacts.map(p => {
      const proof = recordEvidence(p, now);
      return <li key={p.id}>
        <CallTicket place={{ id: p.id, name: p.name, phone: p.phone! }} />
        <p className={styles.where}>{[p.address, districtLabel(p.district)].filter(Boolean).join(", ")}</p>
        <p className={styles.proof}>Прийом не підтверджено. {proof.label} {proof.checked}.</p>
      </li>;
    })}</ul> : <p className={styles.lead}>Без інтерактивного пошуку не можемо підтвердити збіги за цими умовами.</p>}
    <details className={styles.script}><summary>Що сказати клініці</summary>
      <p>«У мене [вид тварини]. Я помітив(-ла) [що змінилося] близько [коли]. Чи є лікар, який може прийняти нас зараз? За якою адресою?»</p>
    </details>
    <a href="/offline" className={styles.all}>Усі телефони за районами</a>
  </section>;
}
