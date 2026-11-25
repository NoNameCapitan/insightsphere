import { CircleAlert, CircleCheck, CircleMinus, CircleX } from 'lucide-react';
import type { ContextResult } from '@/lib/vlk-review-context';
import { schedulePresentation, scopedContextLabel } from '@/lib/vlk-schedule-presentation';

/** Both scopes remain visible; a contextual restriction never replaces the Schedule. */
export function ScheduleOutcome({ result }: { result: ContextResult }) {
  const style = schedulePresentation(result);
  const scoped = scopedContextLabel(result);
  const Icon = { critical: CircleX, warning: CircleAlert, positive: CircleCheck, neutral: CircleMinus }[style.tone];
  return <span className="point-result-summary" data-schedule-summary>
    <span className={`outcome-badge ${style.badge}`} data-tone={style.tone} title={result.scheduleText || 'Клітинка цієї графи порожня'}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      <span>Розклад: {style.label}</span>
    </span>
    {scoped ? <span className="point-context-summary" title={result.outcome}>{scoped}</span> : null}
  </span>;
}
