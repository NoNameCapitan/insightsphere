"use client";

import Link from "next/link";
import Image from "next/image";
import styles from "./AtlasGuide.module.css";
import { useEffect, useRef, useState } from "react";
import { track } from "@/lib/analytics";
import { isSearchablePublicPlace } from "@/lib/data/provenance";
import { URGENT_RESULTS_HREF } from "@/lib/data/verification";
import { PLACES } from "@/lib/data/places";
import { getActivePet } from "@/lib/pets/store";
import type { AnimalType, PetProfile, PlaceCategory } from "@/lib/types";
import { URGENT_TRANSITION } from "@/lib/motion";

const DISCLAIMER =
  "VetNear не ставить діагнози і не замінює ветеринара. Ми допомагаємо швидко знайти відповідний сервіс поруч.";

const link = (category: PlaceCategory) => `/nearby?category=${category}&sort=distance`;

const PUBLIC_COUNT = PLACES.reduce<Partial<Record<PlaceCategory, number>>>((m, p) => {
  if (isSearchablePublicPlace(p)) m[p.category] = (m[p.category] ?? 0) + 1;
  return m;
}, {});

const EXOTIC: AnimalType[] = ["reptile", "bird", "rodent", "exotic", "other"];

type Step = "root" | "vet" | "buy" | "grooming" | "boarding" | "shelter" | "unknown";

const NEEDS: { step: Step; icon: string | null; label: string }[] = [
  { step: "vet", icon: "clinic", label: "Потрібен ветеринар" },
  { step: "buy", icon: "store", label: "Купити корм / ліки / товари" },
  { step: "grooming", icon: "grooming", label: "Грумінг" },
  { step: "boarding", icon: "boarding", label: "Перетримка / готель" },
  { step: "shelter", icon: "care-hands", label: "Притулок / допомога тварині" },
  { step: "unknown", icon: null, label: "Не знаю, куди звернутися" },
];

const NO_DATA_NOTE = "У каталозі поки немає перевірених закладів цієї категорії.";

function Action({
  href,
  label,
  variant = "primary",
}: {
  href: string;
  label: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <Link
      href={href}
      className={variant === "primary" ? styles.action : styles.secondaryAction}
    >
      {label} <span aria-hidden="true">→</span>
    </Link>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={styles.answer}>
      <h2 id="need-result-title" className={styles.answerTitle}>{title}</h2>
      {children}
    </div>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className={styles.note}>{children}</p>;
}

export function NeedRouter() {
  const [step, setStep] = useState<Step>("root");
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const lastSelection = useRef<Step | null>(null);
  const [pet, setPet] = useState<PetProfile | null>(null);
  useEffect(() => setPet(getActivePet()), []);

  useEffect(() => {
    if (step !== "root") panel.current?.focus();
    else if (lastSelection.current) {
      list.current?.querySelector<HTMLButtonElement>(`[data-need="${lastSelection.current}"]`)?.focus();
    }
  }, [step]);

  const exotic = pet ? EXOTIC.includes(pet.animalType) : false;
  const exoticNote = exotic
    ? "Для екзотичних тварин спершу зателефонуйте — не всі заклади їх приймають."
    : null;

  const choose = (next: Step) => {
    track("nearby_search_started", { need: next });
    lastSelection.current = next;
    setStep(next);
  };

  return (
    <div>
      <div className={styles.disclaimer}>
        {DISCLAIMER}
      </div>

      {pet && (
        <p className="mt-3 text-sm text-brand">
          Активний улюбленець: {pet.name}
          {exotic ? " — екзотичний вид, телефонуйте заздалегідь" : ""}
        </p>
      )}

      {/* Step 1 — choose a need (option cards only, no result cards mixed in). */}
      {step === "root" ? (
        <div ref={list} className={styles.needList}>
          <Link href={URGENT_RESULTS_HREF} className={styles.urgent} transitionTypes={URGENT_TRANSITION}>
            <strong className="block text-base">Термінова ситуація — знайти клініку <span aria-hidden>→</span></strong>
            <span className="mt-1 block text-sm leading-5">Якщо є загроза життю (кровотеча, утруднене дихання, отруєння, судоми, травма), телефонуйте у клініку зараз.</span>
          </Link>
          {NEEDS.map((n) => (
            <button
              key={n.step}
              data-need={n.step}
              type="button"
              onClick={() => choose(n.step)}
              className={styles.need}
            >
              {n.icon ? (
                <Image
                  src={n.icon === "care-hands" ? "/atlas/care-hands.webp" : `/atlas/service-${n.icon}.webp`}
                  alt="" width={44} height={44} unoptimized
                  className={n.icon === "care-hands" ? styles.careStamp : undefined}
                />
              ) : <span aria-hidden="true" className={styles.question}>?</span>}
              <span>{n.label}</span>
              <span aria-hidden="true" className={styles.arrow}>→</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="mt-4">
          <button onClick={() => setStep("root")} className={styles.back}>
            ← Інша ситуація
          </button>

          {/* Step 2 — exactly one recommendation block. */}
          <div role="region" aria-labelledby="need-result-title" ref={panel} tabIndex={-1} className={styles.result}>
            {step === "vet" && (
              <Block title="Потрібен ветеринар">
                <p>Оберіть клініку зі списку. Увімкніть геолокацію, щоб побачити відстань від вас. Перед візитом зателефонуйте.</p>
                {exoticNote && <Note>{exoticNote}</Note>}
                <Action href={link("veterinary_clinic")} label="Показати ветклініки" />
                <Action href="/questionnaire" label="Не впевнені, наскільки терміново? Оцінка терміновості" variant="secondary" />
              </Block>
            )}

            {step === "buy" && (
              <Block title="Купити корм / ліки / товари">
                <p>Корми й аксесуари — у зоомагазинах; ветпрепарати — у ветаптеках.</p>
                {exoticNote && <Note>{exoticNote}</Note>}
                <Action href={link("pet_store")} label="Корм і товари — зоомагазини поруч" />
                {PUBLIC_COUNT.vet_pharmacy ? (
                  <Action href={link("vet_pharmacy")} label="Ліки — ветаптеки поруч" variant="secondary" />
                ) : null}
              </Block>
            )}

            {step === "grooming" && (
              <Block title="Грумінг">
                <p>Покажемо салони грумінгу поруч. Запис зазвичай за телефоном.</p>
                <Action href={link("grooming")} label="Показати грумінг поруч" />
              </Block>
            )}

            {step === "boarding" && (
              <Block title="Перетримка / готель">
                <p>Покажемо готелі й перетримку для тварин поруч. Деталі уточнюйте за телефоном.</p>
                <Action href={link("pet_boarding")} label="Показати перетримку поруч" />
              </Block>
            )}

            {step === "shelter" && (
              <Block title="Притулок / допомога тварині">
                <p>Покажемо притулки та зоозахисні організації поруч.</p>
                {!PUBLIC_COUNT.shelter && <Note>{NO_DATA_NOTE}</Note>}
                <Action href={link("shelter")} label="Показати притулки поруч" />
              </Block>
            )}

            {step === "unknown" && (
              <Block title="Оберіть, що найближче до вашої ситуації">
                <p>Це не діагноз — лише підкаже, який тип закладу шукати.</p>
                {exoticNote && <Note>{exoticNote}</Note>}
                <Action href="/questionnaire" label="Тварині нездужається — оцінка терміновості" />
                <Action href={link("veterinary_clinic")} label="Здоровʼя/поведінка — до ветеринара" variant="secondary" />
                <Action href={link("pet_store")} label="Потрібно щось купити — зоомагазини" variant="secondary" />
                <Action href={link("grooming")} label="Догляд за шерстю/кігтями — грумінг" variant="secondary" />
                <Action href={link("pet_boarding")} label="Поїздка/немає з ким лишити — перетримка" variant="secondary" />
              </Block>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
