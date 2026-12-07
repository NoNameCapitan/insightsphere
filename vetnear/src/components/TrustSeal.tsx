import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import s from "./TrustSeal.module.css";

// Responsibility made visible: how much of the directory is checked, when it
// was last checked, and where the method is explained. Counts are derived
// from the bundled data, so the line can never claim more than is true.
const publicPlaces = PLACES.filter(isSearchablePublicPlace);
const verified = publicPlaces.filter((place) => place.verificationStatus === "verified").length;
const lastChecked = publicPlaces.map((place) => place.lastVerifiedAt).filter((date): date is string => Boolean(date)).sort().at(-1);
const lastLabel = lastChecked
  ? new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Kyiv" }).format(new Date(`${lastChecked}T12:00:00Z`))
  : null;

export function TrustSeal() {
  return (
    <p className={s.seal}>
      <strong>{verified} із {publicPlaces.length} місць</strong> нашого київського каталогу перевірено за публічними джерелами.{" "}
      {/* The long Ukrainian date ends in "р.", which closes the sentence. */}
      {lastLabel && <>Останнє звірення <time dateTime={lastChecked}>{lastLabel}</time>{" "}</>}
      <a href="#how-we-check">Як ми перевіряємо</a>
    </p>
  );
}
