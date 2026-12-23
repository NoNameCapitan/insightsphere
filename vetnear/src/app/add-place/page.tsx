import { PartnerIntake } from "@/components/PartnerIntake";
import { branchDirectory, isConsultPlan, initialBranch } from "@/lib/partners/branches";
import { ALL_CATEGORIES } from "@/lib/labels";
import { getPublicPlaces } from "@/lib/server/placesFeed";

export const dynamic = "force-dynamic";

export default async function AddPlacePage({ searchParams }: { searchParams: Promise<{ branch?: string | string[]; plan?: string | string[]; new?: string | string[] }> }) {
  const [{ places }, { branch, plan, new: suggest }] = await Promise.all([getPublicPlaces(), searchParams]);
  const branches = branchDirectory(places);
  const initial = initialBranch(branches, branch);
  // «Запропонувати місце» opens the form at once, with the kind already chosen.
  const suggested = ALL_CATEGORIES.find((c) => c === suggest && c !== "emergency_vet");
  return <PartnerIntake suggested={suggested} key={String(initial?.id)+"-"+String(plan)} plan={isConsultPlan(plan) ? plan : "free"} branches={branches} initial={initial} unavailable={branch !== undefined && !initial} />;
}
