"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PetProfileCard } from "@/components/PetProfileCard";
import { useSession } from "@/lib/auth/client";
import { PETS_CHANGED_EVENT } from "@/lib/pets/sync";
import { exportPetsBackup, getActivePetId, getPets, importPetsBackup } from "@/lib/pets/store";
import type { PetProfile } from "@/lib/types";
import { AtlasGlyph } from "@/components/icons/AtlasGlyphs";
import styles from "@/components/PetAtlas.module.css";

export default function MyPetsPage() {
  const [pets, setPets] = useState<PetProfile[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const session = useSession();
  const account = session?.user ? (session.user.email ?? "акаунт") : null;

  const reload = () => {
    setPets(getPets());
    setActiveId(getActivePetId());
  };
  useEffect(() => {
    reload();
    window.addEventListener(PETS_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PETS_CHANGED_EVENT, reload);
  }, []);

  const saveBackup = () => {
    const url = URL.createObjectURL(new Blob([exportPetsBackup()], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `vetnir-medcards-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setNotice("Копію збережено у файл. Зберігайте його там, де не загубите.");
  };

  const restoreBackup = async (file?: File) => {
    if (!file) return;
    try {
      const count = importPetsBackup(await file.text());
      reload();
      setNotice(`Відновлено медкарток: ${count}.`);
    } catch (cause) {
      setNotice(cause instanceof Error ? cause.message : "Не вдалося прочитати файл.");
    }
  };

  return (
    <div className={styles.album}>
      <header className={styles.albumHead}>
        <div>
          <h1>Мої тварини</h1>
          <p>Особисті медкартки, щеплення, документи й нагадування.</p>
        </div>
        {pets.length > 0 && <Link href="/my-pets/new" data-key="enamel" className={styles.action}>Додати тварину <span aria-hidden="true">+</span></Link>}
      </header>

      {pets.length === 0 ? (
        <section className={styles.empty}>
          <div className={styles.plate} aria-hidden="true">
            <div className={styles.book}>
              <span>Медкартка</span>
              <AtlasGlyph name="document" className={styles.bookGlyph} />
              <i>Ветнір</i>
            </div>
          </div>
          <div className={styles.emptyText}>
            <h2>Створіть першу медкартку</h2>
            <p>Почніть з імені й виду тварини. Вакцинації, документи та історію можна додати пізніше.</p>
            <Link href="/my-pets/new" data-key="enamel" className={styles.action}>Додати тварину <span aria-hidden="true">+</span></Link>
          </div>
        </section>
      ) : (
        <>
          <ul className={styles.cards} data-reveal-stagger>
            {pets.map((pet) => <li key={pet.id}><PetProfileCard pet={pet} active={pet.id === activeId} /></li>)}
          </ul>
          <Link href="/nearby" className={styles.textLink}>Знайти допомогу поруч <span aria-hidden="true">→</span></Link>
        </>
      )}

      {account ? (
        <aside className={styles.backup} aria-label="Де зберігаються медкартки">
          <h2>Медкартки в акаунті</h2>
          <div>
            <p>Картки зберігаються у вашому акаунті ({account}) і доступні на будь-якому пристрої.</p>
            <div className={styles.links}><Link href="/account" className={styles.textLink}>Акаунт <span aria-hidden="true">→</span></Link></div>
          </div>
        </aside>
      ) : (
      <aside className={styles.backup} aria-label="Резервна копія медкарток">
        <h2>Копія медкарток</h2>
        <div>
          <p>Медкартки зберігаються на цьому пристрої. Якщо очистити дані браузера, вони зникнуть. Збережіть копію у файл або <Link href="/auth" className={styles.textLink}>увійдіть</Link>, щоб картки були доступні на інших пристроях.</p>
          <div className={styles.links}>
            {pets.length > 0 && <button type="button" onClick={saveBackup} className={styles.textLink}>Зберегти копію</button>}
            <label className={styles.textLink}>
              Відновити з копії
              <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { void restoreBackup(event.target.files?.[0]); event.target.value = ""; }} />
            </label>
          </div>
          {notice && <p role="status">{notice}</p>}
        </div>
      </aside>
      )}
    </div>
  );
}
