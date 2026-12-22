import { isDemoPlace, isSearchablePublicPlace } from "@/lib/data/provenance";
import type { Place } from "@/lib/types";

export type Branch = Pick<Place, "id" | "name" | "address" | "district">;
export const CONSULT_PLANS = ["free", "verified", "promoted", "network"] as const;
export type ConsultPlan = (typeof CONSULT_PLANS)[number];
export const PLAN_NAMES: Record<ConsultPlan, string> = { free: "Безкоштовний профіль", verified: "Розширений · Verified", promoted: "Просування · Promoted", network: "Для мережі" };
export function isConsultPlan(value: unknown): value is ConsultPlan {
  return CONSULT_PLANS.includes(value as ConsultPlan);
}
export function branchDirectory(places: Place[]): Branch[] {
  return places.filter(p => !isDemoPlace(p) && isSearchablePublicPlace(p))
    .map(({ id, name, address, district }) => ({ id, name, address, district }));
}
const normalize = (s: string) => s.normalize("NFKC").toLocaleLowerCase("uk").replace(/[’'ʼ]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
export function findBranches(places: Branch[], query: string): Branch[] {
  const q = normalize(query);
  if (q.length < 2) return [];
  return places.filter(p => q.split(" ").every(t => normalize(p.name + " " + p.address).includes(t)));
}
export function sameBranch(places: Branch[], name: string, address: string): Branch | undefined {
  return places.find(p => normalize(p.name) === normalize(name) && normalize(p.address) === normalize(address));
}
export function initialBranch(places: Branch[], id: unknown): Branch | null {
  return typeof id === "string" ? places.find(p => p.id === id) ?? null : null;
}
