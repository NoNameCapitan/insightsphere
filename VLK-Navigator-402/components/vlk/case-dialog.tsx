"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogClose, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { VlkDialogContent } from '@/components/vlk/dialog-content';
import { contextProblem, type ReviewContext } from '@/lib/vlk-review-context';
import { caseOverallStatus } from '@/lib/vlk-case-overall';
import { caseScheduleOutcomes, scopeCaseDestination } from '@/lib/vlk-case-schedule';
import { casePointKey, emptyCaseDraft, evaluateCase, parseCaseMeasurement, parseCasePoints, type CaseDraft } from '@/lib/vlk-case';
import { ARTICLES } from '@/lib/vlk-sample-data';
import { ARTICLE_RULES } from '@/lib/vlk-rules';
import { buildCaseReferenceText } from '@/lib/vlk-report';
import { CopyForProtocol } from '@/components/vlk/copy-for-protocol';
import { CASE_DESTINATIONS, caseCardView, caseRowReason } from '@/lib/vlk-case-presentation';

const inputText = (points: CaseDraft['points']) => points.map(point => `${point.article}${point.point === '—' ? '' : point.point}`).join(', ');
const pointKeys = (points: CaseDraft['points']) => points.map(casePointKey).join(',');
const STATUS_LABELS = { restriction: 'Не проходить введені вимоги ТДВ', checked: 'Введені критерії ТДВ виконано', neutral: 'Недостатньо даних для допуску' };

export function CaseDialog({ open, onOpenChange, draft, onChange, returnFocusRef, reviewContext = { examineeType: 'Військовозобов’язаний', scheduleGraph: 'all' } }: {
  open: boolean; onOpenChange: (open: boolean) => void; draft: CaseDraft;
  onChange: Dispatch<SetStateAction<CaseDraft>>; returnFocusRef: RefObject<HTMLElement | null>;
  reviewContext?: ReviewContext; onReviewContextChange?: (context: ReviewContext) => void;
}) {
  const [entry, setEntry] = useState(() => inputText(draft.points));
  const [hint, setHint] = useState<number | null>(null);
  // Reset transient UI even when the parent closes the dialog (for example, session cleanup).
  const [previousOpen, setPreviousOpen] = useState(open);
  if (previousOpen !== open) {
    setPreviousOpen(open);
    setHint(null);
  }
  const entryRef = useRef<HTMLInputElement>(null);
  const stripRef = useRef<HTMLOListElement>(null);
  const syncedPoints = useRef(pointKeys(draft.points));
  const incomingPoints = pointKeys(draft.points);
  // Keep points added from the article view, without rewriting the clinician's raw input on each keystroke.
  useEffect(() => {
    if (incomingPoints !== syncedPoints.current) {
      syncedPoints.current = incomingPoints;
      setEntry(inputText(draft.points));
    }
  }, [incomingPoints, draft.points]);
  const parsed = useMemo(() => entry.trim() ? parseCasePoints(entry) : { points: [], errors: [] }, [entry]);
  // Текст протоколу складається з тих самих блоків, що й для окремого пункту:
  // власного формулювання для випадку не існує.
  const protocolText = useMemo(() => buildCaseReferenceText(draft.points.flatMap(point => {
    const article = ARTICLES.find(item => item.article === point.article);
    const rule = ARTICLE_RULES[point.article]?.find(item => item.point === point.point);
    return article && rule ? [{ article, rule }] : [];
  }), reviewContext.scheduleGraph), [draft.points, reviewContext.scheduleGraph]);
  const height = parseCaseMeasurement(draft.height), weight = parseCaseMeasurement(draft.weight);
  const inputInvalid = parsed.errors.length > 0;
  const measurementsInvalid = height.kind === 'invalid' || weight.kind === 'invalid';
  // No invisible role/factor defaults. A conditional finding remains indeterminate in this minimal view.
  const evaluatedDraft = useMemo<CaseDraft>(() => ({ ...draft, points: parsed.points, vehicleRole: 'unknown', harmfulFactor: 'unknown' }), [draft, parsed.points]);
  const columns = useMemo(() => evaluateCase(evaluatedDraft), [evaluatedDraft]);
  const schedule = useMemo(() => caseScheduleOutcomes(parsed.points, reviewContext), [parsed.points, reviewContext]);
  const overall = caseOverallStatus(schedule, { inputInvalid, inputError: parsed.errors[0], measurementsInvalid, contextInvalid: !!contextProblem(reviewContext) });
  const contextNotes = [...new Set(schedule.flatMap(item => item.result && item.result.outcome !== item.result.scheduleText
    ? [`${item.result.label ?? item.result.scope} (${item.result.basis}): ${item.result.outcome}`] : []))].join('; ');
  const results = columns.map((column, index) => {
    const view = scopeCaseDestination(caseCardView(column, evaluatedDraft), schedule);
    const tone: keyof typeof STATUS_LABELS = inputInvalid ? 'neutral' : view.tone === 'restriction' ? 'restriction'
      : measurementsInvalid || view.tone === 'attention' || !overall.canShowTdvGreen ? 'neutral' : view.tone;
    const reason = inputInvalid ? 'Виправте код статті / пункту' : caseRowReason(column, view) + (measurementsInvalid ? '. Некоректний зріст / вага: ці показники не підтверджено' : '');
    const detail = `${STATUS_LABELS[tone]}. ${reason}${column.column === 6 ? '. Додаткові умови водолазних посад не перевірено' : ''}${contextNotes ? `. ${contextNotes}` : ''}`;
    const description = `${overall.label ? `Розклад: ${overall.label}. ` : ''}ТДВ ${column.column}. ${CASE_DESTINATIONS[index].title}. ${detail}`;
    return { column, tone, description, title: CASE_DESTINATIONS[index].title, detail };
  });

  // Підказка до номера ТДВ: відкривається натисканням, дотиком і клавіатурою,
  // закривається Escape і не перекриває поля введення — вона стоїть під рядом.
  function toggleHint(column: number) { setHint(current => (current === column ? null : column)); }
  function closeHint(focusColumn?: number) {
    setHint(null);
    if (focusColumn) requestAnimationFrame(() => stripRef.current?.querySelector<HTMLButtonElement>(`[data-case-column="${focusColumn}"]`)?.focus());
  }
  const openHint = hint === null ? undefined : results.find(item => item.column.column === hint);

  function updateEntry(value: string) {
    const next = value.trim() ? parseCasePoints(value) : { points: [], errors: [] };
    setEntry(value);
    syncedPoints.current = pointKeys(next.points);
    onChange(current => ({ ...current, points: next.points, vehicleRole: 'unknown', harmfulFactor: 'unknown' }));
  }

  function pasteEntry(event: ClipboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const text = event.clipboardData.getData('text/plain');
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    const breaks = /[\r\n\t\u2028\u2029]/u.test(text);
    // Браузер мовчки обрізав би задовге вставлення по maxLength і міг прибрати
    // останній пункт разом із його нормою — перелік виглядав би повним.
    const overLimit = input.maxLength > 0 && input.value.length - (end - start) + text.length > input.maxLength;
    if (!breaks && !overLimit) return;
    // A text input removes line breaks before onChange. Replace them first,
    // using the native selection API so a paste cannot turn articles 3 + 2 into 32.
    event.preventDefault();
    input.setRangeText(text.replace(/(?:\r\n|[\r\n\t\u2028\u2029])+/gu, ' '), start, end, 'end');
    // Do not truncate a long paste into a different, apparently valid article.
    // The whole-input parser reports its existing length limit instead.
    updateEntry(input.value);
  }

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <VlkDialogContent showCloseButton={false} returnFocusRef={returnFocusRef} className="case-dialog case-minimal"
      onOpenAutoFocus={event => { event.preventDefault(); entryRef.current?.focus(); }}
      onEscapeKeyDown={event => {
        // Перший Escape закриває лише відкриту підказку, вікно лишається.
        if (hint === null) return;
        event.preventDefault();
        closeHint(hint);
      }}>
      <DialogHeader className="case-heading">
        <div><DialogTitle>Випадок — ТДВ</DialogTitle>
          <DialogDescription className="sr-only">Сукупна перевірка введених статей та показників за 12 графами ТДВ. Не постанова ВЛК. Невідомі умови залишаються нейтральними. Чернетка зберігається лише на цьому пристрої; прибрати її — кнопкою «Очистити випадок».</DialogDescription>
        </div>
        <DialogClose asChild><Button variant="ghost" size="icon" className="min-h-11 min-w-11 shrink-0" aria-label="Закрити випадок"><X /></Button></DialogClose>
      </DialogHeader>
      <div className="case-minimal-body">
        <div className="case-minimal-inputs">
          <label htmlFor="case-points" className="case-minimal-points">Статті та пункти
            <input id="case-points" ref={entryRef} value={entry} maxLength={600} autoComplete="off" spellCheck={false}
              placeholder="39б, 40в, 13в, 28б" aria-invalid={parsed.errors.length > 0} aria-describedby="case-entry-errors"
              title={parsed.errors.join(' ')} onPaste={pasteEntry} onChange={event => updateEntry(event.target.value)} />
          </label>
          <label htmlFor="case-height">Зріст, см
            <input id="case-height" inputMode="decimal" autoComplete="off" maxLength={16} value={draft.height} placeholder="—"
              aria-invalid={height.kind === 'invalid'} aria-describedby="case-height-error"
              title={height.kind === 'invalid' ? height.message : undefined}
              onChange={event => onChange(current => ({ ...current, height: event.target.value }))} />
          </label>
          <label htmlFor="case-weight">Вага, кг
            <input id="case-weight" inputMode="decimal" autoComplete="off" maxLength={16} value={draft.weight} placeholder="—"
              aria-invalid={weight.kind === 'invalid'} aria-describedby="case-weight-error"
              title={weight.kind === 'invalid' ? weight.message : undefined}
              onChange={event => onChange(current => ({ ...current, weight: event.target.value }))} />
          </label>
        </div>
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          <span id="case-entry-errors">{parsed.errors.join(' ')}</span>
          <span id="case-height-error">{height.kind === 'invalid' ? `Зріст: ${height.message}` : ''}</span>
          <span id="case-weight-error">{weight.kind === 'invalid' ? `Вага: ${weight.message}` : ''}</span>
        </div>
        <ol ref={stripRef} className="case-tdv-strip" aria-label="ТДВ · усі 12 граф">
          {results.map(({ column, tone, description }) => <li key={column.column}>
            <button type="button" className="case-tdv-number" data-case-column={column.column} data-case-tone={tone} data-case-status={column.status}
              aria-label={description} aria-expanded={hint === column.column} aria-controls="case-tdv-hint"
              onClick={() => toggleHint(column.column)}>{column.column}</button>
          </li>)}
        </ol>
        {openHint ? <p className="case-tdv-hint" id="case-tdv-hint" role="status" data-case-tone={openHint.tone}>
          <strong>ТДВ {openHint.column.column} · {openHint.title}</strong>
          <span>{openHint.detail}</span>
          <button type="button" aria-label="Закрити підказку" onClick={() => closeHint(openHint.column.column)}><X /></button>
        </p> : null}
        {overall.label ? <p className="case-overall-status" data-overall-kind={overall.kind} data-overall-tone={overall.tone} title={overall.detail} aria-label={overall.detail} tabIndex={0} role="status" aria-live="polite"><span>Розклад: </span>{overall.label}{overall.scopeLabel ? <span className="case-overall-scope"> · {overall.scopeLabel}</span> : null}</p> : null}
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">{results.map(result => `ТДВ ${result.column.column}: ${STATUS_LABELS[result.tone]}`).join('; ')}</p>
        {/* Чернетка переживає перезавантаження вкладки, тому прибрати її має
            бути так само просто, як і наповнити. */}
        <div className="case-actions">
          <CopyForProtocol text={protocolText} label="Скопіювати для протоколу" success="Текст випадку для протоколу скопійовано" />
          {draft.points.length || draft.height || draft.weight ? <Button type="button" variant="ghost" className="min-h-11" data-case-clear
            onClick={() => onChange(emptyCaseDraft())}>Очистити випадок</Button> : null}
        </div>
      </div>
    </VlkDialogContent>
  </Dialog>;
}
