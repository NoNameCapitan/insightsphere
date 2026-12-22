// Phone checks → data (1.52).
//
// Someone calls a branch and writes down what they heard, one row per call, in
// data/imports/phone-checks.csv (start from phone-checks.template.csv, made by
// `node scripts/phone-checks.mjs --sheet`). The dataset build applies the rows:
// each answer upgrades only the fact it is about, for that branch, dated and
// signed. The rules are the product charter's:
//   - no answer is not a refusal: an unanswered call changes nothing;
//   - address and phone confirmed → "verified, by phone" (not a promise of care);
//   - 24/7 hours and intake of an urgent patient tonight are separate facts;
//   - intake tonight is evidence for 30 days only (src/lib/data/phoneEvidence.ts).
//
// Usage:  node scripts/phone-checks.mjs --sheet   writes docs/CALL_SHEET_UK.md and the CSV template
import { existsSync, readFileSync, writeFileSync } from "node:fs";

export const PHONE_CHECKS_CSV = "data/imports/phone-checks.csv";
const COLUMNS = ["place_id", "called_at", "caller", "reached", "address_ok", "phone_ok", "hours_24_7", "night_intake_now", "animals", "notes"];
const ANSWERS = new Set(["yes", "no", "unknown", ""]);
const ANIMALS = new Set(["dog", "cat", "rodent", "bird", "reptile", "exotic"]);

/** Minimal RFC 4180 CSV: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((v) => v.trim() !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((v) => v.trim() !== "")) rows.push(row);
  return rows;
}

const dotted = (iso) => iso.split("-").reverse().join(".");

/** Read and validate the checks; throws with every problem listed, so a bad row never ships. */
export function readPhoneChecks(places, path = PHONE_CHECKS_CSV, today = new Date().toISOString().slice(0, 10)) {
  if (!existsSync(path)) return [];
  const [header, ...body] = parseCsv(readFileSync(path, "utf8"));
  const errors = [];
  if (!header || COLUMNS.some((c, i) => (header[i] ?? "").trim() !== c)) {
    throw new Error(`${path}: the header must be exactly: ${COLUMNS.join(",")}`);
  }
  const ids = new Set(places.map((p) => p.id));
  const checks = body.filter((r) => !r[0]?.trim().startsWith("#")).map((r, n) => {
    const row = Object.fromEntries(COLUMNS.map((c, i) => [c, (r[i] ?? "").trim()]));
    const line = n + 2;
    if (!ids.has(row.place_id)) errors.push(`line ${line}: unknown place_id "${row.place_id}"`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.called_at) || Number.isNaN(Date.parse(row.called_at))) errors.push(`line ${line}: called_at must be YYYY-MM-DD`);
    else if (row.called_at > today) errors.push(`line ${line}: called_at is in the future`);
    for (const c of ["reached", "address_ok", "phone_ok", "hours_24_7", "night_intake_now"]) {
      row[c] = row[c].toLowerCase();
      if (!ANSWERS.has(row[c])) errors.push(`line ${line}: ${c} must be yes, no or unknown`);
    }
    if (row.reached === "yes" && !row.caller) errors.push(`line ${line}: who called? (caller is required when reached=yes)`);
    if (row.reached !== "yes" && [row.address_ok, row.phone_ok, row.hours_24_7, row.night_intake_now].some((v) => v === "yes" || v === "no")) {
      errors.push(`line ${line}: answers are recorded only when someone answered (reached=yes)`);
    }
    const animals = row.animals ? row.animals.split(/[;\s]+/).filter(Boolean) : [];
    for (const a of animals) if (!ANIMALS.has(a)) errors.push(`line ${line}: unknown animal "${a}"`);
    return { ...row, animals, line };
  });
  if (errors.length) throw new Error(`${path}:\n  ${errors.join("\n  ")}`);
  return checks;
}

/** Apply the latest answered call per branch. Returns the places and a short log. */
export function applyPhoneChecks(places, checks) {
  const latest = new Map();
  for (const c of checks) {
    if (c.reached !== "yes") continue; // no answer is not a refusal: nothing changes
    const prev = latest.get(c.place_id);
    if (!prev || c.called_at >= prev.called_at) latest.set(c.place_id, c);
  }
  const log = [];
  const out = places.map((place) => {
    const c = latest.get(place.id);
    if (!c) return place;
    const by = `VetNear phone call (${c.caller})`;
    const when = dotted(c.called_at);
    const p = { ...place, updatedAt: `${c.called_at}T12:00:00.000Z` };
    const warnings = [];
    if (c.address_ok === "no" || c.phone_ok === "no") {
      Object.assign(p, { verified: false, verificationStatus: "needs_review" });
      warnings.push(`Під час дзвінка ${when} ${c.address_ok === "no" ? "адресу" : "телефон"} не підтвердили. Не їдьте без уточнення.`);
      log.push(`${place.id}: ${c.address_ok === "no" ? "address" : "phone"} NOT confirmed`);
    } else if (c.address_ok === "yes" && c.phone_ok === "yes") {
      Object.assign(p, {
        verified: true, dataSource: "manual_verified", verificationStatus: "verified",
        lastVerifiedAt: c.called_at, verifiedBy: by, sourceLabel: `Дзвінок у філію · ${when}`,
      });
      log.push(`${place.id}: address and phone confirmed by phone`);
    }
    if (c.hours_24_7 === "yes") {
      Object.assign(p, { isOpen24_7: true, hours24ConfirmedAt: c.called_at, hours24ConfirmedBy: by });
      log.push(`${place.id}: 24/7 confirmed`);
    } else if (c.hours_24_7 === "no") {
      Object.assign(p, { isOpen24_7: false, hours24ConfirmedAt: null, hours24ConfirmedBy: null });
      warnings.push(`За дзвінком ${when} філія не працює цілодобово.`);
      log.push(`${place.id}: not 24/7`);
    }
    if (c.night_intake_now === "yes" && (place.category === "veterinary_clinic" || place.category === "emergency_vet")) {
      Object.assign(p, {
        emergencyAvailable: true, phoneConfirmedAt: c.called_at, phoneConfirmedBy: by,
        ...(c.animals.length ? { supportedEmergencyAnimals: c.animals } : {}),
        emergencyNotes: `${when} у філії сказали, що можуть прийняти невідкладного пацієнта. Це дійсно 30 днів; перед виїздом однаково телефонуйте.${c.notes ? " " + c.notes : ""}`,
      });
      log.push(`${place.id}: urgent intake confirmed (valid 30 days)`);
    } else if (c.night_intake_now === "no") {
      Object.assign(p, { emergencyAvailable: false, phoneConfirmedAt: null, phoneConfirmedBy: null });
      warnings.push(`За дзвінком ${when} невідкладних пацієнтів уночі не приймають.`);
    }
    if (warnings.length) p.dataWarning = warnings.join(" ");
    else if (c.address_ok === "yes" && c.phone_ok === "yes") {
      p.dataWarning = c.hours_24_7 === "yes" || c.night_intake_now === "yes"
        ? `Підтверджено дзвінком ${when}. Перед виїздом однаково зателефонуйте: це не гарантія прийому саме зараз.`
        : `Адресу й телефон підтверджено дзвінком ${when}. Графік і прийом уточнюйте перед візитом.`;
    }
    return p;
  });
  return { places: out, log };
}

// ── The call sheet ──────────────────────────────────────────────────────────
const QUESTIONS = [
  "«Добрий день! Ви ветклініка [назва] за адресою [адреса]?» → address_ok",
  "«Це ваш номер для запису й термінових питань?» → phone_ok",
  "«Ви працюєте цілодобово, без перерви вночі?» → hours_24_7",
  "«Якщо вночі тварині стане погано, ви приймете нового пацієнта? Яких тварин?» → night_intake_now, animals",
];

export function writeCallSheet(places, { markdown = "docs/CALL_SHEET_UK.md", template = "data/imports/phone-checks.template.csv" } = {}) {
  const clinics = places.filter((p) => p.category === "veterinary_clinic" && p.phone && p.status === "approved");
  const rank = (p) => (p.isOpen24_7 ? 0 : p.verificationStatus === "needs_review" ? 1 : p.verificationStatus === "source_checked" ? 2 : 3);
  const queue = [...clinics].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "uk"));
  const why = (p) => (p.isOpen24_7 ? "24/7 лише за словами закладу" : p.verificationStatus === "needs_review" ? "на перевірці" : p.verificationStatus === "source_checked" ? "звірено лише з сайтом" : "перевірено за джерелами");
  const lines = [
    "# Аркуш дзвінків «Ветнір»",
    "",
    "Як працювати: дзвоніть у робочий час, записуйте відповідь у `data/imports/phone-checks.csv` (скопіюйте шаблон `phone-checks.template.csv`), один рядок на дзвінок. Потім `node scripts/build-verified-places.mjs` і `npm run verify`.",
    "",
    "Правила: не відповіли — `reached=no`, і більше нічого не заповнюйте (це не відмова). Записуйте лише те, що вам сказали про **цю** філію. `yes`, `no` або `unknown`, дата у форматі РРРР-ММ-ДД, у `caller` — хто дзвонив.",
    "",
    "## Що спитати",
    "",
    ...QUESTIONS.map((q, i) => `${i + 1}. ${q}`),
    "",
    `## Черга (${queue.length})`,
    "",
    "| # | Філія | Телефон | Адреса | Чому в черзі | place_id |",
    "|---|---|---|---|---|---|",
    ...queue.map((p, i) => `| ${i + 1} | ${p.name} | ${p.phone} | ${p.address} | ${why(p)} | \`${p.id}\` |`),
    "",
  ];
  writeFileSync(markdown, lines.join("\n"));
  const csv = [COLUMNS.join(","), "# example (delete this line): alden-vet-solomianka-c2,2026-12-03,Іван,yes,yes,yes,no,no,,", ...queue.map((p) => `${p.id},,,,,,,,,`)].join("\n") + "\n";
  writeFileSync(template, csv);
  return queue.length;
}

if (process.argv[1] && process.argv[1].endsWith("phone-checks.mjs") && process.argv.includes("--sheet")) {
  const src = readFileSync("src/lib/data/places.ts", "utf8");
  const places = JSON.parse(src.slice(src.indexOf("= [") + 2, src.lastIndexOf("];") + 1));
  console.log(`Call sheet: ${writeCallSheet(places)} clinics → docs/CALL_SHEET_UK.md, data/imports/phone-checks.template.csv`);
}
