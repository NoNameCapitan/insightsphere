import Image from "next/image";
import Link from "next/link";
import { ANIMAL_LABELS } from "@/lib/labels";
import type { PassportSnapshot } from "@/lib/pets/passport";
import p from "./Passport.module.css";

const REGISTRY_FOUND = "https://pets.kyivcity.gov.ua/lost-animals/found";

/** Pretty-prints +380XXXXXXXXX as +380 XX XXX XX XX. */
export function formatPhone(phone: string): string {
  const m = /^\+380(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(phone);
  return m ? `+380 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : phone;
}

/**
 * The passport as a stranger sees it. Renders only what the snapshot holds —
 * the snapshot itself is allow-listed on the server and in the database.
 * Works without JavaScript: «Я знайшов цю тварину» is a native <details>.
 */
export function PassportView({ snapshot, as: Heading = "h1", openFound = false }: { snapshot: PassportSnapshot; as?: "h1" | "h3"; openFound?: boolean }) {
  const kind = [snapshot.species ? ANIMAL_LABELS[snapshot.species] : null, snapshot.breed].filter(Boolean).join(" · ");
  const hasContact = Boolean(snapshot.phone || snapshot.telegram);
  return (
    <article className={p.card}>
      <p className={p.kicker}>Паспорт тварини</p>
      <div className={p.identity}>
        {snapshot.photo && (
          <div className={p.photo}>
            <Image unoptimized src={snapshot.photo} alt={snapshot.name ? `Фото: ${snapshot.name}` : "Фото тварини"} width={120} height={120} />
          </div>
        )}
        <div className="min-w-0">
          <Heading className={p.name}>{snapshot.name || "Ця тварина має дім"}</Heading>
          {kind && <p className={p.kind}>{kind}</p>}
        </div>
      </div>

      {openFound && hasContact && <div className={`${p.contacts} mt-4`} aria-label="Контакти власника">
        {snapshot.phone && <a className={p.foundButton} href={`tel:${snapshot.phone}`}>Подзвонити власнику · {formatPhone(snapshot.phone)}</a>}
        {snapshot.telegram && <a data-key="paper" className={p.contact} href={`https://t.me/${snapshot.telegram}`} target="_blank" rel="noopener noreferrer">Написати власнику в Telegram</a>}
      </div>}

      {snapshot.message && <p className={p.message}>«{snapshot.message}»</p>}

      {(snapshot.chipped !== undefined || snapshot.marks) && (
        <dl className={p.facts}>
          {snapshot.chipped !== undefined && (
            <>
              <dt>Мікрочип</dt>
              <dd>{snapshot.chipped ? "Так, за даними власника. Перед візитом уточніть у клініці, чи є сканер." : "Ні, за даними власника"}</dd>
            </>
          )}
          {snapshot.marks && (
            <>
              <dt>Особливі прикмети</dt>
              <dd>{snapshot.marks}</dd>
            </>
          )}
        </dl>
      )}

      <details className={p.found} open={openFound || undefined}>
        <summary data-key="paper" className={p.contact}>{openFound && hasContact ? "Якщо власник не відповідає" : "Я знайшов цю тварину"}</summary>
        <div className={p.foundBody}>
          {hasContact ? (
            <>
              {!openFound && <div className={p.contacts}>
                {snapshot.phone && <a data-key="paper" className={p.contact} href={`tel:${snapshot.phone}`}>Зателефонувати <span className={p.nowrap}>{formatPhone(snapshot.phone)}</span></a>}
                {snapshot.telegram && <a data-key="paper" className={p.contact} href={`https://t.me/${snapshot.telegram}`} target="_blank" rel="noopener noreferrer">Написати в Telegram <span className={p.nowrap}>@{snapshot.telegram}</span></a>}
              </div>}
              <p>Зателефонуйте у <Link href="/nearby?category=veterinary_clinic">ветклініку поруч</Link>, щоб уточнити, чи зможуть перевірити мікрочип. Для розшуку достатньо назвати район і помітні прикмети.</p>
            </>
          ) : (
            <>
              <p>Власник не залишив тут контакту. Ось що допоможе:</p>
              <ul className={p.steps}>
                <li>Покажіть тварину в найближчій ветклініці — там можуть зчитати мікрочип і знайти власника. <Link href="/nearby?category=veterinary_clinic">Ветклініки поруч</Link></li>
                <li>Повідомте про знахідку в <a href={REGISTRY_FOUND} target="_blank" rel="noopener noreferrer">міському реєстрі знайдених тварин</a>.</li>
                <li>Поради, що робити далі: <Link href="/lost-found">Загублені й знайдені</Link>.</li>
              </ul>
            </>
          )}
        </div>
      </details>

      <p className={p.foot}>Сторінку створив власник у «Ветнір». Тут немає медичних даних, адреси чи номера чипа. Власник може вимкнути її будь-коли.</p>
    </article>
  );
}
