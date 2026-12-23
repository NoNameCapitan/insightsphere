"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import styles from "@/components/pets/VetView.module.css";
import { track } from "@/lib/analytics";
import { BACK_TRANSITION } from "@/lib/motion";
import { PETS_CHANGED_EVENT } from "@/lib/pets/sync";
import { getPet } from "@/lib/pets/store";
import { vetSheet, vetSheetText } from "@/lib/pets/vetView";
import type { PetProfile } from "@/lib/types";

type Lock = { release: () => Promise<void> };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: "screen") => Promise<Lock> } };

/** Keeps the screen on while the card is shown to a doctor; silently does nothing where unsupported. */
function useScreenAwake(active: boolean): boolean {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const wake = (navigator as WakeLockNavigator).wakeLock;
    if (!active || !wake) return;
    let lock: Lock | null = null;
    let done = false;
    const request = () => wake.request("screen").then((next) => {
      if (done) { void next.release().catch(() => {}); return; }
      lock = next;
      setAwake(true);
    }, () => setAwake(false));
    const again = () => { if (document.visibilityState === "visible" && !done) void request(); };
    void request();
    document.addEventListener("visibilitychange", again);
    return () => {
      done = true;
      document.removeEventListener("visibilitychange", again);
      void lock?.release().catch(() => {});
    };
  }, [active]);
  return awake;
}

/**
 * 1.67 · «Показати лікарю»: the card in large type over the whole screen —
 * no menus, nothing to tap by mistake, readable across a desk.
 */
export default function VetViewPage() {
  const { id } = useParams<{ id: string }>();
  const [pet, setPet] = useState<PetProfile | null | undefined>(undefined);
  const [status, setStatus] = useState<string | null>(null);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    const load = () => setPet(getPet(id));
    load();
    window.addEventListener(PETS_CHANGED_EVENT, load);
    return () => window.removeEventListener(PETS_CHANGED_EVENT, load);
  }, [id]);
  const ready = Boolean(pet);
  useEffect(() => { if (ready) track("vet_view_opened", {}); }, [ready]);
  const awake = useScreenAwake(ready);
  const sheet = useMemo(() => (pet ? vetSheet(pet) : null), [pet]);
  const text = useMemo(() => (pet ? vetSheetText(pet) : ""), [pet]);

  const back = <Link href={`/my-pets/${encodeURIComponent(id)}`} className={styles.back} transitionTypes={BACK_TRANSITION}>← До медкартки</Link>;
  if (pet === undefined) return <div className={styles.view} aria-busy="true" />;
  if (!pet || !sheet) {
    return <div className={styles.view}><div className={styles.bar}>{back}</div><p className={styles.missing}>Медкартку не знайдено на цьому пристрої.</p></div>;
  }

  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setStatus("Скопійовано. Можна вставити в месенджер."); }
    catch { setManual(true); setStatus("Не вдалося скопіювати автоматично — виділіть текст нижче."); }
  };
  const share = async () => {
    if (typeof navigator.share === "function") {
      try { await navigator.share({ title: `${sheet.name} — для лікаря`, text }); return; }
      catch (error) { if ((error as DOMException)?.name === "AbortError") return; }
    }
    await copy();
  };

  return (
    <div className={styles.view} role="document" aria-label={`Медкартка для лікаря: ${sheet.name}`}>
      <div className={styles.bar} data-print-hide>
        {back}
        {awake && <span className={styles.awake}>Екран не згасне</span>}
      </div>

      <header className={styles.head}>
        {sheet.photoUrl && <Image unoptimized src={sheet.photoUrl} alt="" width={84} height={84} className={styles.photo} />}
        <div className="min-w-0">
          <h1 className={styles.name}>{sheet.name}</h1>
          {sheet.summary && <p className={styles.summary}>{sheet.summary}</p>}
        </div>
      </header>

      <section className={styles.alert} data-empty={sheet.allergies ? undefined : ""} aria-label="Алергії">
        <h2>Алергії</h2>
        <p>{sheet.allergies ?? "Не вказано власником"}</p>
      </section>
      {sheet.emergency && (
        <section className={styles.alert} aria-label="Важливо в невідкладній ситуації">
          <h2>Важливо в невідкладній ситуації</h2>
          <p>{sheet.emergency}</p>
        </section>
      )}
      {sheet.chronic && (
        <section className={styles.block} aria-label="Хронічні стани">
          <h2>Хронічні стани й особливості</h2>
          <p>{sheet.chronic}</p>
        </section>
      )}

      <dl className={styles.facts}>
        {sheet.lines.map((line) => (
          <div key={line.label} className={styles.fact} data-empty={line.value === "не вказано" ? "" : undefined}>
            <dt>{line.label}</dt>
            <dd>{line.value}{line.note && <span>{line.note}</span>}</dd>
          </div>
        ))}
      </dl>

      <div className={styles.actions} data-print-hide>
        <button type="button" data-key="enamel" className={styles.action} onClick={() => { void share(); }}>Поділитися</button>
        <button type="button" data-key="paper" className={styles.action} onClick={() => { void copy(); }}>Скопіювати</button>
      </div>
      <p role="status" aria-live="polite" className={styles.status} data-print-hide>{status}</p>
      {manual && <textarea className={styles.manual} readOnly value={text} rows={8} aria-label="Текст медкартки" onFocus={(event) => event.currentTarget.select()} />}
      <p className={styles.fine}>З медкартки «Ветнір», заповнено власником. Лікар перевіряє дані сам.</p>
    </div>
  );
}
