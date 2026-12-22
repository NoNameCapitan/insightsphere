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
      <div className="container-px mx-auto max-w-5xl pt-6">
        <div className="rounded-2xl border border-emergency/25 bg-emergency-50 px-4 py-3 text-sm text-emergency-700">
          Під час повітряної тривоги спочатку телефонуйте: відкритий графік не гарантує,
          що лікар приймає саме зараз. «Ветнір» не дублює офіційні сповіщення. {" "}
          <Link href="/kyiv-updates" className="font-semibold underline">
            Актуальні правила та джерела
          </Link>
        </div>
      </div>
      {/* Someone arriving from a search at night gets numbers first, before any list or map. */}
      <UrgentGuestContacts query={{ intent: "urgent" }} heading="h2" />
      <Landing
        h1="Термінова ситуація з твариною — найближчі ветклініки"
        intro="Цілодобовий прийом позначаємо лише після підтвердження дзвінком у конкретну філію. Відкритий графік ще не означає, що лікар прийме саме зараз, тож телефонуйте перед виїздом."
        places={places}
        path={PATH}
        ctaHref={URGENT_RESULTS_HREF}
        ctaLabel={ctaLabel}
        emergencyMode
      />
    </>
  );
}
