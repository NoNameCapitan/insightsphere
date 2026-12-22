import type { Metadata } from "next";
import Link from "next/link";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { LostWayScene } from "@/components/AtlasScenes";
import { URGENT_TRANSITION } from "@/lib/motion";

export const metadata: Metadata = {
  title: "Сторінку не знайдено",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <section className="container-px mx-auto max-w-xl py-12 text-center">
      <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">Помилка 404</p>
      <h1 className="mt-1 font-display text-3xl font-extrabold text-ink [text-wrap:balance]">Такої сторінки немає</h1>
      <p className="mt-2 text-sm text-ink/75">
        Можливо, посилання застаріло або заклад прибрали з каталогу. Допомогу поруч можна знайти звідси:
      </p>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-center [&>a]:sm:whitespace-nowrap">
        <Link href={URGENT_RESULTS_HREF} className="btn btn-emergency" transitionTypes={URGENT_TRANSITION}>Потрібна допомога зараз</Link>
        <Link href="/nearby" className="btn btn-brand">Заклади поруч</Link>
        <Link href="/" className="btn btn-ghost">На головну</Link>
      </div>
      <div className="mx-auto mt-8 w-full max-w-[420px]"><LostWayScene /></div>
    </section>
  );
}
