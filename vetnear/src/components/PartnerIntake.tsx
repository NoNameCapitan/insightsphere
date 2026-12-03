"use client";
import Link from "next/link";
import { useState } from "react";
import { findBranches, type Branch } from "@/lib/partners/branches";
import { DISTRICT_LABELS } from "@/lib/labels";
import NewBranchForm from "./NewBranchForm";
import { PartnerInterestForm } from "./PartnerInterestForm";
import styles from "./PartnerInterest.module.css";

export function PartnerIntake({ branches, initial, unavailable }: { branches: Branch[]; initial: Branch | null; unavailable: boolean }) {
  const [query, setQuery] = useState("");
  const [size, setSize] = useState(5);
  const [selected, setSelected] = useState<Branch | "new" | null>(initial);
  const matches = findBranches(branches, query);
  if (selected === "new") return <NewBranchForm initialName={query.trim()} onBack={() => setSelected(null)} />;
  return <div className="container-px mx-auto max-w-xl py-8 sm:py-12">
    <Link href="/for-partners" className="text-sm font-medium text-brand hover:underline">Партнерам</Link>
    <section className="mt-4 rounded-3xl border border-brand-100 bg-surface p-5 shadow-card sm:p-8">
      {selected ? <PartnerInterestForm key={selected.id} branch={selected} onBack={() => setSelected(null)} /> : <>
        <h1 className="font-display text-3xl font-bold text-ink">Знайдіть свою філію</h1>
        {unavailable && <p className="mt-2 text-sm" role="status">Філію з посилання не знайдено. Спробуйте пошук за назвою чи адресою.</p>}
        <p className="mt-3 leading-7 text-ink/70">Якщо картка вже є в атласі, не потрібно заповнювати її знову.</p>
        <label className="mb-2 mt-6 block text-sm font-semibold" htmlFor="lookup">Назва або адреса закладу</label>
        <input id="lookup" type="search" maxLength={120} value={query} onChange={e => { setQuery(e.target.value); setSize(5); }} placeholder="Наприклад, назва клініки чи вулиці" className={styles.field} />
        {query.trim().length >= 2 && <>
          <p className="mt-3 text-sm text-ink/65" role="status">{matches.length ? `Знайдено філій: ${matches.length}. Оберіть свою адресу.` : "Такої філії не знайдено. Перевірте назву або додайте нову."}</p>
          <ul className="divide-y divide-brand-100">{matches.slice(0, size).map(b => <li key={b.id}><button className="block w-full rounded-lg py-3 text-left text-brand hover:bg-brand-50" onClick={() => setSelected(b)}>
            <strong>{b.name}</strong><span className="mt-1 block text-sm text-ink/65">{b.address}{b.district ? ` · ${DISTRICT_LABELS[b.district]}` : ""}</span></button></li>)}</ul>
          {matches.length > size && <button className="btn btn-ghost mt-2" onClick={() => setSize(v => v + 10)}>Ще результати</button>}
        </>}
        <button type="button" className="btn btn-ghost mt-5 w-full" onClick={() => setSelected("new")}>Моєї філії немає · Додати заклад</button>
      </>}
    </section>
  </div>;
}
