import type { Metadata } from "next";
import Link from "next/link";
import { Landing } from "@/components/Landing";
import { UrgentGuestContacts } from "@/components/UrgentGuestContacts";
import { PLACES } from "@/lib/data/places";
import {
  hasPhoneConfirmedEmergency,
  isPublicEmergencyVisible,
  URGENT_RESULTS_HREF,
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
  const places = PLACES.filter(place => isPublicEmergencyVisible(place));

  // Until at least one place is phone-confirmed for emergency, don't promise
  // 24/7 care — send people to the nearest vet clinics instead.
  const confirmed = hasPhoneConfirmedEmergency(PLACES);
  const ctaLabel = confirmed ? "Показати невідкладні" : "Найближчі ветклініки";

  return (
    <>
      <div className="container-px mx-auto max-w-5xl pt-6">
        <div className="rounded-[9px] bg-emergency-50 px-4 py-3 text-sm text-emergency-700">
          Під час тривоги спершу телефонуйте: графік не гарантує, що лікар приймає зараз.{" "}
          <Link href="/kyiv-updates" className="font-semibold underline">
            Правила та джерела
          </Link>
        </div>
      </div>
      {/* Someone arriving from a search at night gets numbers first, before any list or map. */}
      <UrgentGuestContacts query={{ intent: "urgent" }} heading="h2" />
      <Landing
        h1="Термінова ситуація з твариною — найближчі ветклініки"
        intro="Прийом цілодобово позначаємо лише після дзвінка у філію. Спершу телефонуйте, потім їдьте."
        places={places}
        path={PATH}
        ctaHref={URGENT_RESULTS_HREF}
        ctaLabel={ctaLabel}
        emergencyMode
      />
    </>
  );
}
