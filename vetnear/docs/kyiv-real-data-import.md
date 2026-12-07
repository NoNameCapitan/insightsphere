# Kyiv real-data import

How to replace the synthetic demo dataset with manually verified Kyiv places.
Until this is done, the app must run in demo mode (see data provenance + badges).

## Source of truth

`data/templates/places-import.csv` defines the import schema. One row = one place.
All rows must be **manually verified** before import (see
`docs/data-verification-checklist.md`). Demo rows must never be mixed into a
"verified" import file.

## Columns

| Column | Required | Notes |
|---|---|---|
| `name` | yes | Official business name |
| `category` | yes | One of: `veterinary_clinic, emergency_vet, pet_store, vet_pharmacy, grooming, shelter, animal_volunteer_help, pet_boarding, dog_walking, dog_training, pet_friendly_place, other_pet_service` |
| `district` | yes | Kyiv district slug (e.g. `darnytskyi`, `pecherskyi`) |
| `address` | yes | Street address |
| `lat`, `lng` | **yes for map** | Decimal degrees. **No coordinates ⇒ the place is `needs_geocoding` and cannot appear on the map** (see coordinate-safety rules). |
| `phone` | yes | E.164 preferred (`+380...`) |
| `email`, `website`, `instagram`, `facebook`, `telegram` | no | Real, checked links only — never placeholder/demo URLs in a verified import |
| `working_hours` | yes | Human-readable; `24/7` for round-the-clock |
| `animal_types` | yes | `;`-separated (e.g. `dog;cat`) |
| `services` | no | `;`-separated |
| `emergency_available` | yes | `true`/`false` — **only `true` if manually confirmed** |
| `appointment_required`, `delivery_available`, `pickup_available` | no | `true`/`false` |
| `data_source` | yes | `manual_verified` for launch data (`manual_unverified` only for staging) |
| `verification_status` | yes | `verified` for launch data; `needs_geocoding` if coordinates are missing |
| `last_verified_at` | yes | ISO date `YYYY-MM-DD` of the manual check |
| `verified_by` | yes | Who verified it |
| `notes` | no | Free text (how/when verified) |

## Process

1. Collect candidate places (manual research; OSM/Google only as leads, never as
   the verified record).
2. Manually verify each row against `docs/data-verification-checklist.md`.
3. Fill the CSV. Geocode addresses to `lat`/`lng`; if you cannot, set
   `verification_status=needs_geocoding` and leave it off the map.
4. Convert the verified CSV into `Place[]` and replace `src/lib/data/places.ts`
   (keep `dataSource`/`verificationStatus`/`lastVerifiedAt` on every record).
5. Run `npm run verify` (lint + tsc + build). Confirm emergency listings are
   `verified` (see `isEmergencySearchSafe`).

## Emergency data (safety-critical — strict rule)

Any place where `category = emergency_vet` **or** `emergency_available = true`
**requires manual phone verification** and must be set to
`verification_status = verified` (with `data_source = manual_verified` and a
`last_verified_at` date recorded at the time of the call). A row that has not
been phone-verified must not be marked `verified` and must not set
`emergency_available = true`.

**Demo emergency data must never appear in public emergency discovery.** In the
app, demo/unverified emergency listings are hidden from public emergency-first
results unless `NEXT_PUBLIC_SHOW_DEMO_EMERGENCY=true` (dev/staging only); when
hidden, a safe empty state is shown instead.

## Google Places: live block and call queue (1.62)

Google's terms allow keeping a **place ID** and nothing else. Name, address,
phone and position may only be shown live, credited to "Google Maps". They are
never stored and never drawn on a non-Google map. So Google feeds the product
in exactly two ways:

1. **Live, for readers.** "Ще з Google Maps" under the list on `/nearby`
   (`src/components/GoogleMore.tsx` → `/api/google-places`). It loads only on a
   button press, uses a minimal field mask, and is never cached or stored. It
   leaves out closed places and places we already list. Per-reader and daily
   limits apply (`GOOGLE_PLACES_DAILY_CAP`). It is never shown on `/map` or on
   the list's map view. Without a key it is a plain Google Maps search link.
2. **Place IDs, for callers.** `npm run import:google-places` searches all 35
   cities for six kinds of place. It keeps only *leads* in
   `src/lib/data/google-places.ts`: place ID, our city, our kind, our matching
   record (matched in memory) and dates. Work the queue at
   `/admin/imports/google-places`: open the place in Google Maps, call it, and
   add to our data only what the place itself confirmed on the phone.

Nothing from Google is ever 24/7, "open now" or urgent intake. Those are facts
for the call sheet, under the charter's rules.

### Key, cost and safety

- `GOOGLE_PLACES_API_KEY` is server-side only (`.env.local`, Vercel env).
  **Never** use a `NEXT_PUBLIC_` prefix. Restrict the key to the Places API (New).
- The live block asks for id, name, short address, location, Google's link and
  business status. The phone is added only with `GOOGLE_PLACES_WITH_PHONE=1`,
  which is a costlier tier.
- An import run is capped by `--max-requests` (default 900).

```bash
npm run import:google-places -- --dry-run                        # search, match, write nothing
npm run import:google-places -- --cities=lviv,odesa --categories=veterinary_clinic,vet_pharmacy
npm run import:google-places -- --empty                          # reset the queue
```
