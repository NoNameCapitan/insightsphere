// The number is the button (1.63). In an emergency people call down a list
// until a vet answers, often from another phone or from a desktop that cannot
// dial: so the number itself is in sight, large, and the whole ticket dials it.
// No hooks: the same ticket is printed on the server, offline and in the list.
import { localPhone } from "@/lib/phone";
import { AtlasActionIcon } from "./AtlasRecordArt";
import styles from "./CallTicket.module.css";

export function CallTicket({ place, confirmed = false, onClick }: {
  place: { id: string; name: string; phone: string };
  /** Urgent intake confirmed by a recent call: the only ticket with a red stub. */
  confirmed?: boolean;
  onClick?: () => void;
}) {
  const number = localPhone(place.phone);
  return (
    <a href={`tel:${place.phone}`} data-call-place={place.id} data-call-name={place.name} data-confirmed={confirmed || undefined}
      className={styles.ticket} aria-label={`Зателефонувати у ${place.name}: ${number}`} onClick={onClick}>
      <span className={styles.body}>
        <span className={styles.number}>{number}</span>
        <span className={styles.name}>{place.name}</span>
      </span>
      <span className={styles.stub} aria-hidden="true"><AtlasActionIcon name="phone" /></span>
    </a>
  );
}
