import type { Metadata } from "next";
import Link from "next/link";
import { Landing } from "@/components/Landing";
import { UrgentGuestContacts } from "@/components/UrgentGuestContacts";
import { PLACES } from "@/lib/data/places";
import {
  hasPhoneConfirmedEmergency,
  isPublicEmergencyVisible,
  URGENT_RESULTS_HREF,
  SAFE_EMERGENCY_CTA_LABEL,
} from "@/lib/data/verification";

const PATH = "/emergency-vet-near-me";
export const dynamic = "force-dynamic"; // Evaluate expiring evidence at request time.

export const metadata: Metadata = {
  title: "Термінова ветдопомога поруч — найближчі ветклініки",
  description:
    "Найближчі ветклініки для термінової ситуації. Цілодобові провайдери додаються тільки після підтвердження дзвінком.",
  alternates: { canonical: PATH },
};

export default function Page() {
  // Public emergency-first list: demo/unverified emergency hidden unless
  // NEXT_PUBLIC_SHOW_DEMO_EMERGENCY=true.
  const places = PLACES.filter(place => isPublicEmergencyVisible(place)).slice(0, 30);

  // Until at least one place is phone-confirmed for emergency, don't promise
  // 24/7 care — send people to the nearest vet clinics instead.
  const confirmed = hasPhoneConfirmedEmergency(PLACES);
  const ctaLabel = confirmed ? "Показати невідкладні" : SAFE_EMERGENCY_CTA_LABEL;

  return (
    <>
      {/* Someone arriving from a search at night gets numbers first, before any list or map. */}
      <UrgentGuestContacts query={{ intent: "urgent" }} title="Термінова ситуація з твариною" />
      <Landing
        h1="Усі ветклініки для дзвінка"
        intro={<>Цілодобовий прийом позначаємо лише після підтвердження дзвінком у конкретну філію. Під час повітряної тривоги відкритий графік не гарантує, що лікар приймає.{" "}
          <Link href="/kyiv-updates" className="font-semibold underline underline-offset-4">Актуальні правила та джерела</Link></>}
        places={places}
        path={PATH}
        ctaHref={URGENT_RESULTS_HREF}
        ctaLabel={ctaLabel}
        emergencyMode
      />
    </>
  );
}
