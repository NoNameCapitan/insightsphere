import Link from "next/link";
import type { ReactNode } from "react";
import { URGENT_MOMENT_NOTE, type DayMoment } from "@/lib/dayMoment";
import { TRAVEL_NOTE } from "@/lib/route/eta";
import { plural } from "@/lib/text/plural";
import { foldsRest, PRIORITY_NOTE, restShown, type UrgentEntry, type UrgentGroups } from "@/lib/urgent/priority";
import styles from "./Urgent.module.css";

/**
 * The urgent list in two groups (1.67): where there is a reason to expect
 * someone on site now, then every other clinic with a working number. When the
 * first group is empty we say so plainly and show the nearest with a phone.
 */
export function UrgentList({
  groups,
  limit,
  renderRecord,
  listClassName,
  hasDistance,
  cityLocative,
  allClinicsHref,
  restOpen,
  moment,
  onRestOpen,
}: {
  groups: UrgentGroups;
  /** How many records to render in all (the list grows in batches). */
  limit: number;
  renderRecord: (entry: UrgentEntry) => ReactNode;
  listClassName: string;
  hasDistance: boolean;
  /** «у Києві» — for the honest empty line when there is no location. */
  cityLocative: string;
  allClinicsHref: string;
  /** 1.70: the second group waits folded while there is a real first one. */
  restOpen: boolean;
  /** Night or a holiday: the line under the title asks the question that matters then (1.72). */
  moment: DayMoment;
  onRestOpen: (open: boolean) => void;
}) {
  const { priority, others, withoutPhone } = groups;
  const openMapOnly = others.length > 0 && others.every((entry) => entry.standing.trust === "open_map");
  const folds = foldsRest(groups);
  const restLimit = restShown(groups, limit);
  const shownMinutes = [...priority, ...(folds && !restOpen ? [] : others.slice(0, restLimit))].some((entry) => entry.minutes != null);

  return (
    <>
      {priority.length > 0 ? (
        <section className={styles.group} data-kind="priority" aria-labelledby="urgent-first">
          <div className={styles.groupHead}>
            <h2 id="urgent-first" className={styles.groupTitle}>Спершу телефонуйте сюди</h2>
            <span className={styles.groupCount}>{priority.length}</span>
          </div>
          <details className={styles.why}>
            {/* One line on a phone: the reason sits behind «Чому ці?», the call bar is already in reach. */}
            <summary>{moment ? URGENT_MOMENT_NOTE[moment] : "Прийом не гарантовано — спершу зателефонуйте."} <span>Чому ці?</span></summary>
            <p>{PRIORITY_NOTE} Порядок: ближче й свіжіше перевірене — вище; комунальні клініки трохи вище за інші.</p>
          </details>
          <ul className={listClassName}>{priority.map(renderRecord)}</ul>
        </section>
      ) : (
        <p className={styles.fallback} role="note">
          <strong>Підтверджених цілодобових {hasDistance ? "поруч" : cityLocative} поки немає</strong>
          <span>
            {openMapOnly
              ? `Ось ветклініки з відкритої мапи, де є телефон${hasDistance ? ", найближчі — вище" : ""}.`
              : hasDistance ? "Ось найближчі ветклініки з телефоном." : "Ось ветклініки з телефоном: нещодавно перевірені — вище."}
            {" "}{moment ? URGENT_MOMENT_NOTE[moment] : "Спершу зателефонуйте й запитайте, чи приймуть зараз."}
          </span>
        </p>
      )}

      {others.length > 0 && (folds ? (
        <section className={styles.group} data-kind="others" aria-labelledby="urgent-rest">
          {/* Native <details>: the numbers stay reachable without scripts. */}
          <details className={styles.rest} open={restOpen} onToggle={(e) => onRestOpen(e.currentTarget.open)}>
            <summary>
              <h2 id="urgent-rest" className={styles.groupTitle}>Ще {others.length} {plural(others.length, "ветклініка", "ветклініки", "ветклінік")} з телефоном</h2>
              <span className={styles.groupNote}>Чи чергують там зараз, не підтверджено. Дзвоніть, якщо перші не відповіли.</span>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
            </summary>
            <ul className={listClassName}>{others.slice(0, restLimit).map(renderRecord)}</ul>
          </details>
        </section>
      ) : (
        <section className={styles.group} data-kind="others" aria-labelledby="urgent-rest">
          <div className={styles.groupHead}>
            <h2 id="urgent-rest" className={styles.groupTitle}>
              {openMapOnly ? "Ветклініки з відкритої мапи" : priority.length ? "Інші ветклініки з телефоном" : hasDistance ? "Найближчі з телефоном" : "Ветклініки з телефоном"}
            </h2>
            <span className={styles.groupCount}>{others.length}</span>
          </div>
          <p className={styles.groupNote}>
            {openMapOnly
              ? "Ці записи ніхто не перевіряв: номер і графік могли змінитися."
              : "Чергування тут не підтверджене. Вище — ближчі й нещодавно перевірені."}
          </p>
          <ul className={listClassName}>{others.slice(0, restLimit).map(renderRecord)}</ul>
        </section>
      ))}

      {shownMinutes && <p className={styles.tail}>{TRAVEL_NOTE}</p>}
      {withoutPhone > 0 && (
        <p className={styles.tail}>
          Ще {withoutPhone} {plural(withoutPhone, "ветклініку", "ветклініки", "ветклінік")} без робочого номера тут не показуємо.{" "}
          <Link href={allClinicsHref}>Усі ветклініки</Link>
        </p>
      )}
    </>
  );
}
