import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { readJsonBody } from "@/lib/server/requestBody";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { sanitizeSubmissionInput } from "@/lib/server/submissionValidation";
import { branchDirectory, sameBranch } from "@/lib/partners/branches";
import { getPublicPlaces } from "@/lib/server/placesFeed";
import {
  clientKeyFromRequest,
  createServerRateLimiter,
} from "@/lib/security/serverRateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public write endpoint => strict limit: 5 submissions / 10 min / IP.
const limit = createServerRateLimiter({ namespace: "submissions", limit: 5, windowMs: 10 * 60_000 });

export async function POST(req: Request): Promise<Response> {
  const rl = await limit(clientKeyFromRequest(req));
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Забагато заявок. Спробуйте пізніше." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );
  }

  const db = getSupabaseAdmin();
  if (!db) {
    // Backend not configured — client keeps its localStorage copy (demo mode).
    return NextResponse.json({ ok: false, backend: "disabled" }, { status: 503 });
  }

  let body: unknown;
  const parsedBody = await readJsonBody(req);
  if (!parsedBody.ok) {
    return NextResponse.json({ error: parsedBody.error }, { status: parsedBody.status });
  }
  body = parsedBody.value;

  const parsed = sanitizeSubmissionInput(body);
  if (!parsed.ok || !parsed.value) {
    return NextResponse.json({ error: "Validation failed", details: parsed.errors }, { status: 422 });
  }

  if (sameBranch(branchDirectory((await getPublicPlaces()).places), parsed.value.name, parsed.value.address)) {
    return NextResponse.json({ error: "Branch already listed" }, { status: 409 });
  }
  const now = new Date().toISOString();
  const id = `sub_${Date.now().toString(36)}_${randomBytes(6).toString("hex")}`;
  const submission = { ...parsed.value, id, createdAt: now, updatedAt: now };

  const { error } = await db.from("partner_submissions").insert({
    id,
    status: submission.status,
    category: submission.category,
    district: submission.district,
    name: submission.name,
    data: submission,
    created_at: now,
    updated_at: now,
  });
  if (error) {
    console.error("[api/submissions] insert failed:", error.message);
    return NextResponse.json({ error: "Storage error" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, id, status: submission.status }, { status: 201 });
}
