import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLACES } from "@/lib/data/places";
import { GET as listSignals, POST as sendSignal } from "@/app/api/signals/route";
import { PATCH as moderate } from "@/app/api/admin/signals/route";

const mocks = vi.hoisted(() => ({ insert: vi.fn(), update: vi.fn(), db: vi.fn(), feed: vi.fn(), auth: vi.fn() }));
vi.mock("@/lib/security/serverRateLimit", () => ({ clientKeyFromRequest: () => "test", createServerRateLimiter: () => async () => ({ allowed: true }) }));
vi.mock("@/lib/server/supabase", () => ({ getSupabaseAdmin: mocks.db }));
vi.mock("@/lib/server/placesFeed", () => ({ getPublicPlaces: mocks.feed }));
vi.mock("@/lib/server/moderatorAuth", () => ({ authenticateModerator: mocks.auth }));

const clinic = PLACES.find((p) => p.category === "veterinary_clinic")!;
const post = (body: unknown) => new Request("https://vetnir.test/api/signals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const patch = (body: unknown) => new Request("https://vetnir.test/api/admin/signals", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.insert.mockResolvedValue({ error: null });
  mocks.update.mockReturnValue({ eq: async () => ({ error: null }) });
  mocks.db.mockReturnValue({ from: () => ({ insert: mocks.insert, update: mocks.update }) });
  mocks.feed.mockResolvedValue({ places: PLACES });
  mocks.auth.mockResolvedValue({ actorId: "m1", role: "moderator", label: "Чергова модераторка" });
});

describe("visitor signals API", () => {
  it("stores a signal as pending, with nothing but the place and the kind", async () => {
    const response = await sendSignal(post({ placeId: clinic.id, kind: "long_queue", status: "approved", verified: true }));
    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ ok: true, status: "pending" });
    const row = mocks.insert.mock.calls[0][0];
    expect(Object.keys(row).sort()).toEqual(["id", "kind", "place_id"]);
    expect(row).toMatchObject({ place_id: clinic.id, kind: "long_queue" });
  });

  it("rejects unknown kinds and places outside the public directory", async () => {
    expect((await sendSignal(post({ placeId: clinic.id, kind: "verified_intake" }))).status).toBe(422);
    expect((await sendSignal(post({ placeId: "not-listed", kind: "working" }))).status).toBe(409);
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("says plainly when there is no storage", async () => {
    mocks.db.mockReturnValue(null);
    const sent = await sendSignal(post({ placeId: clinic.id, kind: "working" }));
    expect(sent.status).toBe(503);
    expect(await sent.json()).toMatchObject({ backend: "disabled" });
    const listed = await listSignals(new Request(`https://vetnir.test/api/signals?place=${clinic.id}`));
    expect(listed.status).toBe(503);
  });

  it("moderation only shows or hides a signal and records who decided", async () => {
    expect((await moderate(patch({ id: "sig_1", status: "verified" }))).status).toBe(422);
    const response = await moderate(patch({ id: "sig_1", status: "approved" }));
    expect(response.status).toBe(200);
    expect(mocks.update.mock.calls[0][0]).toMatchObject({ status: "approved", moderated_by: "Чергова модераторка" });
    mocks.auth.mockResolvedValue(null);
    expect((await moderate(patch({ id: "sig_1", status: "approved" }))).status).toBe(401);
  });
});
