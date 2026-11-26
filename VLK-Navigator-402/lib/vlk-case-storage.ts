/**
 * Збереження чернетки «Випадку» на цьому пристрої.
 *
 * Зберігаються лише ті самі поля, які лікар і так бачить у вікні: перелік
 * статей із пунктами, зріст, вага та два уточнення. Ключ входить до переліку
 * SESSION_DATA_KEYS, тож «Очистити локальні дані» стирає і його.
 *
 * Читання свідомо недовірливе: чужий, застарілий або пошкоджений запис не має
 * ані ламати вікно, ані підсовувати пункт, якого немає в корпусі. Усе, що не
 * проходить перевірку, мовчки відкидається — порожня чернетка безпечніша за
 * вигадану.
 */

import { emptyCaseDraft, validCasePoint, type CaseDraft, type CasePoint } from "./vlk-case.ts";

export const CASE_DRAFT_KEY = "vlk-402-case-v1";
/** Та сама межа, що й у полях вікна: довший рядок — не від цього інтерфейсу. */
const MEASURE_LIMIT = 16;
/** Стільки позицій вікно опрацьовує за один раз; решта — не чернетка, а сміття. */
const POINT_LIMIT = 60;
const VEHICLE_ROLES = ["unknown", "driver", "crew"] as const;
const HARMFUL_FACTORS = ["unknown", "krp", "other"] as const;

const measure = (value: unknown) =>
  typeof value === "string" && value.length <= MEASURE_LIMIT ? value : "";

function pickEnum<T extends string>(value: unknown, allowed: readonly T[]): T {
  return typeof value === "string" && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : allowed[0];
}

function readPoints(value: unknown): CasePoint[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const points: CasePoint[] = [];
  for (const entry of value) {
    if (points.length >= POINT_LIMIT) break;
    if (!entry || typeof entry !== "object") continue;
    const { article, point } = entry as Record<string, unknown>;
    if (typeof article !== "string" || typeof point !== "string") continue;
    const candidate: CasePoint = { article, point };
    // Пункт має існувати в корпусі цієї редакції, інакше його не відновлюємо.
    if (!validCasePoint(candidate)) continue;
    const key = `${article}-${point}`;
    if (seen.has(key)) continue;
    seen.add(key);
    points.push(candidate);
  }
  return points;
}

/** Відновлює чернетку з довільного збереженого значення. */
export function readCaseDraft(raw: string | null): CaseDraft {
  if (!raw) return emptyCaseDraft();
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return emptyCaseDraft(); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return emptyCaseDraft();
  const source = parsed as Record<string, unknown>;
  return {
    points: readPoints(source.points),
    height: measure(source.height),
    weight: measure(source.weight),
    vehicleRole: pickEnum(source.vehicleRole, VEHICLE_ROLES),
    harmfulFactor: pickEnum(source.harmfulFactor, HARMFUL_FACTORS),
  };
}

/** Чи є в чернетці бодай щось, що варто зберігати. */
export function caseDraftHasContent(draft: CaseDraft): boolean {
  return draft.points.length > 0
    || draft.height !== ""
    || draft.weight !== ""
    || draft.vehicleRole !== "unknown"
    || draft.harmfulFactor !== "unknown";
}

export function serializeCaseDraft(draft: CaseDraft): string {
  return JSON.stringify({
    points: draft.points.slice(0, POINT_LIMIT).map(({ article, point }) => ({ article, point })),
    height: measure(draft.height),
    weight: measure(draft.weight),
    vehicleRole: draft.vehicleRole,
    harmfulFactor: draft.harmfulFactor,
  });
}
