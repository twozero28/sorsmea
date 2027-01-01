import { useRegion } from '../regions/Region';
import { useLocale } from '../i18n/useLocale';
import type { CalendarDate } from '@internationalized/date';
import { Check, TriangleAlert } from 'lucide-react';
import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { Checkbox, Form, Radio, RadioGroup } from 'react-aria-components';
import { calculate, initialInputs, type InputError, type Inputs, type Mode } from './calculations';
import DateField from './DateField';
import ResultPanel from '../components/ResultPanel';
import { Actions, Guide, showResult } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';

interface Props {
    mode: Mode;
    startLabel: string;
    endLabel: string;
    today: CalendarDate;
    guide: string[];
    hint?: string;
}

export default function CalculatorPanel({ mode, today, startLabel, endLabel, guide, hint }: Props) {
    const { t } = useLocale();

    const { id: region } = useRegion();
    const [draft, setDraft] = useState(() => initialInputs(mode, today));
    const [submitted, setSubmitted] = useState<Inputs | null>(draft);
    const [fixedDate, setFixedDate] = useState(false);
    const [revision, setRevision] = useState(0);
    const countId = useId();
    const countErrorId = countId + '-error';
    const resultRef = useRef<HTMLElement>(null);
    // 자정이 지나도 직접 선택한 날짜와 디데이 목표일은 유지한다.
    const reference = mode === 'age' ? 'end' : 'start';
    const followToday = !fixedDate && mode !== 'anniversary';
    function resolveDates(values: Inputs) {
        return followToday && values[reference] ? { ...values, [reference]: today } : values;
    }

    const inputs = resolveDates(draft);
    const answer = submitted && calculate(mode, resolveDates(submitted), today, region);
    const error = answer && 'message' in answer ? answer : null;
    const result = answer && 'value' in answer ? answer : null;
    const needsNumber = mode === 'offset' || mode === 'anniversary';
    const invalidate = useCallback(() => setSubmitted(null), []);

    function change(patch: Partial<Inputs>) {
        if (reference in patch) setFixedDate(true);
        setDraft((current) => ({ ...current, ...patch }));
        invalidate();
    }

    function reset() {
        const defaults = initialInputs(mode, today);
        setFixedDate(false);
        setDraft(defaults);
        setSubmitted(defaults);
        setRevision((previous) => previous + 1);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = { ...inputs };
        for (const name of ['start', 'end'] as const) {
            if (form.querySelector(`[data-date-input="${name}"] [data-placeholder]`)) values[name] = null;
        }

        const response = calculate(mode, values, today, region);
        setSubmitted(values);

        if ('message' in response) {
            // 다음 프레임까지 미루면 입력을 재개한 뒤 비어 있던 날짜 칸이 바뀔 수 있다.
            focusError(form, response.field);
            return;
        }
        requestAnimationFrame(() => showResult(resultRef.current));
    }

    return (
        <>
            <div className={styles.split}>
                <Form validationBehavior="aria" onSubmit={submit}>
                    <DateField
                        key={'start' + revision}
                        name="start"
                        label={startLabel}
                        today={today}
                        value={inputs.start}
                        onChange={(start) => change({ start })}
                        onIncomplete={invalidate}
                        error={error?.field === 'start' ? error.message : undefined}
                    />
                    {needsNumber ? (
                        <div className={styles.field} data-invalid={error?.field === 'offset' || undefined}>
                            <div className={styles.caption}>
                                <label htmlFor={countId}>{endLabel}</label>
                            </div>
                            <div className={styles.picker}>
                                <input
                                    type="text"
                                    id={countId}
                                    inputMode="numeric"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && e.nativeEvent.isComposing) e.preventDefault();
                                    }}
                                    aria-invalid={error?.field === 'offset'}
                                    aria-describedby={error?.field === 'offset' ? countErrorId : undefined}
                                    value={inputs.offset}
                                    onChange={(e) => change({ offset: e.target.value })}
                                />
                                <span>{mode === 'anniversary' ? t('일째') : t('일')}</span>
                            </div>
                            {error?.field === 'offset' && (
                                <div id={countErrorId} className={styles.error} role="alert">
                                    <TriangleAlert aria-hidden />
                                    {t(error.message)}
                                </div>
                            )}
                        </div>
                    ) : (
                        <DateField
                            key={'end' + revision}
                            name="end"
                            label={endLabel}
                            today={today}
                            value={inputs.end}
                            onChange={(end) => change({ end })}
                            onIncomplete={invalidate}
                            error={error?.field === 'end' ? error.message : undefined}
                        />
                    )}
                    {mode === 'interval' || mode === 'business' ? (
                        <Checkbox
                            className={styles.include}
                            isSelected={inputs.include}
                            onChange={(include) => change({ include })}
                        >
                            <span>
                                <Check aria-hidden />
                            </span>
                            {t('시작일 포함')}
                        </Checkbox>
                    ) : mode === 'offset' ? (
                        <RadioGroup
                            className={styles.choices}
                            aria-label={t('계산 방향')}
                            orientation="horizontal"
                            value={inputs.direction}
                            onChange={(key) => change({ direction: key === 'add' ? 'add' : 'subtract' })}
                        >
                            <Radio value="add">{t('더하기')}</Radio>
                            <Radio value="subtract">{t('빼기')}</Radio>
                        </RadioGroup>
                    ) : (
                        <p className={styles.hint}>{hint}</p>
                    )}
                    <Actions action="계산하기" onReset={reset} />
                </Form>
                <ResultPanel ref={resultRef} result={result} isDate={needsNumber} />
            </div>
            <Guide title={t('계산 방법')} lines={guide} />
        </>
    );
}

function focusError(form: HTMLFormElement, field: InputError['field']) {
    const group = form.querySelector(`[data-date-input="${field}"]`);
    const target =
        field === 'offset'
            ? form.querySelector('input[inputmode="numeric"]')
            : (group?.querySelector('[role="spinbutton"][data-placeholder]') ??
              group?.querySelector('input[type="date"], [role="spinbutton"]'));
    if (!(target instanceof HTMLElement)) return;

    target.focus({ preventScroll: true });
    target.closest('.' + styles.field)?.scrollIntoView({ block: 'center' });
}
