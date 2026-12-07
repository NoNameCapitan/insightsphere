"use client";

import Link from "next/link";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { useEffect } from "react";
import { URGENT_TRANSITION } from "@/lib/motion";

export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section className="mx-auto w-full max-w-[72rem] px-[clamp(1rem,3.5vw,2.5rem)] py-10 md:py-16">
      <h1 className="text-[clamp(2.3rem,6vw,4.2rem)] font-extrabold leading-none text-ink">Не вдалося показати сторінку</h1>
      <p className="mt-4 max-w-md leading-7 text-ink/80">
        Це збій на нашому боці. Спробуйте ще раз. Якщо тварині погано, не чекайте: телефонуйте в
        найближчу клініку.
      </p>
      <div className="mt-5 grid max-w-md gap-2">
        <button type="button" onClick={() => retry()} className="btn btn-brand">Спробувати ще раз</button>
        <Link href={URGENT_RESULTS_HREF} className="btn btn-emergency" transitionTypes={URGENT_TRANSITION}>Термінова допомога</Link>
        <Link href="/" className="btn btn-ghost">На головну</Link>
      </div>
    </section>
  );
}
