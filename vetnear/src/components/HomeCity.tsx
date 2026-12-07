"use client";
// The home page's sense of place (1.60): which city the actions below search,
// and service tiles that count what the list and the map will show for that
// city (1.62: checked records plus open-data ones), naming how many are
// checked. The city is the reader's earlier choice on this device; before it
// is read, Kyiv — the pilot — is assumed.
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
      <span>Ваше місто: <strong>{city.name}</strong></span>
      <a href="#city">Змінити</a>
    </p>
  );
}

/** `count`: our own Kyiv records of the kind; `checked`: how many of them are checked. Other cities have none of ours yet. */
export interface ServiceTile { category: PlaceCategory; label: string; icon: ServiceIconName; count: number; checked: number }

const plurals = new Intl.PluralRules("uk");
function countLabel(number: number) {
  const form = plurals.select(number);
  return `${number} ${form === "one" ? "заклад" : form === "few" ? "заклади" : "закладів"}`;
}

/** The total the list and the map show, then how much of it we checked: never a bare total that hides the open data. */
export function tileLabel(total: number, checked: number): string[] {
  if (total === 0) return ["поки немає у відкритих даних"];
  return [countLabel(total), checked > 0 ? `${checked} перевірено` : "відкриті дані"];
}

export function ServiceTiles({ tiles }: { tiles: ServiceTile[] }) {
  const [stored] = useSelectedCity();
  const city = stored ?? KYIV;
  const open = OPEN_COVERAGE[city.id]?.byCategory ?? {};
  const ours = city.id === KYIV_ID;
  const shown = tiles
    .map((tile) => ({ ...tile, total: (ours ? tile.count : 0) + (open[tile.category] ?? 0), checked: ours ? tile.checked : 0 }))
    .filter((tile) => tile.total > 0);
  return (
    <ul className={styles.services}>
      {shown.map(({ category, label, icon, total, checked }) => (
        <li key={category}>
          <Link href={`/nearby?category=${category}`} className={styles.service} data-press>
            <ServiceIcon icon={icon} className={styles.serviceIcon} />
            <span><strong>{label}</strong><small>{tileLabel(total, checked).map((line) => <span key={line}>{line} </span>)}</small></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
