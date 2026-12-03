"use client";
// The home page's sense of place (1.60): which city the actions below search,
// and service tiles that only count what is checked (Kyiv) and say plainly
// where the rest comes from (open data). The city is the reader's earlier
// choice on this device; before it is read, Kyiv — the pilot — is assumed.
import Link from "next/link";
import { KYIV, KYIV_ID } from "@/lib/cities";
import { OPEN_COVERAGE } from "@/lib/cities/openSnapshot";
import { useSelectedCity } from "@/lib/cities/selection";
import type { PlaceCategory } from "@/lib/types";
import { ServiceIcon, type ServiceIconName } from "./ServiceIcon";
import styles from "./Home.module.css";

export function HomeCityChip() {
  const [stored] = useSelectedCity();
  const city = stored ?? KYIV;
  return (
    <p className={styles.cityChip}>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
        <path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" />
      </svg>
      <span>Ваше місто: <strong>{city.name}</strong></span>
      <a href="#city">Змінити</a>
    </p>
  );
}

export interface ServiceTile { category: PlaceCategory; label: string; icon: ServiceIconName; count: number }

const plurals = new Intl.PluralRules("uk");
function countLabel(number: number) {
  const form = plurals.select(number);
  return `${number} ${form === "one" ? "заклад" : form === "few" ? "заклади" : "закладів"}`;
}

/** Outside Kyiv a tile counts open-data records and says so: none of them is checked yet. */
function openLabel(number: number) {
  return number > 0 ? `${countLabel(number)} · відкриті дані` : "поки немає у відкритих даних";
}

export function ServiceTiles({ tiles }: { tiles: ServiceTile[] }) {
  const [stored] = useSelectedCity();
  const outside = stored && stored.id !== KYIV_ID ? stored : null;
  return (
    <ul className={styles.services} data-reveal-stagger>
      {tiles.map(({ category, label, icon, count }) => (
        <li key={category}>
          <Link href={`/nearby?category=${category}`} className={styles.service} data-press>
            <ServiceIcon icon={icon} className={styles.serviceIcon} />
            <span><strong>{label}</strong><small>{outside ? openLabel(OPEN_COVERAGE[outside.id]?.byCategory[category] ?? 0) : countLabel(count)}</small></span>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M6 18 18 6M6 6h12v12" /></svg>
          </Link>
        </li>
      ))}
    </ul>
  );
}
