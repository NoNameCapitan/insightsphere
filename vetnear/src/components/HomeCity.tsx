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
import { kindLook } from "./kinds/kindLook";
import { Prop } from "./kinds/Prop";
import kinds from "./kinds/kinds.module.css";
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

/** `count`: our own Kyiv records of the kind; `checked`: how many of them are checked. Other cities have none of ours yet. */
export interface ServiceTile { category: PlaceCategory; label: string; count: number; checked: number }

const plurals = new Intl.PluralRules("uk");
function countLabel(number: number) {
  const form = plurals.select(number);
  return `${number} ${form === "one" ? "заклад" : form === "few" ? "заклади" : "закладів"}`;
}

/** The total the list and the map show, then how much of it we checked: never a bare total that hides the open data. */
export function tileLabel(total: number, checked: number): string {
  if (total === 0) return "поки немає у відкритих даних";
  return checked > 0 ? `${countLabel(total)}, перевірено ${checked}` : `${countLabel(total)} з відкритих даних`;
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
      {shown.map(({ category, label, total, checked }, i) => {
        const look = kindLook(category);
        return (
          <li key={category} className={`${kinds.set} ${styles.tile}`} data-prop={look.prop} data-prop-zone="" data-settle="" data-wide={i === 0 || undefined}>
            <Link href={`/nearby?category=${category}`} className={styles.tileLink}>
              <span className={styles.tileText}><strong>{label}</strong><small>{tileLabel(total, checked)}</small></span>
              <Prop name={look.prop} className={styles.tileProp} />
            </Link>
            <Link href={`/map?city=${city.id}&category=${category}`} className={styles.tileMap} data-key="paper" aria-label={`${label} на мапі, ${city.name}`} prefetch={false}>
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
                <path d="M2 5 9 2l6 3 7-3v17l-7 3-6-3-7 3ZM9 2v17m6-14v17" />
              </svg>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
