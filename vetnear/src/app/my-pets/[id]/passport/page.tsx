"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { formatPhone } from "@/components/sharing/PassportView";
import styles from "@/components/sharing/PassportPrint.module.css";
import { ANIMAL_LABELS } from "@/lib/labels";
import { passportPath } from "@/lib/pets/passport";
import { qrMatrix, qrPath, type QrMatrix } from "@/lib/pets/qr";
import { loadPassportState, type PassportState } from "@/lib/pets/sharingClient";
import { BACK_TRANSITION } from "@/lib/motion";

type Load = { kind: "loading" } | { kind: "failed" } | { kind: "off" } | { kind: "ready"; state: PassportState; link: string; matrix: QrMatrix };

function Qr({ matrix, label }: { matrix: QrMatrix; label: string }) {
  return <svg viewBox={`0 0 ${matrix.length + 8} ${matrix.length + 8}`} role="img" aria-label={label} shapeRendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff" /><path d={qrPath(matrix)} fill="#000000" /></svg>;
}

/**
 * A printable tag card for the passport. It prints what the public page shows
 * right now (the server-built preview), never the private card.
 */
export default function PassportPrintPage() {
  const { id } = useParams<{ id: string }>();
  const [load, setLoad] = useState<Load>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const res = await loadPassportState(id);
      if (cancelled) return;
      if (!res.ok) { setLoad({ kind: "failed" }); return; }
      if (!res.data.enabled || !res.data.slug) { setLoad({ kind: "off" }); return; }
      const link = `${window.location.origin}${passportPath(res.data.slug)}`;
      const matrix = await qrMatrix(link);
      if (!cancelled) setLoad({ kind: "ready", state: res.data, link, matrix });
    })().catch(() => { if (!cancelled) setLoad({ kind: "failed" }); });
    return () => { cancelled = true; };
  }, [id]);

  const back = <Link href={`/my-pets/${encodeURIComponent(id)}`} className={styles.back} data-print-hide transitionTypes={BACK_TRANSITION}>← До медкартки</Link>;

  if (load.kind === "loading") return <div className={styles.wrap} aria-busy="true" aria-label="Готуємо картку"><div className="skeleton h-72" /></div>;
  if (load.kind !== "ready") {
    return (
      <div className={styles.wrap}>
        {back}
        <p className={styles.state} role={load.kind === "failed" ? "alert" : undefined}>
          {load.kind === "off"
            ? "Паспорт вимкнений, тому друкувати нічого: QR-код вів би на неактивну сторінку. Увімкніть паспорт у медкартці."
            : "Не вдалося завантажити паспорт. Перевірте зʼєднання і спробуйте ще раз."}
        </p>
      </div>
    );
  }

  const { state, link, matrix } = load;
  const snap = state.preview;
  const name = snap.name || "Я загубився";
  const kind = [snap.species ? ANIMAL_LABELS[snap.species] : null, snap.breed].filter(Boolean).join(" · ");
  const label = `QR-код паспорта: ${name}`;

  return (
    <div className={styles.wrap}>
      <div className={styles.bar} data-print-hide>
        <div>
          {back}
          <h1>Картка для друку</h1>
          <p>Друкуйте без масштабування. Картку — у гаманець чи на клітку, маленькі бирки — на нашийник.</p>
        </div>
        <button type="button" data-key="paper" className={styles.print} onClick={() => window.print()}>Друкувати</button>
      </div>

      <div className={styles.sheet} data-print-sheet>
        <div className={styles.card}>
          <div className="min-w-0">
            <p className={styles.kicker}>Паспорт тварини · Ветнір</p>
            <p className={styles.name}>{name}</p>
            {kind && <p className={styles.kind}>{kind}</p>}
            <p className={styles.ask}>Знайшли мене? Відскануйте код — там усе, щоб повернути мене додому.</p>
            {snap.phone && <p className={styles.phone}>{formatPhone(snap.phone)}</p>}
            <p className={styles.url}>{link}</p>
          </div>
          <div className={styles.qrBig}><Qr matrix={matrix} label={label} /></div>
        </div>
        <div className={styles.tags} aria-label="Бирки на нашийник">
          {[0, 1, 2, 3].map((n) => (
            <div key={n} className={styles.tag}>
              <div className={styles.qrSmall}><Qr matrix={matrix} label={label} /></div>
              <p className={styles.tagName}>{name}</p>
              <p className={styles.tagAsk}>Загубився? Скануй</p>
            </div>
          ))}
        </div>
        <p className={styles.cut} data-print-hide>Пунктир — лінія різу. Якщо замінити посилання в медкартці, ці коди перестануть працювати.</p>
      </div>
    </div>
  );
}
