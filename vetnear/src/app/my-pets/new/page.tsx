"use client";

import styles from "@/components/PetAtlas.module.css";
import Link from "next/link";
import { PetProfileForm } from "@/components/PetProfileForm";

export default function NewPetPage() {
  return (
    <div className={styles.formSheet}>
      <Link href="/my-pets" className={styles.textLink}><span aria-hidden="true">←</span> Мої тварини</Link>
      <h1 className={styles.formTitle}>Нова медична картка</h1>
      <p className="mt-2 text-sm leading-6 text-ink/55">Три короткі кроки. Медичну історію можна заповнити після створення.</p>
      <div className="mt-5">
        <PetProfileForm />
      </div>
    </div>
  );
}
