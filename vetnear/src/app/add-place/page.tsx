import { PartnerIntake } from "@/components/PartnerIntake";
import { branchDirectory, initialBranch } from "@/lib/partners/branches";
import { getPublicPlaces } from "@/lib/server/placesFeed";

export const dynamic = "force-dynamic";

export default async function AddPlacePage({ searchParams }: { searchParams: Promise<{ branch?: string | string[] }> }) {
  const [{ places }, { branch }] = await Promise.all([getPublicPlaces(), searchParams]);
  const branches = branchDirectory(places);
  const initial = initialBranch(branches, branch);
  return <PartnerIntake key={initial?.id ?? "lookup"} branches={branches} initial={initial} unavailable={branch !== undefined && !initial} />;
}
