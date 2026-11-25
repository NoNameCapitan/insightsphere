/** Compact Schedule orienter over the exact graph-resolved text. Never invents a clinical decision or time period. */
import { casePointLabel } from './vlk-case.ts';
import { classifyOutcome, type OutcomeKind } from './vlk-outcomes.ts';
import type { caseScheduleOutcomes } from './vlk-case-schedule.ts';

export type CaseOverallKind = 'empty' | 'invalid' | 'unfit' | 'unfit-review' | 'temporary' | 'treatment' | 'limited' | 'fit' | 'incomplete' | 'conflict';
export type CaseOverallStatus = {
  kind: CaseOverallKind;
  tone: 'critical' | 'warning' | 'positive' | 'neutral';
  label: string;
  scopeLabel: string;
  detail: string;
  canShowTdvGreen: boolean;
};
type Schedule = ReturnType<typeof caseScheduleOutcomes>;
type Validation = { inputInvalid?: boolean; inputError?: string; measurementsInvalid?: boolean; contextInvalid?: boolean };
const unique = (values: readonly string[]) => [...new Set(values)];
const byPoint = (a: Schedule[number], b: Schedule[number]) => Number(a.point.article) - Number(b.point.article) || a.point.point.localeCompare(b.point.point, 'uk');

export function caseOverallStatus(schedule: Schedule, validation: Validation = {}): CaseOverallStatus {
  // Причина лишається в тій самій одній примітці: лікар бачить, що саме виправити.
  if (validation.inputInvalid) return { kind: 'invalid', tone: 'neutral', label: 'Перевірте код статті / пункту',
    scopeLabel: validation.inputError ?? '', detail: `Перелік не застосовано: виправте помилковий код. ${validation.inputError ?? ''}`.trim(), canShowTdvGreen: false };
  if (!schedule.length) return { kind: 'empty', tone: 'neutral', label: '', scopeLabel: '', detail: 'Статті та пункти ще не введені.', canShowTdvGreen: false };
  const entries = [...schedule].sort(byPoint).map(item => ({ ...item,
    // A contract/admission result is narrower than the Schedule and cannot become a global ban.
    text: item.result?.scheduleText ?? '', classification: classifyOutcome(item.result?.scheduleText),
  }));
  const groups = new Map<string, Set<string>>();
  for (const item of entries) { const points = groups.get(item.point.article) ?? new Set<string>(); points.add(item.point.point); groups.set(item.point.article, points); }
  const conflicts = [...groups].filter(([, points]) => points.size > 1).map(([article]) => article);
  const detail = entries.map(item => `${casePointLabel(item.point)}: ${item.text || 'Результат цієї графи не наведено.'}` +
    (item.result && item.result.outcome !== item.text ? `\n${item.result.label ?? item.result.scope} (${item.result.basis}): ${item.result.outcome}` : '')).join('\n') +
    (conflicts.length ? `\nРізні пункти статті ${conflicts.join(', ')}: застосовність потребує звірки; пункти не об’єднуються в новий діагноз.` : '');
  const scopedLabels = unique(entries.flatMap(item => {
    if (!item.result || item.result.outcome === item.text) return [];
    const kind = classifyOutcome(item.result.outcome).kind;
    if (kind === 'fit' || kind === item.classification.kind) return [];
    return [(item.result.label ?? item.result.scope).replace(' · ', ': ')];
  }));
  const make = (kind: CaseOverallKind, tone: CaseOverallStatus['tone'], label: string): CaseOverallStatus => ({
    kind, tone: scopedLabels.length && tone === 'positive' ? 'warning' : tone, label,
    scopeLabel: scopedLabels.join(' · '), detail, canShowTdvGreen: kind === 'fit' && !scopedLabels.length,
  });
  const withKind = (kind: OutcomeKind) => entries.filter(item => item.classification.kind === kind);

  // A definite adverse norm remains visible even alongside an unresolved different point or bad measurement.
  const unfit = withKind('unfit');
  if (unfit.length) return make('unfit', 'critical', unique(unfit.map(item => item.text)).join(' · '));
  const review = withKind('unfit-review'), treatment = withKind('temporary');
  if (review.length || treatment.length) {
    // Exact review wording retains each distinct source duration. Never pick the longest or infer a treatment term.
    const labels = unique(review.map(item => item.text));
    if (treatment.length) {
      const temporary = treatment.some(item => /^тимчасово непридатн/iu.test(item.text));
      const needsTreatment = treatment.some(item => /потребують лікування/iu.test(item.text));
      labels.push([temporary ? 'Тимчасово непридатні' : '', needsTreatment ? 'Потребують лікування' : ''].filter(Boolean).join('. '));
    }
    return make(review.length ? 'unfit-review' : treatment.some(item => /^тимчасово непридатн/iu.test(item.text)) ? 'temporary' : 'treatment', 'warning', labels.join(' · '));
  }
  if (validation.contextInvalid) return make('incomplete', 'neutral', 'Параметри огляду потребують уточнення');
  if (entries.some(item => item.result?.scheduleNeedsGraph)) return make('incomplete', 'neutral', 'Результат залежить від графи I–III');
  if (entries.some(item => ['none', 'unknown'].includes(item.classification.kind))) return make('incomplete', 'neutral', 'Результат Розкладу потребує звірки');
  if (conflicts.length) return make('conflict', 'neutral', `Різні пункти статті ${conflicts.join(', ')}: потрібна звірка`);
  if (validation.measurementsInvalid) return make('invalid', 'neutral', 'Перевірте зріст / вагу');
  if (withKind('limited').length) return make('limited', 'warning', 'Придатні до служби у військових частинах забезпечення…');
  if (entries.every(item => item.classification.kind === 'fit')) return make('fit', 'positive', 'Придатні');
  return make('incomplete', 'neutral', 'Результат Розкладу потребує звірки');
}

