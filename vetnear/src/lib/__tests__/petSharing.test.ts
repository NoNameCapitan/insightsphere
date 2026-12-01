import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildSnapshot, DEFAULT_SETTINGS, normalizePhone, normalizeTelegram, parseSnapshot, sanitizeSettings } from "@/lib/pets/passport";
import { canDelete, canEdit, canManageAccess, inviteErrorText, maskEmail, normalizeInviteEmail } from "@/lib/pets/sharing";
import type { PetProfile } from "@/lib/types";

vi.mock("server-only", () => ({}));

const pet: PetProfile = {
  id: "pet-barni1", name: "Барні", animalType: "dog", breed: "лабрадор", microchipNumber: "804098100123456",
  photoUrl: "data:image/jpeg;base64,AAAA", allergies: "пеніцилін", importantNotes: "живе на Подолі, вул. Х",
  vaccinations: [{ id: "v1", date: "2026-01-01", name: "Сказ", createdAt: "x" }], createdAt: "x", updatedAt: "x",
};
const all = { ...DEFAULT_SETTINGS, fields: { name: true, species: true, breed: true, photo: true, chipped: true, marks: true, contact: true, message: true }, marks: "біла пляма на грудях", phone: "067 123 45 67", telegram: "@barni_home", message: "Подзвоніть, будь ласка" };

describe("public passport snapshot (fail closed)", () => {
  it("never contains the chip number, health records, notes or allergies", () => {
    const text = JSON.stringify(buildSnapshot(pet, all));
    for (const secret of ["804098100123456", "Сказ", "пеніцилін", "вул. Х", "vaccinations", "microchip"]) expect(text).not.toContain(secret);
  });

  it("publishes only the fields the owner switched on", () => {
    expect(buildSnapshot(pet, all)).toEqual({
      name: "Барні", species: "dog", breed: "лабрадор", photo: "data:image/jpeg;base64,AAAA", chipped: true,
      marks: "біла пляма на грудях", phone: "+380671234567", telegram: "barni_home", message: "Подзвоніть, будь ласка",
    });
    const off = { ...all, fields: { ...all.fields, contact: false, photo: false, chipped: false } };
    const snap = buildSnapshot(pet, off);
    expect(snap.phone).toBeUndefined();
    expect(snap.telegram).toBeUndefined();
    expect(snap.photo).toBeUndefined();
    expect(snap.chipped).toBeUndefined();
  });

  it("states 'not chipped' honestly when there is no number", () => {
    expect(buildSnapshot({ ...pet, microchipNumber: " " }, all).chipped).toBe(false);
  });

  it("contact is off by default", () => {
    expect(buildSnapshot(pet, { ...DEFAULT_SETTINGS, phone: "+380671234567" }).phone).toBeUndefined();
  });

  it("normalises phones and Telegram usernames, dropping anything else", () => {
    expect(normalizePhone("+38 (067) 123-45-67")).toBe("+380671234567");
    expect(normalizePhone("0671234567")).toBe("+380671234567");
    expect(normalizePhone("12345")).toBe("");
    expect(normalizeTelegram("https://t.me/barni_home")).toBe("barni_home");
    expect(normalizeTelegram("@x")).toBe("");
    expect(normalizeTelegram("javascript:alert(1)")).toBe("");
  });

  it("reads stored snapshots defensively", () => {
    expect(parseSnapshot({ name: "Барні", microchipNumber: "1", phone: "bad", photo: "https://evil.example/x.png", species: "dragon" })).toEqual({ name: "Барні" });
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot([1])).toBeNull();
  });

  it("rebuilds settings from untrusted input", () => {
    const s = sanitizeSettings({ fields: { name: "yes", contact: true, extra: true }, marks: "x".repeat(900), phone: "nope" });
    expect(s.fields.name).toBe(false);
    expect(s.fields.contact).toBe(true);
    expect(s.marks).toHaveLength(300);
    expect(s.phone).toBe("");
    expect(Object.keys(s.fields)).not.toContain("extra");
  });
});

describe("family roles", () => {
  it("lets editors edit but only the owner manage access or delete", () => {
    expect([canEdit("owner"), canEdit("editor"), canEdit("viewer"), canEdit(undefined)]).toEqual([true, true, false, false]);
    expect([canManageAccess("owner"), canManageAccess("editor")]).toEqual([true, false]);
    expect([canDelete("owner"), canDelete("editor")]).toEqual([true, false]);
  });

  it("validates invite e-mails and explains every refusal", () => {
    expect(normalizeInviteEmail(" Borys@Example.com ")).toBe("borys@example.com");
    expect(normalizeInviteEmail("")).toBeNull();
    expect(normalizeInviteEmail("not-an-email")).toBeUndefined();
    for (const code of ["not_found", "revoked", "used", "expired", "own", "email_mismatch", "member_limit"]) expect(inviteErrorText(code)).not.toMatch(/Спробуйте ще раз/);
    expect(maskEmail("borys@example.com")).toBe("bo…@example.com");
  });
});

describe("tokens", () => {
  it("creates unguessable invite tokens and passport slugs; stores only a hash", async () => {
    const { hashToken, isPlausibleToken, newInviteToken, newPassportSlug } = await import("@/lib/server/petTokens");
    const token = newInviteToken();
    expect(isPlausibleToken(token)).toBe(true);
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toContain(token);
    const slugs = new Set(Array.from({ length: 200 }, newPassportSlug));
    expect(slugs.size).toBe(200);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]{16}$/);
  });
});

// ── Routes, with a small programmable stand-in for supabase-js ──────────────
type Op = { table: string; op: string; payload?: unknown; filters: Record<string, unknown> };
const ops: Op[] = [];
const store: { petRow: Record<string, unknown> | null; passport: Record<string, unknown> | null; updateHits: number; rpc: unknown } = { petRow: null, passport: null, updateHits: 1, rpc: null };

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => {
    const builder = (table: string, op: string, payload?: unknown) => {
      const filters: Record<string, unknown> = {};
      const result = () => {
        ops.push({ table, op, payload, filters });
        if (op === "select" && table === "pets") return { data: store.petRow, error: null };
        if (op === "select" && table === "pet_passports") return { data: store.passport, error: null };
        if (op === "update" && table === "pets") return { data: store.updateHits ? { ...(payload as object), owner_id: filters.owner_id, id: filters.id, created_at: "x", updated_at: "x" } : null, error: null };
        if (op === "insert" && table === "pet_invites") return { data: { id: "inv-1", ...(payload as object), created_at: "x", expires_at: "y" }, error: null };
        return { data: op === "select" ? [] : [{}], error: null };
      };
      const q: Record<string, unknown> = {};
      q.eq = (c: string, v: unknown) => { filters[c] = v; return q; };
      for (const m of ["is", "gt", "order", "limit", "select"]) q[m] = () => q;
      q.single = async () => result();
      q.maybeSingle = async () => result();
      q.then = (resolve: (v: unknown) => unknown) => resolve(result());
      return q;
    };
    return {
      from: (table: string) => ({
        select: () => builder(table, "select"),
        update: (p: unknown) => builder(table, "update", p),
        insert: (p: unknown) => builder(table, "insert", p),
        upsert: (p: unknown) => builder(table, "upsert", p),
        delete: () => builder(table, "delete"),
      }),
      rpc: async (fn: string, args: unknown) => { ops.push({ table: fn, op: "rpc", payload: args, filters: {} }); return { data: store.rpc ?? { ok: true }, error: null }; },
      auth: { getUser: async (t: string) => (t === "tok-anna" ? { data: { user: { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", email: "anna@example.com" } }, error: null } : { data: { user: null }, error: { message: "x" } }) },
    };
  },
}));

const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const OWNER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const H = { "sec-fetch-site": "same-origin", "content-type": "application/json", cookie: "vn_at=tok-anna" };
const ctx = { params: Promise.resolve({ id: "pet-barni1" }) };
const req = (url: string, method: string, body?: unknown) => new Request(`https://vetnear.example${url}`, { method, headers: H, body: body === undefined ? undefined : JSON.stringify(body) });

describe("sharing and passport routes", () => {
  beforeEach(() => {
    ops.length = 0;
    store.petRow = null; store.passport = null; store.updateHits = 1; store.rpc = null;
    process.env.SUPABASE_URL = "https://db.example";
    process.env.SUPABASE_ANON_KEY = "anon-key";
  });

  it("saves a shared card with UPDATE filtered by owner — never an upsert that would copy it", async () => {
    const route = await import("@/app/api/pets/[id]/route");
    const res = await route.PUT(req(`/api/pets/pet-barni1?owner=${OWNER}`, "PUT", { pet: { name: "Барні", animalType: "dog" } }), ctx);
    expect(res.status).toBe(200);
    expect(ops.some((o) => o.op === "upsert")).toBe(false);
    const update = ops.find((o) => o.op === "update" && o.table === "pets")!;
    expect(update.filters).toMatchObject({ owner_id: OWNER, id: "pet-barni1" });
    expect(JSON.stringify(update.payload)).not.toContain("owner_id");
  });

  it("refuses a viewer's write (the database matched no row) and any delete of someone else's card", async () => {
    const route = await import("@/app/api/pets/[id]/route");
    store.updateHits = 0;
    expect((await route.PUT(req(`/api/pets/pet-barni1?owner=${OWNER}`, "PUT", { pet: { name: "Барні", animalType: "dog" } }), ctx)).status).toBe(403);
    expect((await route.DELETE(req(`/api/pets/pet-barni1?owner=${OWNER}`, "DELETE"), ctx)).status).toBe(403);
    expect((await route.PUT(req(`/api/pets/pet-barni1?owner=not-a-uuid`, "PUT", { pet: { name: "Б", animalType: "dog" } }), ctx)).status).toBe(422);
  });

  it("shows members the family list with masked addresses; the owner sees them whole", async () => {
    const route = await import("@/app/api/pets/[id]/access/route");
    const family = (you: string) => ({
      owner: { userId: OWNER, email: "owner@example.com" },
      members: [{ userId: ANNA, email: "anna@example.com", role: you === "owner" ? "editor" : you, joinedAt: "x" }, { userId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc", email: "vira@example.com", role: "viewer", joinedAt: "x" }],
      you,
    });
    store.rpc = family("viewer");
    const asMember = await (await route.GET(req(`/api/pets/pet-barni1/access?owner=${OWNER}`, "GET"), ctx)).json();
    expect(asMember.access.owner.email).toBe("ow…@example.com");
    expect(asMember.access.members.map((m: { email: string }) => m.email)).toEqual(["anna@example.com", "vi…@example.com"]);
    expect(asMember.invites).toEqual([]);
    store.rpc = family("owner");
    const asOwner = await (await route.GET(req(`/api/pets/pet-barni1/access?owner=${OWNER}`, "GET"), ctx)).json();
    expect(asOwner.access.members[1].email).toBe("vira@example.com");
  });

  it("creates an invite link once and stores only the token's hash", async () => {
    const route = await import("@/app/api/pets/[id]/invites/route");
    const res = await route.POST(req("/api/pets/pet-barni1/invites", "POST", { role: "editor", email: "Borys@Example.com" }), ctx);
    const body = await res.json() as { link: string };
    const token = body.link.split("/share/")[1];
    const insert = ops.find((o) => o.op === "insert")!.payload as Record<string, string>;
    expect(insert.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(insert)).not.toContain(token);
    expect(insert).toMatchObject({ role: "editor", email: "borys@example.com", owner_id: ANNA });
    expect((await route.POST(req("/api/pets/pet-barni1/invites", "POST", { role: "admin" }), ctx)).status).toBe(422);
    expect((await route.POST(req("/api/pets/pet-barni1/invites", "POST", { role: "viewer", email: "anna@example.com" }), ctx)).status).toBe(422);
  });

  it("accepts invites only through the database function, with a hashed token", async () => {
    const route = await import("@/app/api/invites/route");
    await route.POST(req("/api/invites", "POST", { action: "accept", token: "A".repeat(32) }));
    const call = ops.find((o) => o.op === "rpc")!;
    expect(call.table).toBe("accept_pet_invite");
    expect((call.payload as { p_token_hash: string }).p_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect((await route.POST(req("/api/invites", "POST", { action: "accept", token: "short" }))).status).toBe(422);
  });

  it("builds the passport from the card in the database, not from what the browser sends", async () => {
    store.petRow = { owner_id: ANNA, id: "pet-barni1", name: "Барні", species: "dog", breed: null, sex: null, birth_date: null, weight_kg: null, notes: null, record: { microchipNumber: "804098100123456" } };
    const route = await import("@/app/api/pets/[id]/passport/route");
    const res = await route.PUT(req("/api/pets/pet-barni1/passport", "PUT", {
      enabled: true,
      settings: { fields: { name: true, chipped: true }, name: "Підробка" },
      snapshot: { name: "Підробка", microchipNumber: "1" },
    }), ctx);
    expect(res.status).toBe(200);
    const insert = ops.find((o) => o.op === "insert" && o.table === "pet_passports")!.payload as { snapshot: Record<string, unknown>; slug: string; enabled: boolean };
    expect(insert.snapshot).toEqual({ name: "Барні", chipped: true });
    expect(insert.slug).toMatch(/^[a-z0-9]{16}$/);
    expect(insert.enabled).toBe(true);
  });

  it("a passport exists only for the owner's own card", async () => {
    const route = await import("@/app/api/pets/[id]/passport/route");
    store.petRow = null; // a shared card is not "own": owner_id filter matches nothing
    expect((await route.PUT(req("/api/pets/pet-barni1/passport", "PUT", { enabled: true }), ctx)).status).toBe(404);
    expect(ops.some((o) => o.table === "pet_passports" && (o.op === "insert" || o.op === "update"))).toBe(false);
  });
});
