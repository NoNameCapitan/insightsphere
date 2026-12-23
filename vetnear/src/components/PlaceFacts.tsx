import { careIntake, careKind, CARE_KIND_LABEL } from "@/lib/care/places";
import { ANIMAL_LABELS } from "@/lib/labels";
import { displayPhone } from "@/lib/places/phone";
import type { CareIntake, Place } from "@/lib/types";
import s from "./care/CareNeeds.module.css";

/** Three services tell what a place is; the full list is on its page. */
const SERVICES = 3;

function IntakeIcon({ state }: { state: CareIntake }) {
  return <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="10" cy="10" r="7.5" />
    <path d={state === "open" ? "m6.6 10.3 2.4 2.4 4.6-5" : state === "closed" ? "M6.5 10h7" : state === "by_arrangement" ? "M10 6v4.4l2.8 1.6" : "M8 8.1a2 2 0 1 1 2.9 1.8c-.6.3-.9.7-.9 1.4M10 13.9v.1"} />
  </svg>;
}

/** The facts worth knowing before the call, above the buttons (1.70). Nothing is printed for what we do not know. */
export function PlaceFacts({ place, full = false }: { place: Place; full?: boolean }) {
  const kind = careKind(place);
  const intake = careIntake(place);
  const care = place.care;
  const animals = place.animalTypes.map((a) => ANIMAL_LABELS[a]).join(", ");
  const services = place.services.slice(0, SERVICES).join(", ");
  const rows: [string, React.ReactNode][] = [];
  if (kind && intake) {
    rows.push(["Що це", <>{CARE_KIND_LABEL[kind]}{care?.outside && `, ${care.outside}`}</>]);
    rows.push([kind === "temporary" ? "Місця" : "Прийом", <><span className={s.intake} data-state={intake.state}><IntakeIcon state={intake.state} />{intake.label}</span><span>{intake.note}</span></>]);
    if (care?.visit) rows.push(["Візит", care.visit]);
  }
  if (services) rows.push(["Послуги", services]);
  if (animals) rows.push(["Тварини", animals]);
  if (care?.conditions.length) rows.push(["Умови", <ul key="c">{(full ? care.conditions : care.conditions.slice(0, 3)).map((c) => <li key={c}>{c}</li>)}</ul>]);
  if (care?.adoptionPhone) rows.push(["Адопція", <a key="a" href={`tel:${care.adoptionPhone}`} aria-label={`Телефон про адопцію: ${displayPhone(care.adoptionPhone)}`}>{displayPhone(care.adoptionPhone)}</a>]);
  if (!rows.length) return null;
  return <dl className={s.facts}>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
