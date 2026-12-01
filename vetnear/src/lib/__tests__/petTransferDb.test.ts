// Handing a card over to a family member (migration 010), on a real Postgres
// engine (PGlite): the database decides who may offer, accept and what moves.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

const DIR = join(process.cwd(), "supabase/migrations");
const ANNA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"; // owner
const BORYS = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"; // family (editor), will receive the card
const VIRA = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"; // viewer
const STRANGER = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const EMAILS: Record<string, string> = { [ANNA]: "anna@example.com", [BORYS]: "borys@example.com", [VIRA]: "vira@example.com", [STRANGER]: "x@example.com" };

let db: PGlite;
const rows = async <T = Record<string, unknown>>(sql: string, params?: unknown[]) => (await db.query<T>(sql, params)).rows;
const attempt = async (sql: string, params?: unknown[]) => {
  try { return { rows: await rows(sql, params), error: "" }; } catch (cause) { return { rows: [], error: cause instanceof Error ? cause.message : String(cause) }; }
};
async function as<T>(role: "anon" | "authenticated", userId: string | null, fn: () => Promise<T>): Promise<T> {
  const claims = userId ? JSON.stringify({ sub: userId, email: EMAILS[userId] }) : "";
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${userId ?? ""}', false); select set_config('request.jwt.claims', '${claims}', false);`);
  try { return await fn(); } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false); select set_config('request.jwt.claims', '', false); select set_config('vetnear.pet_transfer', '', false);`);
  }
}
const call = async (userId: string, sql: string, params: unknown[]) =>
  as("authenticated", userId, async () => (await rows<{ r: Record<string, unknown> | null }>(sql, params))[0].r);
const offer = (to: string, pet = "pet-barni1") => as("authenticated", ANNA, () => attempt(`insert into pet_transfers (pet_id, to_user) values ($1, $2)`, [pet, to]));
const accept = (userId: string, owner = ANNA, pet = "pet-barni1") => call(userId, `select accept_pet_transfer($1, $2) r`, [owner, pet]);

describe("handing a card over (migration 010)", () => {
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
    await as("authenticated", ANNA, async () => {
      await rows(`insert into pets (id, name, species, record) values ('pet-barni1','Барні','dog','{"microchipNumber":"804098100123456"}')`);
      await rows(`insert into pet_invites (pet_id, token_hash, role) values ('pet-barni1',$1,'editor')`, ["1".padStart(64, "0")]);
      await rows(`insert into pet_invites (pet_id, token_hash, role) values ('pet-barni1',$1,'viewer')`, ["2".padStart(64, "0")]);
      await rows(`insert into pet_passports (pet_id, slug, enabled, snapshot, settings) values ('pet-barni1','abcdefgh12345678', true, $1, $2)`, [
        JSON.stringify({ name: "Барні", phone: "+380671234567" }),
        JSON.stringify({ fields: { name: true, contact: true, message: true }, phone: "+380671234567", telegram: "anna_home", message: "Мене чекають вдома" }),
      ]);
    });
    await call(BORYS, `select accept_pet_invite($1) r`, ["1".padStart(64, "0")]);
    await call(VIRA, `select accept_pet_invite($1) r`, ["2".padStart(64, "0")]);
    await as("authenticated", ANNA, () => rows(`insert into pet_invites (pet_id, token_hash, role) values ('pet-barni1',$1,'viewer')`, ["3".padStart(64, "0")]));
  }, 60_000);

  it("only the owner offers, and only to a current member of the card", async () => {
    expect((await offer(STRANGER)).error).toMatch(/foreign key/);
    expect((await as("authenticated", BORYS, () => attempt(`insert into pet_transfers (owner_id, pet_id, to_user) values ($1,'pet-barni1',$2)`, [ANNA, BORYS]))).error).toMatch(/row-level security/);
    expect((await offer(BORYS)).error).toBe("");
    expect((await offer(VIRA)).error).toMatch(/duplicate key|unique/); // one open offer per card
  });

  it("the offer is visible to the owner and the recipient only", async () => {
    expect(await as("authenticated", VIRA, () => rows(`select * from pet_transfers`))).toHaveLength(0);
    expect(await as("authenticated", STRANGER, () => rows(`select * from pet_transfers`))).toHaveLength(0);
    expect(await as("authenticated", BORYS, () => rows(`select to_user from pet_transfers`))).toEqual([{ to_user: BORYS }]);
    expect((await call(VIRA, `select pet_access($1,'pet-barni1') r`, [ANNA]))?.transfer).toBeNull();
    expect((await call(BORYS, `select pet_access($1,'pet-barni1') r`, [ANNA]))?.transfer).toMatchObject({ toUserId: BORYS });
    expect((await call(ANNA, `select pet_access($1,'pet-barni1') r`, [ANNA]))?.transfer).toMatchObject({ toUserId: BORYS });
  });

  it("nobody else can accept, and nobody can move a card by hand — not even with the flag", async () => {
    expect(await accept(VIRA)).toEqual({ ok: false, error: "not_found" });
    expect(await accept(STRANGER)).toEqual({ ok: false, error: "not_found" });
    expect((await as("anon", null, () => attempt(`select accept_pet_transfer($1,'pet-barni1')`, [ANNA]))).error).toMatch(/permission denied/);
    const forced = await as("authenticated", BORYS, async () => {
      await rows(`select set_config('vetnear.pet_transfer', 'on', false)`);
      return attempt(`update pets set owner_id = $1 where id = 'pet-barni1'`, [BORYS]);
    });
    expect(forced.error).toMatch(/immutable|row-level security/);
    expect((await rows<{ owner_id: string }>(`select owner_id from pets where id='pet-barni1'`))[0].owner_id).toBe(ANNA);
  });

  it("refuses an expired offer and a card id the recipient already uses", async () => {
    await rows(`update pet_transfers set created_at = now() - interval '9 days', expires_at = now() - interval '2 days'`);
    expect(await accept(BORYS)).toEqual({ ok: false, error: "expired" });
    await rows(`update pet_transfers set created_at = now(), expires_at = now() + interval '7 days'`);
    await as("authenticated", BORYS, () => rows(`insert into pets (id, name, species) values ('pet-barni1','Інший Барні','dog')`));
    expect(await accept(BORYS)).toEqual({ ok: false, error: "id_clash" });
    await as("authenticated", BORYS, () => rows(`delete from pets where owner_id = $1 and id = 'pet-barni1'`, [BORYS]));
  });

  it("the recipient can decline; the owner can offer again", async () => {
    expect(await as("authenticated", BORYS, () => rows(`delete from pet_transfers returning pet_id`))).toHaveLength(1);
    expect(await accept(BORYS)).toEqual({ ok: false, error: "not_found" });
    expect((await offer(BORYS)).error).toBe("");
  });

  it("accepting moves the card, keeps the family and keeps the former owner on as family", async () => {
    expect(await accept(BORYS)).toEqual({ ok: true, ownerId: BORYS, petId: "pet-barni1", formerOwner: ANNA });
    expect(await rows(`select owner_id, name from pets where id='pet-barni1'`)).toEqual([{ owner_id: BORYS, name: "Барні" }]);
    const members = await rows<{ user_id: string; role: string; owner_id: string }>(`select owner_id, user_id, role from pet_members order by user_id`);
    expect(members).toEqual([{ owner_id: BORYS, user_id: ANNA, role: "editor" }, { owner_id: BORYS, user_id: VIRA, role: "viewer" }]);
    expect(await rows(`select * from pet_transfers`)).toHaveLength(0);
    const access = await call(ANNA, `select pet_access($1,'pet-barni1') r`, [BORYS]) as { you: string; owner: { email: string } };
    expect(access.you).toBe("editor");
    expect(access.owner.email).toBe("borys@example.com");
  });

  it("revokes the former owner's open invitation links", async () => {
    const open = await rows(`select id from pet_invites where accepted_at is null and revoked_at is null`);
    expect(open).toHaveLength(0);
    expect(await call(STRANGER, `select accept_pet_invite($1) r`, ["3".padStart(64, "0")])).toEqual({ ok: false, error: "revoked" });
  });

  it("switches the passport off and erases the former owner's contact", async () => {
    const [p] = await rows<{ enabled: boolean; settings: Record<string, unknown>; snapshot: Record<string, unknown>; owner_id: string; slug: string }>(`select owner_id, slug, enabled, settings, snapshot from pet_passports`);
    expect(p).toMatchObject({ owner_id: BORYS, slug: "abcdefgh12345678", enabled: false });
    expect(JSON.stringify(p.settings) + JSON.stringify(p.snapshot)).not.toMatch(/380671234567|anna_home/);
    expect((p.settings.fields as Record<string, boolean>).contact).toBe(false);
    expect(p.settings.message).toBe("Мене чекають вдома");
    expect(await as("anon", null, async () => (await rows<{ r: unknown }>(`select public_passport('abcdefgh12345678') r`))[0].r)).toBeNull();
    // The former owner no longer manages it; the new owner does.
    expect(await as("authenticated", ANNA, () => rows(`update pet_passports set enabled = true returning pet_id`))).toHaveLength(0);
    expect(await as("authenticated", BORYS, () => rows(`update pet_passports set enabled = true returning pet_id`))).toHaveLength(1);
  });

  it("the new owner holds every owner's right; the former owner holds a member's", async () => {
    expect(await as("authenticated", ANNA, () => rows(`delete from pets where id='pet-barni1' returning id`))).toHaveLength(0);
    expect(await as("authenticated", ANNA, () => rows(`update pets set weight_kg = 30 where id='pet-barni1' returning id`))).toHaveLength(1);
    expect(await as("authenticated", BORYS, () => rows(`update pet_members set role='viewer' where user_id=$1 returning role`, [ANNA]))).toEqual([{ role: "viewer" }]);
  });

  it("an offer disappears with the membership it names", async () => {
    await as("authenticated", BORYS, () => rows(`insert into pet_transfers (pet_id, to_user) values ('pet-barni1', $1)`, [VIRA]));
    expect(await as("authenticated", VIRA, () => rows(`delete from pet_members where user_id=$1 returning user_id`, [VIRA]))).toHaveLength(1);
    expect(await rows(`select * from pet_transfers`)).toHaveLength(0);
  });
});
