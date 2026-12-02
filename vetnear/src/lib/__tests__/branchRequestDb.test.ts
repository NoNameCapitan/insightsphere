import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { it, expect } from "vitest";

it("upgrades legacy partner requests, leaves public roles locked out and permits only linked basic requests", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated; create table published_places (id text primary key);");
    const sql = readFileSync("supabase/migrations/006_billing_foundation.sql", "utf8");
    const interest = sql.slice(sql.indexOf("create table if not exists partner_interest"), sql.indexOf("-- Same lockdown"));
    await db.exec(interest);
    await db.exec("alter table partner_interest enable row level security; revoke all on partner_interest from public, anon, authenticated");
    const insert = (id: string, plan: string, branch?: string) => db.query(
      `insert into partner_interest(id,place_name,phone,email,plan${branch ? ",place_id" : ""}) values ($1,'Clinic','0440000000','a@example.org',$2${branch ? ",$3" : ""})`, branch ? [id,plan,branch] : [id,plan],
    );
    await insert("legacy", "network");
    const upgrade = readFileSync("supabase/migrations/011_branch_requests.sql", "utf8");
    await db.exec(upgrade); await db.exec(upgrade);
    await insert("claim", "free", "kyiv-branch");
    await expect(insert("invalid", "free")).rejects.toThrow(/check constraint/);
    await db.exec("set role anon");
    await expect(db.query("select * from partner_interest")).rejects.toThrow(/permission denied/);
  } finally { await db.close(); }
}, 30000);
