// Live Google Maps results for the list on /nearby (1.62).
//
// Asked only when the reader presses "Ще з Google Maps". Nothing Google says
// is stored, cached or logged here: the answer goes straight to the reader
// with Google Maps named as its source (src/lib/google/places.ts). The key
// stays on the server (GOOGLE_PLACES_API_KEY, never NEXT_PUBLIC_); without it
// the route says so and the page offers a plain link to Google Maps instead.
import { NextResponse, type NextRequest } from "next/server";
import { clientKeyFromRequest, createServerRateLimiter } from "@/lib/security/serverRateLimit";
import {
  GOOGLE_ATTRIBUTION,
  GOOGLE_TEXT_SEARCH_URL,
  googleCategoryFor,
  googleFieldMask,
  inUkraine,
  readTextSearch,
  textSearchBody,
} from "@/lib/google/places";
import type { PlaceCategory } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 10;

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function positiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

// A reader can look a few times a minute; the whole site has a daily budget,
// so a bot or a bug cannot run up the owner's Google bill.
const perReader = createServerRateLimiter({ namespace: "gplaces", limit: 8, windowMs: 60_000 });
const perDay = createServerRateLimiter({
  namespace: "gplaces-day",
  limit: positiveInt(process.env.GOOGLE_PLACES_DAILY_CAP, 150),
  windowMs: 24 * 60 * 60 * 1000,
});

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return NextResponse.json(body, { status, headers: { ...NO_STORE, ...extra } });
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) return json({ available: false, error: "Пошук у Google Maps тут не підключено." }, 503);

  const reader = await perReader(clientKeyFromRequest(request));
  if (!reader.allowed) {
    return json({ available: true, error: "Забагато запитів. Спробуйте за хвилину." }, 429, { "Retry-After": String(reader.retryAfterSec) });
  }

  const search = request.nextUrl.searchParams;
  const latitude = Number(search.get("lat"));
  const longitude = Number(search.get("lng"));
  const radiusKm = Number(search.get("r") ?? 10);
  const query = (search.get("q") ?? "").trim();
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !inUkraine({ latitude, longitude })) {
    return json({ error: "Потрібна точка в Україні." }, 400);
  }
  if (!Number.isFinite(radiusKm) || radiusKm <= 0 || query.length > 80) {
    return json({ error: "Неправильний запит." }, 400);
  }

  const today = await perDay("site");
  if (!today.allowed) {
    return json({ available: true, error: "Пошук у Google Maps на сьогодні вичерпано. Відкрийте Google Maps напряму." }, 429, { "Retry-After": String(today.retryAfterSec) });
  }

  const category = googleCategoryFor(search.get("category") as PlaceCategory | "all" | null);
  const withPhone = process.env.GOOGLE_PLACES_WITH_PHONE === "1";
  try {
    const response = await fetch(GOOGLE_TEXT_SEARCH_URL, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(6_000),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": apiKey, "X-Goog-FieldMask": googleFieldMask(withPhone) },
      body: JSON.stringify(textSearchBody({ category, query, center: { latitude, longitude }, radiusKm })),
    });
    if (!response.ok) {
      // Status only: never the key, the query or the reader's point.
      console.error(`[google-places] upstream ${response.status}`);
      return json({ available: true, error: "Google Maps зараз не відповідає." }, 502);
    }
    return json({ available: true, category, source: GOOGLE_ATTRIBUTION, places: readTextSearch(await response.json(), 20) });
  } catch {
    return json({ available: true, error: "Google Maps зараз не відповідає." }, 504);
  }
}
