import { useLocale } from '../i18n/useLocale';
import { Play } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { Button, Form } from 'react-aria-components';
import { showResult, ErrorContext, Field, Guide, Option } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { clock, duration } from '../tools/clock';
import { changeTimers, type TimerEntry } from '../tools/timerStore';
import { enableSound, timeLeft, useSoundReady, useTimers } from '../tools/timers';
import { InputError } from '../tools/input';
import type { ToolProps } from '../types/tools';

const presets = [
    ['라면', 3],
    ['계란', 10],
    ['뽀모도로', 25],
] as const;

export default function Timer({ tool }: ToolProps) {
    const { t } = useLocale();

    const panel = useRef<HTMLElement>(null);
    const { timers, now, temporary } = useTimers();
    const [title, setTitle] = useState('');
    const [inputs, setInputs] = useState(['0', '5', '0']);
    const [sound, setSound] = useState(false);
    const [error, setError] = useState<InputError | null>(null);
    const [silent, setSilent] = useState(false);
    const unlocked = useSoundReady();
    function edit(minutes: number, name = '') {
        setError(null);
        setInputs(['0', String(minutes), '0']);
        setTitle(name);
    }
    function unlock() {
        void enableSound()
            .then(() => {
                setSilent(false);
            })
            .catch(() => setSilent(true));
    }
    function update(fn: (items: TimerEntry[]) => TimerEntry[], reveal = false) {
        void changeTimers(fn).then(() => {
            if (reveal) requestAnimationFrame(() => showResult(panel.current));
        });
    }
    function start(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        try {
            const ms = duration(inputs);
            if (sound) unlock();
            const item = {
                id: crypto.randomUUID(),
                title: title.trim() || clock(ms),
                deadline: Date.now() + ms,
                left: ms,
                sound,
            };
            update((list) => [item, ...list], true);
            setError(null);
        } catch (reason) {
            if (!(reason instanceof InputError)) throw reason;
            setError(reason);
            const input = event.currentTarget.elements.namedItem(reason.field);
            if (input instanceof HTMLElement) input.focus();
        }
    }
    function toggle(timer: TimerEntry) {
        if (timer.sound && timer.deadline === null) unlock();
        const instant = Date.now();
        update((list) =>
            list.map((item) => {
                if (item.id !== timer.id || item.deadline !== timer.deadline || timeLeft(item, instant) === 0)
                    return item;
                if (item.deadline !== null) return { ...item, left: timeLeft(item, instant), deadline: null };
                return { ...item, deadline: instant + item.left };
            }),
        );
    }
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <Form method="dialog" onSubmit={start} validationBehavior="aria" autoComplete="off">
                        <div className={styles.controls + ' ' + styles.presets}>
                            {presets.map(([name, min]) => (
                                <Button key={name} onPress={() => edit(min, t(name))}>
                                    {t(name)} {min}
                                    {t('분')}
                                </Button>
                            ))}
                        </div>
                        <div className={styles.controls}>
                            {[1, 3, 5, 10, 25].map((n) => (
                                <Button key={n} onPress={() => edit(n)}>
                                    {n}
                                    {t('분')}
                                </Button>
                            ))}
                        </div>
                        <Field name="title" label="타이머 이름(선택)" kind="text" value={title} onChange={setTitle} />
                        <div className={styles.timeFields}>
                            <ErrorContext.Provider value={error}>
                                {['hours', 'minutes', 'seconds'].map((name, i) => (
                                    <Field
                                        key={name}
                                        name={name}
                                        label={['시간', '분', '초'][i]}
                                        kind="numeric"
                                        value={inputs[i]}
                                        onChange={(v) => {
                                            setInputs(inputs.with(i, v));
                                            setError(null);
                                        }}
                                    />
                                ))}
                            </ErrorContext.Provider>
                        </div>
                        <Option name="sound" selected={sound} onChange={setSound}>
                            {t('소리로도 알리기')}
                        </Option>
                        {silent && <p role="alert">{t('소리를 재생할 수 없어 화면으로만 알려 드려요.')}</p>}
                        {temporary && (
                            <p role="alert">{t('이 기기에 저장할 수 없어 앱을 닫으면 타이머가 사라져요.')}</p>
                        )}
                        <div className={styles.actions}>
                            <Button type="submit" className={styles.go}>
                                <Play aria-hidden />
                                {t('시작')}
                            </Button>
                            <Button
                                className={styles.reset}
                                onPress={() => {
                                    edit(5);
                                    setSound(false);
                                }}
                            >
                                {t('입력 초기화')}
                            </Button>
                        </div>
                    </Form>
                    <section ref={panel} className={styles.result} aria-label={t('남은 시간')}>
                        <h2>{t('남은 시간')}</h2>
                        {!timers.length && (
                            <p className={styles.pending}>
                                {t('시간을 정하고 시작하세요. 여러 개를 함께 쓸 수 있어요.')}
                            </p>
                        )}
                        {timers.map((item) => {
                            const left = timeLeft(item, now);
                            const running = item.deadline !== null;
                            return (
                                <article aria-label={item.title} key={item.id} className={styles.item}>
                                    <strong>{item.title}</strong>
                                    <div className={styles.num} data-clock="true">
                                        {clock(left)}
                                    </div>
                                    <p role="status">
                                        {!left ? t('시간이 다 됐어요!') : running ? t('작동 중') : t('일시정지')}
                                    </p>
                                    <div className={styles.controls}>
                                        {left > 0 && (
                                            <Button onPress={() => toggle(item)}>
                                                {running ? t('일시정지') : t('이어서 시작')}
                                            </Button>
                                        )}
                                        <Button
                                            onPress={() => update((list) => list.filter((row) => row.id !== item.id))}
                                        >
                                            {t('초기화')}
                                        </Button>
                                    </div>
                                </article>
                            );
                        })}
                        {!unlocked &&
                            timers.some((item) => item.sound && timeLeft(item, now) > 0 && item.deadline !== null) && (
                                <div className={styles.controls}>
                                    <Button onPress={unlock}>{t('이 탭에서 소리 켜기')}</Button>
                                </div>
                            )}
                    </section>
                </div>
                <Guide
                    lines={[
                        '시작할 때마다 새 타이머가 추가돼요. 다른 도구에서도 남은 시간과 완료 상태를 볼 수 있어요.',
                        '앱을 닫아도 종료 시각은 저장돼요. 앱을 닫거나 화면이 잠기면 알림이 늦거나 소리가 나지 않을 수 있어요. 다시 연 뒤에는 소리를 켜 주세요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
