import Link from "next/link";
import { SITE } from "@/lib/seo";

export type LegalSection = { title: string; body: React.ReactNode };

/** Shared calm long-read layout for /privacy and /terms. */
export function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <article className="mx-auto w-full max-w-[72rem] px-[clamp(1rem,3.5vw,2.5rem)] py-8 [&>*]:max-w-2xl">
      <h1 className="text-[clamp(2.1rem,5vw,3.2rem)] font-extrabold leading-none text-ink">{title}</h1>
      <p className="mt-2 text-sm text-ink/75">Оновлено: {updated}</p>
      <div className="mt-4 leading-7 text-ink/85">{intro}</div>

      <div className="mt-6 space-y-6">
        {sections.map((s, i) => (
          <section key={s.title}>
            <h2 className="text-xl font-bold text-ink">
              {i + 1}. {s.title}
            </h2>
            <div className="mt-2 space-y-2 leading-7 text-ink/85 [&_a]:text-brand-700 [&_a]:underline [&_li]:ml-4 [&_li]:list-disc [&_ul]:space-y-1">
              {s.body}
            </div>
          </section>
        ))}
      </div>

      <p className="mt-8 flex flex-wrap gap-x-6 border-t border-brand-200 pt-2 text-sm font-semibold">
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">Конфіденційність</Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">Умови користування</Link>
        <Link href="/" className="inline-flex min-h-11 items-center underline underline-offset-4">На головну</Link>
      </p>
    </article>
  );
}

/** Contact line: the configured e-mail, or the in-product report channel. */
export function LegalContact() {
  if (SITE.contactEmail) {
    return (
      <p>
        Напишіть нам: <a href={`mailto:${SITE.contactEmail}`}>{SITE.contactEmail}</a>. Відповідаємо протягом
        30 днів.
      </p>
    );
  }
  return (
    <p>
      Звернутися можна через кнопку «Повідомити про неточність» на сторінці будь-якого закладу або через форму{" "}
      <Link href="/add-place">«Додати заклад»</Link>.
    </p>
  );
}
