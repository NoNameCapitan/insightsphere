import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { PassportView } from "@/components/sharing/PassportView";
import p from "@/components/sharing/Passport.module.css";
import { clientKeyFromRequest } from "@/lib/security/serverRateLimit";
import { loadPublicPassport } from "@/lib/server/publicPassport";

// Rendered per request from the database: a passport switched off, or a link
// replaced by the owner, stops working at once. Never indexed or cached.
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const metadata: Metadata = {
  title: "Паспорт тварини",
  description: "Якщо ви знайшли цю тварину — тут є все, щоб повернути її додому.",
  robots: { index: false, follow: false, nocache: true },
  referrer: "no-referrer",
};

type Props = { params: Promise<{ slug: string }> };

export default async function PublicPassportPage({ params }: Props) {
  const { slug } = await params;
  const clientKey = clientKeyFromRequest(new Request("http://local", { headers: await headers() }));
  const result = await loadPublicPassport(slug, clientKey);

  if (result.kind === "ok") {
    return <div className={p.page}><PassportView snapshot={result.snapshot} openFound /></div>;
  }

  const copy = {
    off: { title: <>Паспорт <em>неактивний</em></>, lead: "Власник вимкнув цю сторінку або замінив посилання. Якщо ви знайшли тварину з цим QR-кодом — покажіть її в найближчій ветклініці: там можуть зчитати мікрочип." },
    limited: { title: <>Забагато <em>запитів</em></>, lead: "Зачекайте кілька хвилин і відкрийте сторінку знову." },
    unavailable: { title: <>Сторінка тимчасово <em>недоступна</em></>, lead: "Спробуйте трохи пізніше. Якщо ви знайшли тварину — покажіть її в найближчій ветклініці." },
  }[result.kind];

  return (
    <div className={p.page}>
      <div className={p.state}>
        <p className={p.kicker}>Паспорт тварини</p>
        <h1 className={p.stateTitle}>{copy.title}</h1>
        <p className={p.lead}>{copy.lead}</p>
        <div className="mt-5 grid gap-2">
          <Link href="/nearby?category=veterinary_clinic" className={p.foundButton}>Ветклініки поруч</Link>
          <Link href="/lost-found" className={p.contact}>Знайшли тварину: що робити</Link>
        </div>
      </div>
    </div>
  );
}
