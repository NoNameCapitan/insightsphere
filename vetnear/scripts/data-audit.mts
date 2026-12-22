// npm run data:audit [-- --strict] [-- --write]
// Audits the public catalogue with the same rules the app uses
// (src/lib/data/quality.ts). Prints a summary; --write saves the full report to
// docs/DATA_AUDIT.md; --strict exits with 1 on any critical issue (release gate).
import { writeFileSync } from "node:fs";
import { PLACES } from "@/lib/data/places";
import { auditPlaces, ISSUE_META, OUTDATED_DAYS, REVERIFY_DAYS_STANDARD, REVERIFY_DAYS_URGENT, type IssueCode } from "@/lib/data/quality";
import { CATEGORY_LABELS, districtLabel } from "@/lib/labels";

const args = new Set(process.argv.slice(2));
const audit = auditPlaces(PLACES);
const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Kyiv", year:"numeric", month:"2-digit", day:"2-digit" }).format(new Date(audit.checkedAt));
const byId = new Map(PLACES.map(p => [p.id, p]));
const undatedClinics = PLACES.filter(p => audit.queue.some(q => q.placeId === p.id && q.freshness === "unknown") && ["emergency_vet","veterinary_clinic"].includes(p.category)).length;
const FRESH = { fresh: "свіжі", due: "час перевірити", outdated: "застарілі", unknown: "без дати" } as const;

const order: IssueCode[] = (Object.keys(ISSUE_META) as IssueCode[]).filter((code) => audit.byCode[code]);

console.log(`VetNear data audit · ${day}`);
console.log(`Записів: ${audit.total}, публічних: ${audit.publicCount}`);
console.log(`Критичні: ${audit.counts.critical} · Попередження: ${audit.counts.warning} · Нотатки: ${audit.counts.notice} · У черзі: ${audit.queue.length}`);
console.log(`Свіжість публічних: ${Object.entries(audit.freshness).map(([k, v]) => `${FRESH[k as keyof typeof FRESH]} ${v}`).join(" · ")}`);
console.log(`Без дати — усі категорії: ${audit.freshness.unknown}; із них клініки: ${undatedClinics}.`);
for (const code of order) console.log(`  [${ISSUE_META[code].severity}] ${ISSUE_META[code].label}: ${audit.byCode[code]}`);
for (const issue of audit.issues.filter((i) => i.severity === "critical")) {
  console.log(`  ✗ ${issue.placeName} (${issue.placeId}): ${ISSUE_META[issue.code].label}${issue.detail ? ` — ${issue.detail}` : ""}`);
}

if (args.has("--write")) {
  const rows = (severity: string) => audit.issues.filter((i) => i.severity === severity)
    .map((i) => `| ${i.placeName} | \`${i.placeId}\` | ${ISSUE_META[i.code].label} | ${i.detail ?? ""} |`);
  const table = (title: string, severity: string) => {
    const r = rows(severity);
    return [`## ${title} (${r.length})`, "", ...(r.length ? ["| Заклад | id | Проблема | Деталі |", "|---|---|---|---|", ...r] : ["Немає."]), ""];
  };
  const md = [
    `# Аудит даних «Ветнір» — ${day}`,
    "",
    "Згенеровано `npm run data:audit -- --write`. Правила — `src/lib/data/quality.ts`.",
    `Повторна перевірка: ветклініки й аптеки щонайменше кожні ${REVERIFY_DAYS_STANDARD} днів, записи з 24/7 чи невідкладною допомогою — кожні ${REVERIFY_DAYS_URGENT} днів. Після ${OUTDATED_DAYS} днів інтерфейс показує, що дані можуть бути застарілі.`,
    "",
    `- Записів: **${audit.total}**, публічних: **${audit.publicCount}**`,
    `- Критичні: **${audit.counts.critical}** · Попередження: **${audit.counts.warning}** · Нотатки: **${audit.counts.notice}** · У черзі: **${audit.queue.length}**`,
    `- Свіжість публічних записів: ${Object.entries(audit.freshness).map(([k, v]) => `${FRESH[k as keyof typeof FRESH]} — ${v}`).join("; ")}`,
    "",
    ...table("Критичні — блокують реліз", "critical"),
    ...table("Попередження", "warning"),
    `## Черга дзвінків для повторної перевірки (${audit.queue.length})`,
    "",
    "Спершу записи з 24/7 чи невідкладною допомогою, далі ветклініки, далі найдовше неперевірені.",
    "",
    `Без дати загальної перевірки: **${audit.freshness.unknown} записів усіх категорій**, із них **${undatedClinics} клінік**. Дата звірки лише адреси не підтверджує прийом.`,
    "",
    "### З чого почати сьогодні",
    "",
    "Не телефонуйте за номером з невідомого агрегатора, доки не звірите його з офіційним контактом філії. Після з'єднання: назвати адресу → окремо запитати про нічний графік, нічного лікаря та прийом нових пацієнтів → записати відповіді й дату. Не відповіли — статус не підвищувати.",
    "",
    "| Філія | Район і адреса | Номер у картці | Що перевірити в першу чергу |",
    "|---|---|---|---|",
    ...audit.queue.filter(q => q.category === "veterinary_clinic" || q.category === "emergency_vet").slice(0,5).map(q => {
      const p = byId.get(q.placeId)!;
      return `| ${q.placeName} | ${districtLabel(p.district)}, ${p.address} | ${p.phone || "Не опубліковано"} | ${q.urgentRelevant ? "Графік ≠ нічний прийом. Чи приймає лікар нових пацієнтів уночі?" : "Чи належать номер і адреса саме цій філії? Які фактичні години прийому?"} |`;
    }),
    "",
    "### Повна черга",
    "",
    "| # | Заклад | Категорія | Днів з перевірки | Стан | Перевірити нічні твердження |",
    "|---|---|---|---|---|---|",
    ...audit.queue.map((q, index) => `| ${index + 1} | ${q.placeName} | ${CATEGORY_LABELS[q.category]} | ${q.ageDays ?? "—"} | ${FRESH[q.freshness]} | ${q.urgentRelevant ? "так" : ""} |`),
    "",
    ...table("Інші нотатки", "notice"),
  ].join("\n");
  writeFileSync(new URL("../docs/DATA_AUDIT.md", import.meta.url), md);
  console.log("Звіт записано: docs/DATA_AUDIT.md");
}

if (args.has("--strict") && audit.counts.critical > 0) {
  console.error(`Аудит даних: ${audit.counts.critical} критичних проблем. Реліз заблоковано.`);
  process.exit(1);
}
