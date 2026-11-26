/**
 * Швидкі пресети параметрів огляду.
 *
 * Пресет — це лише скорочення до поєднання, яке застосунок уже стверджує сам:
 * для контракту це графи II/III за п. 18.5, для ВВНЗ — ТДВ 9 або 10. Жодного
 * нового зіставлення «призначення → графа» тут не заводиться: такі зіставлення
 * належать Наказу, а не інтерфейсу. Тому пресет для типового
 * військовозобов'язаного графи не нав'язує — її обирає лікар за направленням.
 */

import { CONTRACT, EDUCATION, contextProblem, type ReviewContext } from "./vlk-review-context.ts";
import { EXAMINEE_TYPES } from "./vlk-session.ts";

/**
 * Кожен пресет задає всі три поля параметрів, навіть коли значення — «не
 * уточнено». Інакше кнопка не збігалася б сама із собою: натиснута, але не
 * підсвічена, бо від попереднього стану лишилася чужа графа ТДВ.
 */
export type ReviewPreset = {
  id: string;
  label: string;
  /** Що саме виставляється — читається поруч із кнопкою. */
  summary: string;
  /** Звідки взято поєднання. Порожнє значення означає «це просто скидання». */
  source: string;
  context: ReviewContext;
};

export const REVIEW_PRESETS: readonly ReviewPreset[] = [
  {
    id: "contract-ii",
    label: "Контракт · графа II",
    summary: "Кандидат на контракт, графа II, ТДВ не уточнено",
    source: "Графи II/III для контракту — п. 18.5 Наказу №402",
    context: { examineeType: CONTRACT, scheduleGraph: "II", tdvColumn: undefined },
  },
  {
    id: "contract-iii",
    label: "Контракт · графа III",
    summary: "Кандидат на контракт, графа III, ТДВ не уточнено",
    source: "Графи II/III для контракту — п. 18.5 Наказу №402",
    context: { examineeType: CONTRACT, scheduleGraph: "III", tdvColumn: undefined },
  },
  {
    id: "education-9",
    label: "ВВНЗ · без звання",
    summary: "Кандидат до ВВНЗ, ТДВ 9",
    source: "Для вступу до ВВНЗ застосовні лише графи ТДВ 9 і 10",
    context: { examineeType: EDUCATION, scheduleGraph: "all", tdvColumn: 9 },
  },
  {
    id: "education-10",
    label: "ВВНЗ · офіцер",
    summary: "Кандидат до ВВНЗ, ТДВ 10",
    source: "Для вступу до ВВНЗ застосовні лише графи ТДВ 9 і 10",
    context: { examineeType: EDUCATION, scheduleGraph: "all", tdvColumn: 10 },
  },
  {
    id: "reset",
    label: "Скинути",
    summary: "Військовозобов’язаний, графу не обрано, ТДВ не уточнено",
    source: "",
    context: { examineeType: EXAMINEE_TYPES[0], scheduleGraph: "all", tdvColumn: undefined },
  },
] as const;

/** Чи стоять параметри рівно на цьому пресеті. */
export function presetMatches(preset: ReviewPreset, context: ReviewContext): boolean {
  return preset.context.examineeType === context.examineeType
    && preset.context.scheduleGraph === context.scheduleGraph
    && (preset.context.tdvColumn ?? null) === (context.tdvColumn ?? null);
}

/** Пресет, що відповідає поточним параметрам, якщо такий є. */
export function activePreset(context: ReviewContext): ReviewPreset | undefined {
  return REVIEW_PRESETS.find((preset) => presetMatches(preset, context));
}

/** Жоден пресет не має лишати параметри в суперечливому стані. */
export function presetIsConsistent(preset: ReviewPreset): boolean {
  return contextProblem(preset.context) === null;
}
