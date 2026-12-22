import Link from "next/link";
import { ViewTransition } from "react";
import Image from "next/image";
import { ANIMAL_LABELS } from "@/lib/labels";
import styles from "./PetAtlas.module.css";
import sharing from "./sharing/Sharing.module.css";
import { ROLE_LABEL } from "@/lib/pets/sharing";
import { petAgeText } from "@/lib/pets/vetView";
import type { PetProfile } from "@/lib/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long" }).format(new Date(`${value}T12:00:00`));
}

function nextEvent(pet: PetProfile) {
  const today = new Date().toISOString().slice(0, 10);
  const events = [
    ...(pet.vaccinations ?? []).flatMap((item) => item.nextDate ? [{ date: item.nextDate, label: `Вакцинація · ${item.name}` }] : []),
    ...(pet.treatments ?? []).flatMap((item) => item.nextDate ? [{ date: item.nextDate, label: item.kind === "deworming" ? "Протиглисна обробка" : "Захист від бліх і кліщів" }] : []),
    ...(pet.reminders ?? []).filter((item) => !item.completed).map((item) => ({ date: item.date, label: item.title })),
  ].filter((item) => item.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  return events[0] ?? null;
}

function completeness(pet: PetProfile) {
  const values = [pet.photoUrl, pet.breed, pet.birthDate || pet.ageYears != null, pet.weightKg, pet.microchipNumber, (pet.vaccinations?.length ?? 0) > 0];
  return Math.round((values.filter(Boolean).length / values.length) * 100);
}

export function PetProfileCard({ pet, active }: { pet: PetProfile; active?: boolean }) {
  const event = nextEvent(pet);
  // 1.67: from the birth date when known, the same wording as «Показати лікарю».
  const age = petAgeText(pet);
  const progress = completeness(pet);

  return (
    <article className={styles.petCard}>
      <div className={styles.cardIdentity}>
        <ViewTransition name={`pet-portrait-${pet.id}`} share="morph" default="none">
          <div className={styles.portrait}>
            {pet.photoUrl ? <Image unoptimized src={pet.photoUrl} alt={`Фото тварини ${pet.name}`} width={88} height={88} /> : <span aria-hidden="true">{Array.from(pet.name.trim())[0]}</span>}
          </div>
        </ViewTransition>
        <div>
          {pet.sharedRole ? <span className={sharing.seal}>Спільна · {ROLE_LABEL[pet.sharedRole]}</span> : active && <p className={styles.active}>Активна картка</p>}
          <h2>{pet.name}</h2>
          {pet.transferOffer && <p className={sharing.offerLine}>Вам пропонують стати власником</p>}
          <p>{ANIMAL_LABELS[pet.animalType]}{pet.breed ? ` · ${pet.breed}` : ""}{age ? ` · ${age}` : ""}</p>
        </div>
      </div>
      <div className={styles.entry}>
        <p>Наступна подія</p>
        <strong>{event ? `${event.label} · ${formatDate(event.date)}` : "Запланованих подій немає"}</strong>
      </div>
      <div className={styles.cardFoot}>
        <div className={styles.progress}><progress value={progress} max={100} aria-label="Заповнення картки" /><span>Картка {progress}%</span></div>
        <Link href={`/my-pets/${pet.id}`} className={styles.textLink} data-press>Відкрити медкартку <span aria-hidden="true">→</span></Link>
      </div>
      {/* 1.67: one tap from the list to the large-type card for the doctor. */}
      <Link href={`/my-pets/${pet.id}/vet`} className={styles.vetLink} data-press>Показати лікарю</Link>
    </article>
  );
}
