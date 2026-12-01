// Personal match between an owner's life and a species' needs. Transparent
// by design: every point added or taken away comes with a sentence the owner
// can read, so the result is advice, not a black box. Pure and tested.

import { SPECIES } from "./species";
import type { Level, Species } from "./types";

export interface OwnerProfile {
  /** small flat / bigger flat / house with a yard */
  home: "small" | "large" | "house";
  /** time away from home on a usual day */
  away: "short" | "workday" | "long";
  experience: "first" | "some";
  youngKids: boolean;
  allergy: boolean;
  quiet: boolean;
  /** how many years they are ready to commit */
  years: "short" | "medium" | "long";
  budget: Level;
  contact: "cuddly" | "companion" | "watch" | "any";
}

export const DEFAULT_PROFILE: OwnerProfile = {
  home: "large", away: "workday", experience: "first", youngKids: false, allergy: false,
  quiet: false, years: "medium", budget: 2, contact: "any",
};

export interface MatchResult {
  species: Species;
  score: number;
  /** Why it suits this person. */
  pros: string[];
  /** What to weigh honestly before choosing. */
  cautions: string[];
}

const SPACE: Record<OwnerProfile["home"], Level> = { small: 1, large: 2, house: 3 };
const AWAY_HOURS: Record<OwnerProfile["away"], number> = { short: 4, workday: 9, long: 11 };
const YEARS: Record<OwnerProfile["years"], number> = { short: 5, medium: 15, long: 40 };

export function matchSpecies(species: Species, p: OwnerProfile): MatchResult {
  const t = species.traits;
  let score = 100;
  const pros: string[] = [];
  const cautions: string[] = [];

  if (t.space > SPACE[p.home]) {
    score -= 25 * (t.space - SPACE[p.home]);
    cautions.push("Потребує більше простору, ніж є у вашому житлі.");
  } else pros.push("Вистачить простору, який у вас є.");

  const away = AWAY_HOURS[p.away];
  if (away > t.aloneHours) {
    score -= away - t.aloneHours >= 4 ? 35 : 20;
    cautions.push(`Погано переносить довгі години на самоті: орієнтир — не більше ${t.aloneHours} год.`);
  } else if (t.nocturnal && p.away !== "short") pros.push("Активний увечері й уночі — саме коли ви вдома.");
  else pros.push("Спокійно переносить ваш звичайний день.");

  if (p.experience === "first" && !t.beginner) {
    score -= 20;
    cautions.push("Для першої тварини складний: потрібні спеціальні знання й обладнання.");
  } else if (p.experience === "first") pros.push("Підходить для першого досвіду, якщо ви готові вчитися.");

  if (p.youngKids && !t.youngKids) {
    score -= 20;
    cautions.push("З малими дітьми ризиковано: тварина крихка або може вкусити від страху.");
  } else if (p.youngKids) pros.push("Може жити з малими дітьми під наглядом дорослого.");

  if (p.allergy && t.furAllergen) {
    score -= 40;
    cautions.push("Шерсть, лупа чи сіно можуть посилити алергію — перевірте реакцію заздалегідь.");
  } else if (p.allergy) pros.push("Без шерсті — менший ризик алергії (але перевірте реакцію на корм і підстилку).");

  if (p.quiet && t.noise === 3) {
    score -= 30;
    cautions.push("Голосний щодня — тиші не буде.");
  } else if (p.quiet && t.noise === 2) {
    score -= 8;
    cautions.push("Буває голосним, особливо в очікуванні їжі чи прогулянки.");
  } else if (p.quiet) pros.push("Тихий — сусіди не почують.");

  const ready = YEARS[p.years];
  if (t.lifespan[0] > ready) {
    score -= 40;
    cautions.push(`Живе ${t.lifespan[0]}–${t.lifespan[1]} років — набагато довше, ніж ви плануєте.`);
  } else if (t.lifespan[1] > ready) {
    score -= 15;
    cautions.push(`Може жити до ${t.lifespan[1]} років — подумайте, хто доглядатиме далі.`);
  }

  if (t.cost > p.budget) {
    score -= 15 * (t.cost - p.budget);
    cautions.push("Утримання й ветеринарія коштуватимуть більше, ніж ви плануєте.");
  }

  if (p.contact !== "any") {
    if (p.contact === t.contact) {
      score += 6;
      pros.push(p.contact === "cuddly" ? "Любить контакт і руки." : p.contact === "watch" ? "Цікаво спостерігати — без обовʼязкових обіймів." : "Охоче поруч із людиною.");
    } else if (p.contact === "cuddly" && t.contact === "watch") {
      score -= 18;
      cautions.push("Переважно для спостереження — на руки його беруть рідко.");
    } else if (p.contact === "watch" && t.contact === "cuddly") {
      score -= 6;
      cautions.push("Потребує щоденного контакту й уваги, а не лише спостереження.");
    }
  }

  if (t.needsCompany) cautions.push("Живе в парі чи групі свого виду — плануйте щонайменше двох.");
  if (t.exoticVet) cautions.push("Знадобиться ветеринар, що працює з такими тваринами: не кожна клініка їх приймає — уточнюйте телефоном.");

  return { species, score: Math.max(0, Math.min(100, score)), pros, cautions };
}

/** All species ranked for this person; ties keep the catalogue order. */
export function rankSpecies(profile: OwnerProfile, species: Species[] = SPECIES): MatchResult[] {
  return species.map((s, i) => ({ r: matchSpecies(s, profile), i }))
    .sort((a, b) => b.r.score - a.r.score || a.i - b.i)
    .map(({ r }) => r);
}

/** Plain-language fit label for a score. */
export function fitLabel(score: number): string {
  return score >= 85 ? "Добре підходить" : score >= 65 ? "Може підійти" : score >= 45 ? "Потребує зважити" : "Наразі не радимо";
}

// ── Profile in this browser ─────────────────────────────────────────────────
export const PROFILE_KEY = "vetnear:owner-profile";

export function parseProfile(raw: string | null): OwnerProfile | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<OwnerProfile>;
    const ok = ["small", "large", "house"].includes(v.home as string)
      && ["short", "workday", "long"].includes(v.away as string)
      && ["first", "some"].includes(v.experience as string)
      && typeof v.youngKids === "boolean" && typeof v.allergy === "boolean" && typeof v.quiet === "boolean"
      && ["short", "medium", "long"].includes(v.years as string)
      && [1, 2, 3].includes(v.budget as number)
      && ["cuddly", "companion", "watch", "any"].includes(v.contact as string);
    return ok ? (v as OwnerProfile) : null;
  } catch {
    return null;
  }
}

export function readProfile(): OwnerProfile | null {
  if (typeof window === "undefined") return null;
  try { return parseProfile(localStorage.getItem(PROFILE_KEY)); } catch { return null; }
}

export function saveProfile(profile: OwnerProfile): void {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch { /* the result still shows on this page */ }
}

export function clearProfile(): void {
  try { localStorage.removeItem(PROFILE_KEY); } catch { /* nothing stored */ }
}
