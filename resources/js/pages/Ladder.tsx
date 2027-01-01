import { useLocale } from '../i18n/useLocale';
import { useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { Field, Guide, showResult } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { ladder, trace } from '../tools/ladder';
import type { ToolProps } from '../types/tools';

function entries(input: string) {
    return input
        .split(/[,\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
}
export default function Ladder({ tool }: ToolProps) {
    const { t } = useLocale();

    const [names, setNames] = useState('');
    const [prizes, setPrizes] = useState('');
    const [rungs, setRungs] = useState<number[]>([]);
    const [selected, setSelected] = useState(-1);
    const [error, setError] = useState('');
    const panel = useRef<HTMLElement>(null);
    const players = entries(names);
    const choices = entries(prizes);
    function clear() {
        setRungs([]);
        setSelected(-1);
        setError('');
    }
    function start() {
        clear();
        if (players.length < 2 || players.length > 12 || players.length !== choices.length)
            return setError('참가자와 결과를 같은 개수로 2개부터 12개까지 입력하세요.');
        setRungs(ladder(players.length));
        setSelected(0);
        requestAnimationFrame(() => showResult(panel.current));
    }
    const x = (i: number) => 20 + i * 48;
    const y = (i: number) => 32 + i * Math.min(20, 360 / rungs.length);
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div className={styles.stack}>
                        <Field
                            name="names"
                            label="참가자"
                            kind="textarea"
                            placeholder={t('민지, 준호, 수아')}
                            value={names}
                            onChange={(v) => {
                                clear();
                                setNames(v);
                            }}
                        />
                        <Field
                            name="prizes"
                            label="결과"
                            kind="textarea"
                            placeholder={t('당첨, 다음 기회에, 다음 기회에')}
                            value={prizes}
                            onChange={(v) => {
                                clear();
                                setPrizes(v);
                            }}
                        />
                        {error && <p role="alert">{error}</p>}
                        <div className={styles.actions}>
                            <Button className={styles.go} onPress={start}>
                                {rungs.length ? t('다시 섞기') : t('사다리 만들기')}
                            </Button>
                            <Button
                                className={styles.reset}
                                onPress={() => {
                                    clear();
                                    setNames('');
                                    setPrizes('');
                                }}
                            >
                                {t('초기화')}
                            </Button>
                        </div>
                    </div>
                    <section className={styles.result} ref={panel} aria-label={t('사다리 결과')}>
                        <h2>{t('사다리 결과')}</h2>
                        {!rungs.length ? (
                            <p className={styles.pending}>{t('참가자와 결과를 입력한 뒤 사다리를 만들어 보세요.')}</p>
                        ) : (
                            <>
                                <div className={styles.controls}>
                                    {players.map((name, i) => (
                                        <Button aria-pressed={selected === i} key={i} onPress={() => setSelected(i)}>
                                            {i + 1}. {name}
                                        </Button>
                                    ))}
                                </div>
                                <svg
                                    className={styles.ladder}
                                    aria-hidden
                                    viewBox={'0 0 ' + (x(players.length - 1) + 20) + ' ' + (y(rungs.length + 1) + 34)}
                                >
                                    <g fill="currentColor" fontSize="20" textAnchor="middle" fontWeight="700">
                                        {players.map((_, i) => (
                                            <text
                                                key={i}
                                                x={x(i)}
                                                y="22"
                                                fill={i === selected ? 'var(--accent)' : undefined}
                                            >
                                                {i + 1}
                                            </text>
                                        ))}
                                        {choices.map((_, i) => (
                                            <text
                                                key={i}
                                                x={x(i)}
                                                y={y(rungs.length + 1) + 24}
                                                fill={
                                                    selected >= 0 && trace(selected, rungs).index === i
                                                        ? 'var(--accent)'
                                                        : undefined
                                                }
                                            >
                                                {i + 1}
                                            </text>
                                        ))}
                                    </g>
                                    <g stroke="currentColor" strokeWidth="2">
                                        {players.map((_, i) => (
                                            <line key={i} x1={x(i)} x2={x(i)} y1={y(0)} y2={y(rungs.length + 1)} />
                                        ))}
                                        {rungs.map((left, i) => (
                                            <line key={i} x1={x(left)} x2={x(left + 1)} y1={y(i + 1)} y2={y(i + 1)} />
                                        ))}
                                    </g>
                                    {selected >= 0 && (
                                        <polyline
                                            key={selected + '-' + rungs.join(',')}
                                            pathLength="1"
                                            fill="none"
                                            stroke="var(--accent)"
                                            strokeWidth="5"
                                            points={trace(selected, rungs)
                                                .points.map(([a, b]) => x(a) + ',' + y(b))
                                                .join(' ')}
                                        />
                                    )}
                                </svg>
                                <div className={styles.controls}>
                                    <Button onPress={() => setSelected(-1)}>{t('전체 결과 보기')}</Button>
                                </div>
                                <dl aria-live="polite">
                                    {players.map(
                                        (name, i) =>
                                            (selected === -1 || selected === i) && (
                                                <div key={i}>
                                                    <dt>
                                                        {i + 1}. {name}
                                                    </dt>
                                                    <dd>{choices[trace(i, rungs).index]}</dd>
                                                </div>
                                            ),
                                    )}
                                </dl>
                            </>
                        )}
                    </section>
                </div>
                <Guide
                    lines={[
                        '쉼표나 줄바꿈으로 구분해 참가자와 결과를 같은 개수로 입력하세요.',
                        '위 번호는 참가자 순서, 아래 번호는 입력한 결과 순서예요. 참가자를 선택하면 경로가 표시돼요. 다시 섞으면 새 사다리가 만들어져요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
