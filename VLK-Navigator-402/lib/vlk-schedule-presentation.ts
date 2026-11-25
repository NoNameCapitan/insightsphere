/** Presentation only: never changes the literal Schedule or contextual rule. */
import { outcomeStyles } from './vlk-outcomes.ts';
import type { ContextResult } from './vlk-review-context.ts';

export function schedulePresentation(result: Pick<ContextResult, 'scheduleText' | 'scheduleNeedsGraph'>) {
  const style = outcomeStyles(result.scheduleText);
  // A scheduled review is an intermediate result, consistently yellow with Case.
  const warning = style.kind === 'unfit-review' ? outcomeStyles('Тимчасово непридатні') : style;
  return { ...style, tone: warning.tone, badge: warning.badge, dot: warning.dot,
    label: result.scheduleNeedsGraph ? 'Оберіть графу' : style.label };
}

export function scopedContextLabel(result: ContextResult) {
  return result.outcome !== result.scheduleText ? result.label ?? result.scope : '';
}
