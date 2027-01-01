import { useLocale } from '../i18n/useLocale';
import { parseDate } from '@internationalized/date';
import { useState, type FormEvent } from 'react';
import { Button, Form } from 'react-aria-components';
import CalendarInput from '../components/CalendarInput';
import { ErrorContext, Field, Guide } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import { readDate } from '../date-calculator/birthday';
import { calculate, initialInputs } from '../date-calculator/calculations';
import { useToday } from '../date-calculator/useToday';
import ToolLayout from '../layouts/ToolLayout';
import { InputError } from '../tools/input';
import { useLocalList } from '../tools/local';
import type { ToolProps } from '../types/tools';

interface Entry {
    id: string;
    name: string;
    date: string;
}
function isEntry(item: unknown): item is Entry {
    if (
        !item ||
        typeof item !== 'object' ||
        !('name' in item) ||
        typeof item.name !== 'string' ||
        !('id' in item) ||
        typeof item.id !== 'string' ||
        !('date' in item) ||
        typeof item.date !== 'string'
    )
        return false;
    try {
        return parseDate(item.date).toString() === item.date;
    } catch {
        return false;
    }
}
export default function Countdowns({ tool, today }: ToolProps & { today: string }) {
    const { t } = useLocale();

    const now = useToday(today);
    const { list, update, temporary } = useLocalList('sorsmea.countdowns', isEntry);
    const [name, setName] = useState('');
    const [date, setDate] = useState('');
    const [original, setOriginal] = useState<Entry>();
    const id = original?.id;
    const [conflict, setConflict] = useState(false);
    const [error, setError] = useState<InputError | null>(null);
    function edit(entry?: Entry) {
        setName(entry?.name ?? '');
        setDate(entry?.date ?? '');
        setOriginal(entry);
        setConflict(false);
        setError(null);
    }
    function matches(list: Entry[], expected: Entry) {
        return list.some(
            (item) => item.id === expected.id && item.name === expected.name && item.date === expected.date,
        );
    }
    function remove(item: Entry) {
        void update((latest) => (matches(latest, item) ? latest.filter((row) => row.id !== item.id) : null)).then(
            (saved) => {
                if (!saved) setConflict(true);
                else if (item.id === id) edit();
            },
        );
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!name.trim()) return setError(new InputError('name', '기념일 이름을 입력해 주세요.'));
        try {
            readDate(new FormData(event.currentTarget), 'date');
            const next = { id: id ?? crypto.randomUUID(), name: name.trim(), date };
            void update((latest) => {
                if (original && !matches(latest, original)) return null;
                return [...latest.filter((item) => item.id !== id), next];
            }).then((saved) => {
                if (saved) edit();
                else setConflict(true);
            });
        } catch (reason) {
            if (reason instanceof InputError) setError(reason);
            else throw reason;
        }
    }
    return (
        <ToolLayout tool={tool} dateLabel={t('오늘') + ' ' + now.toString()}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <Form method="dialog" onSubmit={submit} validationBehavior="aria" autoComplete="off">
                        <ErrorContext.Provider value={error}>
                            <Field
                                name="name"
                                label="기념일 이름"
                                kind="text"
                                value={name}
                                onChange={(v) => {
                                    setName(v);
                                    setError(null);
                                }}
                                placeholder={t('가족 여행')}
                            />
                            <CalendarInput
                                name="date"
                                label="목표일"
                                value={date}
                                onChange={(v) => {
                                    setDate(v);
                                    setError(null);
                                }}
                            />
                        </ErrorContext.Provider>
                        <div className={styles.actions}>
                            <Button type="submit" className={styles.go}>
                                {id ? t('수정 저장') : t('디데이 추가')}
                            </Button>
                            {id && (
                                <Button className={styles.reset} onPress={() => edit()}>
                                    {t('취소')}
                                </Button>
                            )}
                        </div>
                        {conflict && (
                            <p role="alert">
                                {t('다른 탭에서 변경하거나 삭제한 기념일이에요. 목록을 확인하고 다시 선택하세요.')}
                            </p>
                        )}
                        {temporary && <p role="alert">{t('저장할 수 없어 새로고침하면 기록이 사라져요.')}</p>}
                    </Form>
                    <section className={styles.result} aria-live="polite">
                        <h2>{t('내 디데이')}</h2>
                        {!list.length && <p className={styles.pending}>{t('첫 기념일을 추가해 보세요.')}</p>}
                        {list
                            .toSorted((a, b) => a.date.localeCompare(b.date))
                            .map((item) => {
                                const result = calculate(
                                    'countdown',
                                    { ...initialInputs('countdown', now), end: parseDate(item.date) },
                                    now,
                                );
                                return (
                                    <article className={styles.item} key={item.id}>
                                        <strong>
                                            {item.name} · {'value' in result && result.value}
                                        </strong>
                                        <p>{item.date}</p>
                                        <div className={styles.controls}>
                                            <Button
                                                aria-label={item.name + ' ' + t('수정')}
                                                onPress={() => {
                                                    edit(item);
                                                    document
                                                        .querySelector<HTMLInputElement>('input[name=name]')
                                                        ?.focus();
                                                }}
                                            >
                                                {t('수정')}
                                            </Button>
                                            <Button
                                                aria-label={item.name + ' ' + t('삭제')}
                                                onPress={() => remove(item)}
                                            >
                                                {t('삭제')}
                                            </Button>
                                        </div>
                                    </article>
                                );
                            })}
                    </section>
                </div>
                <Guide
                    lines={[
                        '선택한 시간대로 목표일까지 남은 날은 D−, 지난 날은 D+로 표시해요.',
                        '이 브라우저에만 저장돼요. 사이트 데이터를 지우면 기념일도 사라져요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
