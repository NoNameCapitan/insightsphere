// Family access and the public passport on a real Postgres engine (PGlite):
// every guarantee here is enforced by the database, not by the app.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { rowToPet, type PetRow } from "@/lib/pets/cloudModel";
import { buildSnapshot, DEFAULT_SETTINGS, sanitizeSettings, type PassportSettings } from "@/lib/pets/passport";

const DIR = join(process.cwd(), "supabase/migrations");
const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; // owner
const BORYS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; // family (editor)
const VIRA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"; // viewer
const STRANGER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const EMAILS: Record<string, string> = { [ANNA]: "anna@example.com", [BORYS]: "borys@example.com", [VIRA]: "vira@example.com", [STRANGER]: "x@example.com" };
const hash = (n: number) => n.toString(16).padStart(64, "0");

let db: PGlite;
const rows = async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows;
const attempt = async (sql: string, params?: unknown[]) => {
  try { return { rows: await rows(sql, params), error: "" }; } catch (cause) { return { rows: [], error: cause instanceof Error ? cause.message : String(cause) }; }
};
async function as<T>(role: "anon" | "authenticated", userId: string | null, fn: () => Promise<T>): Promise<T> {
  const claims = userId ? JSON.stringify({ sub: userId, email: EMAILS[userId] }) : "";
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId ?? ""}', false); select set_config('request.jwt.claims', '${claims}', false);`);
  try { return await fn(); } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '', false);`);
  }
}
const call = async (userId: string, sql: string, params: unknown[]) =>
  as("authenticated", userId, async () => (await rows<{ r: Record<string, unknown> | null }>(sql, params))[0].r);

describe("family access and passport (migration 008)", () => {
  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key, email text);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
      grant usage on schema auth, public to anon, authenticated, service_role;
      create schema cron;
      create table cron.job (jobid bigserial primary key, jobname text, schedule text, command text);
      create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job(jobname, schedule, command) values (n, s, c) returning jobid $$;
      create function cron.unschedule(j bigint) returns boolean language sql as $$ delete from cron.job where jobid = j returning true $$;
    `);
    for (let pass = 0; pass < 2; pass++) {
      for (const file of readdirSync(DIR).sort()) await db.exec(readFileSync(join(DIR, file), "utf8").replace(/create extension if not exists pg_cron;/g, ""));
    }
    for (const [id, email] of Object.entries(EMAILS)) await rows(`insert into auth.users values ($1,$2)`, [id, email]);
    await as("authenticated", ANNA, () => rows(`insert into pets (id, name, species, record) values ('pet-barni1','Барні','dog','{"microchipNumber":"804098100123456","vaccinations":[{"id":"v1"}]}')`));
    await as("authenticated", ANNA, () => rows(`insert into pet_invites (pet_id, token_hash, role) values ('pet-barni1',$1,'editor')`, [hash(1)]));
    await as("authenticated", ANNA, () => rows(`insert into pet_invites (pet_id, token_hash, role, email) values ('pet-barni1',$1,'viewer','vira@example.com')`, [hash(2)]));
  }, 60_000);

  it("a stranger sees nothing until they accept an invite", async () => {
    expect(await as("authenticated", STRANGER, () => rows(`select id from pets`))).toHaveLength(0);
    expect(await as("authenticated", STRANGER, () => rows(`select * from pet_invites`))).toHaveLength(0);
    expect(await call(STRANGER, `select pet_access($1,'pet-barni1') r`, [ANNA])).toBeNull();
  });

  it("previews an invite without revealing addresses", async () => {
    const preview = await call(BORYS, `select pet_invite_preview($1) r`, [hash(1)]);
    expect(preview).toMatchObject({ ok: true, petName: "Барні", role: "editor", status: "open", emailBound: false });
    expect(JSON.stringify(preview)).not.toMatch(/@/);
    expect(await call(ANNA, `select pet_invite_preview($1) r`, [hash(1)])).toMatchObject({ status: "own" });
  });

  it("joins through a single-use invite and shows up in the member's list", async () => {
    expect(await call(BORYS, `select accept_pet_invite($1) r`, [hash(1)])).toMatchObject({ ok: true, role: "editor", ownerId: ANNA, petId: "pet-barni1" });
    expect(await call(BORYS, `select accept_pet_invite($1) r`, [hash(1)])).toMatchObject({ ok: true, already: true });
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, [hash(1)])).toEqual({ ok: false, error: "used" });
    expect(await as("authenticated", BORYS, () => rows(`select owner_id, id from pets`))).toEqual([{ owner_id: ANNA, id: "pet-barni1" }]);
  });

  it("binds an invite to one e-mail address when the owner asks", async () => {
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, [hash(2)])).toEqual({ ok: false, error: "email_mismatch" });
    expect(await call(VIRA, `select accept_pet_invite($1) r`, [hash(2)])).toMatchObject({ ok: true, role: "viewer" });
  });

  it("refuses expired and revoked invites", async () => {
    await as("authenticated", ANNA, () => rows(`insert into pet_invites (pet_id, token_hash, role, created_at, expires_at) values ('pet-barni1',$1,'viewer', now() - interval '8 days', now() - interval '1 day')`, [hash(3)]));
    await as("authenticated", ANNA, () => rows(`insert into pet_invites (pet_id, token_hash, role) values ('pet-barni1',$1,'viewer')`, [hash(4)]));
    await as("authenticated", ANNA, () => rows(`update pet_invites set revoked_at = now() where token_hash = $1`, [hash(4)]));
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, [hash(3)])).toEqual({ ok: false, error: "expired" });
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, [hash(4)])).toEqual({ ok: false, error: "revoked" });
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, [hash(99)])).toEqual({ ok: false, error: "not_found" });
    expect((await as("authenticated", STRANGER, () => attempt(`insert into pet_invites (owner_id, pet_id, token_hash, role) values ($1,'pet-barni1',$2,'editor')`, [ANNA, hash(5)]))).error).toMatch(/row-level security/);
  });

  it("editors edit the card; viewers only read; nobody but the owner deletes", async () => {
    expect(await as("authenticated", BORYS, () => rows(`update pets set weight_kg = 31.5 where id='pet-barni1' returning id`))).toHaveLength(1);
    expect(await as("authenticated", VIRA, () => rows(`update pets set weight_kg = 1 where id='pet-barni1' returning id`))).toHaveLength(0);
    expect(await as("authenticated", BORYS, () => rows(`delete from pets where id='pet-barni1' returning id`))).toHaveLength(0);
    expect((await rows<{ w: string }>(`select weight_kg::text w from pets where id='pet-barni1'`))[0].w).toBe("31.50");
  });

  it("nobody can move a card to another owner, not even an editor", async () => {
    expect((await as("authenticated", BORYS, () => attempt(`update pets set owner_id=$1 where id='pet-barni1'`, [BORYS]))).error).toMatch(/immutable|row-level security/);
    expect((await as("authenticated", ANNA, () => attempt(`update pets set id='pet-other1' where id='pet-barni1'`))).error).toMatch(/immutable/);
  });

  it("shows who has access to the owner and members only", async () => {
    const access = await call(VIRA, `select pet_access($1,'pet-barni1') r`, [ANNA]) as { owner: { email: string }; members: { email: string; role: string }[]; you: string };
    expect(access.owner.email).toBe("anna@example.com");
    expect(access.members.map((m) => `${m.email}:${m.role}`)).toEqual(["borys@example.com:editor", "vira@example.com:viewer"]);
    expect(access.you).toBe("viewer");
    expect(await as("authenticated", BORYS, () => rows(`select user_id from pet_members`))).toHaveLength(2);
  });

  it("only the owner changes roles; a member can leave on their own", async () => {
    expect(await as("authenticated", BORYS, () => rows(`update pet_members set role='editor' where user_id=$1 returning user_id`, [VIRA]))).toHaveLength(0);
    expect(await as("authenticated", BORYS, () => rows(`delete from pet_members where user_id=$1 returning user_id`, [VIRA]))).toHaveLength(0);
    expect(await as("authenticated", VIRA, () => rows(`delete from pet_members where user_id=$1 returning user_id`, [VIRA]))).toHaveLength(1);
    expect(await as("authenticated", VIRA, () => rows(`select id from pets`))).toHaveLength(0);
    expect(await as("authenticated", ANNA, () => rows(`update pet_members set role='viewer' where user_id=$1 returning role`, [BORYS]))).toEqual([{ role: "viewer" }]);
    expect(await as("authenticated", BORYS, () => rows(`update pets set weight_kg = 2 where id='pet-barni1' returning id`))).toHaveLength(0);
  });

  it("the public passport is built from the live card: allow-listed fields, only while enabled", async () => {
    const settings = sanitizeSettings({ ...DEFAULT_SETTINGS, fields: { ...DEFAULT_SETTINGS.fields, contact: true }, phone: "+380671234567", marks: "біла пляма" });
    await as("authenticated", ANNA, () => rows(
      `insert into pet_passports (pet_id, slug, enabled, snapshot, settings) values ('pet-barni1','abcdefgh12345678', true, $1, $2)`,
      [JSON.stringify({ name: "Барні", microchipNumber: "804098100123456", vaccinations: [1], address: "вул. X" }), JSON.stringify(settings)],
    ));
    // Whatever the application stores, the saved snapshot keeps only allow-listed keys.
    const stored = (await rows<{ snapshot: Record<string, unknown> }>(`select snapshot from pet_passports`))[0].snapshot;
    expect(stored).toEqual({ name: "Барні" });
    const read = async (slug = "abcdefgh12345678") => as("anon", null, async () => (await rows<{ r: { snapshot: Record<string, unknown> } | null }>(`select public_passport($1) r`, [slug]))[0].r);
    const pub = await read();
    expect(pub?.snapshot).toEqual({ name: "Барні", species: "dog", chipped: true, marks: "біла пляма", phone: "+380671234567", message: DEFAULT_SETTINGS.message });
    expect(JSON.stringify(pub)).not.toMatch(/804098|вул\.|v1/);
    await as("authenticated", ANNA, () => rows(`update pet_passports set enabled = false`));
    expect(await read()).toBeNull();
    expect(await read("bad slug")).toBeNull();
    await as("authenticated", ANNA, () => rows(`update pet_passports set enabled = true`));
  });

  it("a family member's edit reaches the public passport at once", async () => {
    await as("authenticated", ANNA, () => rows(`update pet_members set role='editor' where user_id=$1`, [BORYS]));
    expect(await as("authenticated", BORYS, () => rows(`update pets set name='Барні Великий', breed='Лабрадор' where id='pet-barni1' returning id`))).toHaveLength(1);
    const pub = await as("anon", null, async () => (await rows<{ r: { snapshot: Record<string, unknown> } }>(`select public_passport('abcdefgh12345678') r`))[0].r);
    expect(pub.snapshot).toMatchObject({ name: "Барні Великий", breed: "Лабрадор" });
    // ...but the family member still cannot touch the passport itself.
    expect(await as("authenticated", BORYS, () => rows(`update pet_passports set enabled = false returning pet_id`))).toHaveLength(0);
  });

  it("the database builds exactly the snapshot the app previews (parity with buildSnapshot)", async () => {
    const photo = `data:image/png;base64,${"A".repeat(40)}`;
    const cards: [Omit<PetRow, "record"> & { record: Record<string, unknown> }, PassportSettings][] = [
      [{ id: "pet-parity1", name: "  Мурка   Люся ", species: "cat", breed: null, sex: null, birth_date: null, weight_kg: null, notes: "алергія", record: { photoUrl: photo, microchipNumber: " " } }, DEFAULT_SETTINGS],
      [{ id: "pet-parity2", name: "Рекс", species: "dog", breed: "Вівчарка", sex: "male", birth_date: null, weight_kg: 30, notes: null, record: { photoUrl: "https://evil.example/x.png", microchipNumber: "900111" } },
        { fields: { name: true, species: false, breed: true, photo: true, chipped: true, marks: true, contact: true, message: false }, marks: "  шрам  на вусі ", phone: "+380501112233", telegram: "rex_home", message: "x" }],
      [{ id: "pet-parity3", name: "Кеша", species: "bird", breed: "Хвилястий", sex: null, birth_date: null, weight_kg: null, notes: null, record: {} },
        { fields: { name: false, species: true, breed: false, photo: false, chipped: false, marks: false, contact: true, message: true }, marks: "", phone: "", telegram: "", message: "Я  говорю «привіт»" }],
    ];
    for (const [card, settings] of cards) {
      await as("authenticated", ANNA, () => rows(
        `insert into pets (id, name, species, breed, sex, weight_kg, notes, record) values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [card.id, card.name, card.species, card.breed, card.sex, card.weight_kg, card.notes, JSON.stringify(card.record)],
      ));
      const clean = sanitizeSettings(settings);
      const [db] = await rows<{ snap: Record<string, unknown>; row: PetRow }>(
        `select passport_snapshot($1::jsonb, p) snap, to_jsonb(p) row from pets p where id = $2`, [JSON.stringify(clean), card.id]);
      expect(db.snap, card.id).toEqual(JSON.parse(JSON.stringify(buildSnapshot(rowToPet(db.row), clean))));
      await rows(`delete from pets where id = $1`, [card.id]);
    }
  });

  it("strangers cannot call the snapshot builder directly", async () => {
    expect((await as("anon", null, () => attempt(`select passport_text('x', 5)`))).error).toMatch(/permission denied/);
    expect((await as("authenticated", STRANGER, () => attempt(`select passport_snapshot('{}'::jsonb, p) from pets p`))).error).toMatch(/permission denied/);
  });

  it("strangers, members and guests cannot read or write passports directly", async () => {
    expect((await as("anon", null, () => attempt(`select * from pet_passports`))).error).toMatch(/permission denied/);
    expect(await as("authenticated", BORYS, () => rows(`select * from pet_passports`))).toHaveLength(0);
    expect(await as("authenticated", BORYS, () => rows(`update pet_passports set enabled = true returning pet_id`))).toHaveLength(0);
    expect((await as("anon", null, () => attempt(`select accept_pet_invite($1)`, [hash(1)]))).error).toMatch(/permission denied/);
  });

  it("deleting the card removes members, invites and the passport", async () => {
    await as("authenticated", ANNA, () => rows(`delete from pets where id='pet-barni1'`));
    for (const table of ["pet_members", "pet_invites", "pet_passports"]) {
      expect((await rows<{ c: number }>(`select count(*)::int c from ${table}`))[0].c, table).toBe(0);
    }
  });
});
