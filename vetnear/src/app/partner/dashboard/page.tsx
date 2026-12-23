"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { track } from "@/lib/analytics";
import { Disclaimer } from "@/components/JsonLd";
import { DemoAdminBanner } from "@/components/DemoBanner";
import { CATEGORY_LABELS, STATUS_LABELS } from "@/lib/labels";
import { getSubmissions } from "@/lib/partners/store";
import type { PartnerSubmission } from "@/lib/types";

export default function PartnerDashboardPage() {
  const [subs, setSubs] = useState<PartnerSubmission[]>([]);
  useEffect(() => {
    track("partner_dashboard_opened");
    setSubs(getSubmissions());
  }, []);

  return (
    <div className="container-px mx-auto max-w-3xl py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Кабінет партнера</h1>
      <p className="mt-1 text-ink/60">
        У локальному режимі показуються лише заявки, збережені в цьому браузері. Після
        підключення авторизації партнер бачитиме тільки власні заклади.
      </p>

      <div className="mt-4"><DemoAdminBanner /></div>

      <div className="mt-4 flex gap-2">
        <Link href="/add-place" className="btn btn-brand py-2 text-sm">+ Додати заклад</Link>
      </div>

      <section className="mt-6">
        <h2 className="mb-2 font-display text-lg font-bold text-ink">Мої заявки</h2>
        {subs.length === 0 ? (
          <p className="text-sm text-ink/50">Заявок ще немає.</p>
        ) : (
          <ul className="divide-y divide-brand-100/70 rounded-2xl border border-brand-100 text-sm">
            {subs.map((s) => (
              <li key={s.id} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="font-medium text-ink/80">{s.name}</p>
                  <p className="text-ink/50">{CATEGORY_LABELS[s.category]}</p>
                </div>
                <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">
                  {STATUS_LABELS[s.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-ink">Показники профілю</h2>
        <p className="mt-1 text-sm leading-6 text-ink/75">Тут будуть дзвінки, маршрути й переходи на сайт саме вашого закладу. Доки кабінет не підключено до сервера, чисел не показуємо, щоб не вводити в оману.</p>
        <Link href="/for-partners#automation" className="mt-3 inline-flex min-h-11 items-center font-semibold text-brand underline underline-offset-4">Що ми плануємо для закладів</Link>
      </section>

      <div className="mt-6">
        <Disclaimer text="Дані демо зберігаються у вашому браузері. Реальний кабінет потребуватиме авторизації та перевірки прав власника." />
      </div>
    </div>
  );
}
