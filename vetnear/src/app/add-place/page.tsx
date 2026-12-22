import { PartnerIntake } from "@/components/PartnerIntake";
import { branchDirectory, isConsultPlan, initialBranch } from "@/lib/partners/branches";
import { getPublicPlaces } from "@/lib/server/placesFeed";

export const dynamic = "force-dynamic";

export default async function AddPlacePage({ searchParams }: { searchParams: Promise<{ branch?: string | string[]; plan?: string | string[] }> }) {
  const [{ places }, { branch, plan }] = await Promise.all([getPublicPlaces(), searchParams]);
  const branches = branchDirectory(places);
  const initial = initialBranch(branches, branch);
  return <PartnerIntake key={String(initial?.id)+"-"+String(plan)} plan={isConsultPlan(plan) ? plan : "free"} branches={branches} initial={initial} unavailable={branch !== undefined && !initial} />;
}
