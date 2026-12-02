import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLACES } from "@/lib/data/places";
import { branchDirectory, findBranches, initialBranch, sameBranch } from "@/lib/partners/branches";
import { POST as claim } from "@/app/api/partner-interest/route";
import { POST as submit } from "@/app/api/submissions/route";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), db: vi.fn(), feed: vi.fn() }));
vi.mock("@/lib/security/serverRateLimit", () => ({ clientKeyFromRequest: () => "test", createServerRateLimiter: () => async () => ({ allowed: true }) }));
vi.mock("@/lib/server/supabase", () => ({ getSupabaseAdmin: mocks.db }));
vi.mock("@/lib/server/placesFeed", () => ({ getPublicPlaces: mocks.feed }));
const listed = branchDirectory(PLACES)[0];
const request = (b: unknown) => new Request("https://vetnear.test/api", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
const existing = { placeName: "Назва зі звернення", phone: "+380440000000", email: "owner@example.org", plan: "free", placeId: listed.id, representativeConfirmed: true, consentModeration: true };
const fresh = { ...existing, name: "Нова філія", category: "pet_store", district: "obolonskyi", address: "вул. Тестова, 100", requestedPlan: "promoted" };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.db.mockReturnValue({ from: () => ({ insert: mocks.insert }) });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.feed.mockResolvedValue({ places: PLACES });
});
describe("one partner intake", () => {
  it("accepts only an exact visible ID on entry from a public profile", () => {
    expect(initialBranch([listed], listed.id)).toBe(listed);
    for (const invalid of [undefined, "", "not-here", [listed.id], listed.id.slice(0, -1)]) expect(initialBranch([listed], invalid)).toBeNull();
  });
  it("finds a branch by name or address, without returning private catalog fields", () => {
    expect(findBranches([listed], listed.address)).toEqual([listed]);
    expect(findBranches([listed], listed.name)).toEqual([listed]);
    expect(sameBranch([listed], listed.name.toUpperCase(), listed.address)).toEqual(listed);
    expect(Object.keys(listed).sort()).toEqual(["address","district","id","name"]);
  });
  it("records an existing branch request with its authoritative ID/name, not a listing or permission", async () => {
    const from = vi.fn(() => ({ insert: mocks.insert })); mocks.db.mockReturnValue({ from });
    const response = await claim(request({ ...existing, ownerId: "x", verified: true }));
    expect(response.status).toBe(201); expect(await response.json()).toMatchObject({ ok: true, status: "new", id: expect.any(String) });
    expect(from.mock.calls).toEqual([["partner_interest"]]);
    const record = mocks.insert.mock.calls[0][0];
    expect(record).toMatchObject({ place_id: listed.id, place_name: listed.name, plan: "free" });
    expect(record).not.toHaveProperty("ownerId"); expect(record).not.toHaveProperty("verified");
  });
  it("rejects a hidden branch and an unconfirmed representative", async () => {
    expect((await claim(request({ ...existing, placeId: "not-in-directory" }))).status).toBe(409);
    expect((await claim(request({ ...existing, representativeConfirmed: false }))).status).toBe(422);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("prevents a duplicate listing and never treats interest as payment", async () => {
    expect((await submit(request({ ...fresh, name: listed.name, address: listed.address }))).status).toBe(409);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect((await submit(request(fresh))).status).toBe(201);
    expect(mocks.insert.mock.calls[0][0].data).toMatchObject({ requestedPlan: "promoted", status: "pending_review", emergencyAvailable: false });
    expect(mocks.insert.mock.calls[0][0].data).not.toHaveProperty("tier");
  });
  it("cannot confirm receipt with storage disabled or unavailable", async () => {
    mocks.db.mockReturnValueOnce(null);
    expect((await submit(request(fresh))).status).toBe(503);
    mocks.insert.mockResolvedValue({ error: { message: "test" } });
    expect((await claim(request(existing))).status).toBe(500);
  });
});
