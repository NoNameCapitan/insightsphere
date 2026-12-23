"use client";
import { useState } from "react";
import type { Branch } from "@/lib/partners/branches";
import { TRADES } from "@/lib/partners/automations";
import { plural } from "@/lib/text/plural";
import { PartnerIntake } from "./PartnerIntake";
import { Prop } from "./kinds/Prop";
import kinds from "./kinds/kinds.module.css";
import s from "./PartnerProgram.module.css";

/** Pick a trade, see its room and what we plan for it; what is ticked travels with the request below. */
export function PartnerProgram({ branches }: { branches: Branch[] }) {
  const [id, setId] = useState(TRADES[0].id);
  const [wishes, setWishes] = useState<string[]>([]);
  const trade = TRADES.find((t) => t.id === id) ?? TRADES[0];
  const toggle = (plan: string) => setWishes((now) => now.includes(plan) ? now.filter((x) => x !== plan) : [...now, plan]);
  return <>
    <section className={s.program} id="automation" aria-labelledby="automation-title">
      <h2 id="automation-title">Менше рутини у вашому закладі</h2>
      <p className={s.lead}>Оберіть свою справу й позначте, що допомогло б найбільше. З найпотрібнішого й почнемо.</p>
      <div className={s.trades} role="group" aria-label="Тип закладу">
        {TRADES.map((t) => <button data-key="paper" key={t.id} type="button" aria-pressed={t.id === id} onClick={() => setId(t.id)}>{t.label}</button>)}
      </div>
      <div className={s.stage}>
        <div className={`${kinds.set} ${s.room}`} data-prop={trade.prop} data-prop-zone="">
          <p><strong>Працює вже зараз</strong>{trade.today}</p>
          <Prop key={trade.prop} name={trade.prop} className={s.roomProp} />
        </div>
        <fieldset className={s.plans}>
          <legend>У планах, ще не працює</legend>
          {trade.plans.map((plan) => <label key={plan.id}>
            <input type="checkbox" checked={wishes.includes(plan.id)} onChange={() => toggle(plan.id)} />
            <span><strong>{plan.title}</strong>{plan.how}</span>
          </label>)}
        </fieldset>
      </div>
      <p className={s.wishes} role="status">{wishes.length
        ? <>Позначено {wishes.length} {plural(wishes.length, "функцію", "функції", "функцій")}. <a href="#branch-desk">Знайдіть свій заклад</a>, і вибір піде разом із запитом.</>
        : "Дат не обіцяємо. Напишемо, коли функцію можна буде спробувати."}</p>
    </section>
    <PartnerIntake branches={branches} initial={null} unavailable={false} embedded wishes={wishes} />
  </>;
}
