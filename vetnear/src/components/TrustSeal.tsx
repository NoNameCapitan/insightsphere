import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { PLACES } from "@/lib/data/places";
import s from "./TrustSeal.module.css";

// Responsibility made visible: how much of the directory is checked, when it
// was last checked, and where the method is explained. Counts are derived
// from the bundled data, so the seal can never claim more than is true.
const publicPlaces = PLACES.filter(isSearchablePublicPlace);
const verified = publicPlaces.filter((place) => place.verificationStatus === "verified").length;
const lastChecked = publicPlaces.map((place) => place.lastVerifiedAt).filter((date): date is string => Boolean(date)).sort().at(-1);
const lastLabel = lastChecked
  ? new Intl.DateTimeFormat("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Kyiv" }).format(new Date(`${lastChecked}T12:00:00Z`))
  : null;

export function TrustSeal() {
  return (
    <p className={s.seal}>
      <svg className={s.ring} viewBox="0 0 100 100" aria-hidden="true">
        <defs><path id="trust-seal-arc" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" /></defs>
        <circle cx="50" cy="50" r="47" />
        <circle cx="50" cy="50" r="29" />
        <g className={s.turn}>
          <text><textPath href="#trust-seal-arc">ДЖЕРЕЛА · АТЛАС · КИЇВ · ДЖЕРЕЛА · АТЛАС · КИЇВ ·</textPath></text>
        </g>
        <path className={s.tick} d="M38 51 l8 8 l16 -18" />
      </svg>
      <span>
        <strong>{verified} із {publicPlaces.length} місць</strong> основної бази пройшли перевірку джерел
        {lastLabel && <> · остання звірка окремої картки <time dateTime={lastChecked}>{lastLabel}</time></>} · <a href="#how-we-check">Як ми перевіряємо</a>
      </span>
    </p>
  );
}
