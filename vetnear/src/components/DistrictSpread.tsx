"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useRef } from "react";
import { useRouter } from "next/navigation";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import type { PlaceCategory } from "@/lib/types";
import s from "./DistrictSpread.module.css";

// The ten-district mesh and the place index are only needed after opening the atlas.
const KyivRelief = dynamic(() => import("./KyivRelief").then(m => m.KyivRelief), {
  ssr: false, loading: () => <p role="status" className={s.loading}>Завантажуємо райони…</p>,
});

export function DistrictSpread({ onDismiss, category = "all", categoryName, fromMap = false }: {
  onDismiss: () => void;
  category?: PlaceCategory | "all";
  categoryName?: string;
  fromMap?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const router = useRouter();
  const filter = category === "all" ? "" : `&category=${category}`;
  useEffect(() => {
    const el = ref.current!;
    const returnTo = document.activeElement;
    el.showModal();
    return () => {
      el.close();
      if (returnTo instanceof HTMLElement && returnTo.isConnected) returnTo.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog className={s.dialog} ref={ref} aria-labelledby={id}
      onMouseDown={e => { if (e.target === e.currentTarget) onDismiss(); }}
      onCancel={e => { e.preventDefault(); onDismiss(); }}
      onKeyDown={e => { if (e.key === "Escape") e.stopPropagation(); }}>
      <div className={s.spread}>
        <header className={s.heading}>
          <h2 id={id}>Райони Києва{categoryName && <small>{categoryName}</small>}</h2>
          <button type="button" className={s.close} onClick={onDismiss} aria-label="Закрити атлас">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M5 5l14 14M19 5 5 19" /></svg>
          </button>
        </header>
        <KyivRelief category={category} onChange={district => {
          onDismiss();
          router.push(`/nearby?city=kyiv&district=${district}&area=city${filter}`);
        }} />
        <footer className={s.foot}>
          {fromMap ? <button type="button" onClick={onDismiss}>Назад до мапи</button> :
            <Link href="/map?city=kyiv" onClick={onDismiss}>Заклади на мапі</Link>}
          <a href={URGENT_RESULTS_HREF}>Терміново до ветклініки</a>
        </footer>
      </div>
    </dialog>
  );
}
