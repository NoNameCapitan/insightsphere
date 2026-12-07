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
    <section className="mx-auto grid w-full max-w-[72rem] items-center gap-x-16 px-[clamp(1rem,3.5vw,2.5rem)] py-8 md:grid-cols-2 md:py-14">
      <div>
      <h1 className="text-[clamp(2.3rem,6vw,4.2rem)] font-extrabold leading-none text-ink">Такої сторінки немає</h1>
      <p className="mt-4 max-w-md leading-7 text-ink/80">
        Можливо, посилання застаріло або заклад прибрали з каталогу. Допомогу поруч можна знайти звідси.
      </p>
      <div className="mt-5 grid max-w-md gap-2">
        <Link href={URGENT_RESULTS_HREF} className="btn btn-emergency" transitionTypes={URGENT_TRANSITION}>Потрібна допомога зараз</Link>
        <Link href="/nearby" className="btn btn-brand">Заклади поруч</Link>
        <Link href="/" className="btn btn-ghost">На головну</Link>
      </div>
      </div>
      <div className="mt-8 w-full max-w-[520px] md:mt-0"><LostWayScene /></div>
    </section>
  );
}
