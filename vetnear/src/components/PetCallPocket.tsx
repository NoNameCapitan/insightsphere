"use client";

import Link from "next/link";
import { useState } from "react";
import { buildCallScript } from "@/lib/triage/callScript";
import type { PetProfile } from "@/lib/types";

/** Only the owner opening this pocket renders personal medical details. No remote write or automatic clipboard. */
export function PetCallPocket({ pet }: { pet: PetProfile }) {
  const [open, setOpen] = useState(false);
  return <details onToggle={(e) => setOpen(e.currentTarget.open)} className="min-w-0 text-sm">
    <summary className="min-h-11 cursor-pointer content-center py-2 font-semibold text-brand">Що сказати клініці</summary>
    {open && <div className="space-y-2 border-l-2 border-brand/30 pl-3 pb-3">
      <p className="text-xs text-ink/70">Для вашого дзвінка. Клініці ці записи не надсилаються.</p>
      <dl className="space-y-1.5">{buildCallScript(pet).filter((line) => line.known && ["Хто", "Вага", "Нотатка власника", "Алергії"].includes(line.label))
        .map((line) => <div key={line.label}><dt className="text-xs text-ink/70">{line.label}</dt><dd className="break-words">{line.value}</dd></div>)}</dl>
      <Link href={`/my-pets/${encodeURIComponent(pet.id)}`} prefetch={false} className="inline-flex min-h-11 items-center font-semibold text-brand underline">Повна медкартка</Link>
    </div>}
  </details>;
}
