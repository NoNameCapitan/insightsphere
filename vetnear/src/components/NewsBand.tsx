"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { BulletinAction, KYIV_INFO_LABELS, useKyivDay } from "@/components/KyivInfoCards";
import { recentDispatches, KYIV_UPDATES_AS_OF, activeKyivInfo, type KyivInfoKind } from "@/lib/data/kyivUpdates";
import { EXTERNAL_LINK_PROPS } from "@/lib/security/url";
import home from "./Home.module.css";
import s from "./NewsBand.module.css";

const EVENT_KINDS: KyivInfoKind[] = ["event", "campaign"];
const TIP_KINDS: KyivInfoKind[] = ["safety", "service"];

const kyivDate = new Intl.DateTimeFormat("uk-UA", { day: "numeric", month: "long", timeZone: "Europe/Kyiv" });
const asOf = kyivDate.format(new Date(`${KYIV_UPDATES_AS_OF}T12:00:00Z`));
const plural = new Intl.PluralRules("uk");
const count = (n: number, [one, few, many]: [string, string, string]) => {
  const form = plural.select(n);
  return `${n} ${form === "one" ? one : form === "few" ? few : many}`;
};

/**
 * «Новини та події» as its own band on the home page, folded by default so it
 * never pushes help down. One tap unfolds it: city news first (each with its
 * verification and source), then events and campaigns that are on today.
 */
export function NewsBand() {
  const day = useKyivDay();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const info = activeKyivInfo(day);
  const events = info.filter((item) => EVENT_KINDS.includes(item.kind));
  const tips = info.filter((item) => TIP_KINDS.includes(item.kind));
  const news = recentDispatches(day);
  const headline = news[0]?.title || events[0]?.title || tips[0]?.title;

  return (
    <section className={`${home.wrap} ${s.band}`} aria-labelledby="news-band-title" data-open={open ? "true" : "false"} data-reveal="plate">
      <h2 className={s.heading}>
        <button type="button" className={s.toggle} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)}>
          <span className={s.kicker}>Актуальне · Київ</span>
          <span id="news-band-title" className={s.title}>Новини та події</span>
          <span className={s.counts}>
            {day ? <><span>{count(news.length, ["новина", "новини", "новин"])}</span>
              <span>{count(events.length, ["оголошення", "оголошення", "оголошень"])}</span></> : <span>Календар і довідки</span>}
          </span>
          <span className={s.ticker} aria-hidden="true">
            {headline}
          </span>
          <span className={s.seal}>Звірено з джерелами · {asOf}</span>
          <span className={s.plus} aria-hidden="true" />
          <span className="sr-only">{open ? "Згорнути" : "Розгорнути"}</span>
        </button>
      </h2>

      <div id={panelId} className={s.panel}>
        <div className={s.inner}>
          <div className={s.group}>
            <h3 className={s.groupTitle}>{news.length ? "За тиждень і на щодень" : "Корисні довідки"}</h3>
            <ul className={s.list}>
              {news.map((item) => (
                <li key={item.id} className={s.item}>
                  <p className={s.meta}><time dateTime={item.date}>{kyivDate.format(new Date(`${item.date}T12:00:00Z`))}</time> · {item.area}</p>
                  <h4>{item.title}</h4>
                  <p className={s.summary}>{item.summary}</p>
                  <p className={s.check}>{item.status === "confirmed" ? "Підтверджено офіційно" : "Перевірено за першоджерелом"}</p>
                  <Link href={item.related?.href || `/kyiv-updates#${item.id}`} className={s.more} data-press>{item.related?.label || "Дати та джерела"} <span aria-hidden="true">→</span></Link>
                  <p className={s.meta}>Джерело: <a className="underline" href={item.sources[0].url} {...EXTERNAL_LINK_PROPS}>{item.sources[0].label}</a></p>
                </li>
              ))}
              {tips.map((item) => (
                <li key={item.id} className={s.item}>
                  <p className={s.meta}>{KYIV_INFO_LABELS[item.kind]} · {item.dateLabel} · {item.area}</p>
                  <h4>{item.title}</h4>
                  <p className={s.summary}>{item.summary}</p>
                  <BulletinAction item={item} className={s.more} />
                  <p className={s.meta}>Джерело: <a className="underline" href={item.sources[0].url} {...EXTERNAL_LINK_PROPS}>{item.sources[0].label}</a></p>
                </li>
              ))}
            </ul>
          </div>
          <div className={s.group}>
            <h3 className={s.groupTitle}>Події та кампанії</h3>
            {events.length ? (
              <ul className={s.list}>
                {events.map((item) => (
                  <li key={item.id} className={`${s.item} ${s.event}`}>
                    <p className={s.meta}>{KYIV_INFO_LABELS[item.kind]} · {item.dateLabel} · {item.area}</p>
                    <h4>{item.title}</h4>
                    <p className={s.summary}>{item.summary}</p>
                    <BulletinAction item={item} className={s.more} />
                    <p className={s.meta}>Джерело: {item.sources[0].label}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={s.empty}>{day ? "У нашій добірці поки немає актуальних оголошень." : "Датовані оголошення з’являться після перевірки дати."}</p>
            )}
            <p className={s.note}>Дати й умови подій уточнюйте в організатора: ми лише переказуємо офіційні оголошення.</p>
          </div>
          <Link href="/kyiv-updates" className={s.all} data-press>Усі новини й події <span aria-hidden="true">→</span></Link>
        </div>
      </div>
    </section>
  );
}
