import { NextResponse } from "next/server";
import { rowToPet, type PetRow } from "@/lib/pets/cloudModel";
import { isMemberRole } from "@/lib/pets/sharing";
import { getUserClient, getUserSession, isAuthConfigured, withSession } from "@/lib/server/userAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/pets → the signed-in user's own cards and the cards shared with
 * them (RLS, migration 008). Shared cards carry `sharedRole`.
 */
export async function GET(req: Request): Promise<Response> {
  if (!isAuthConfigured()) return NextResponse.json({ error: "Accounts disabled" }, { status: 503 });
  const session = await getUserSession(req);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const db = getUserClient(session.accessToken)!;
  const [pets, memberships] = await Promise.all([
    db.from("pets").select("*").order("updated_at", { ascending: false }).limit(80),
    db.from("pet_members").select("owner_id, pet_id, role").eq("user_id", session.user.id),
  ]);
  if (pets.error) {
    console.error("[api/pets] list failed:", pets.error.message);
    return withSession(NextResponse.json({ error: "Storage error" }, { status: 500 }), session);
  }
  const roles = new Map((memberships.data ?? []).map((m: { owner_id: string; pet_id: string; role: string }) => [`${m.owner_id}/${m.pet_id}`, m.role]));
  const list = (pets.data as PetRow[]).map((row) => {
    const pet = rowToPet(row);
    if (row.owner_id && row.owner_id !== session.user.id) {
      const role = roles.get(`${row.owner_id}/${row.id}`);
      pet.sharedRole = isMemberRole(role) ? role : "viewer";
    }
    return pet;
  });
  return withSession(NextResponse.json({ pets: list }), session);
}
