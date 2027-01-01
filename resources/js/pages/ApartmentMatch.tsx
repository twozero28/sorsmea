import { useLocale } from '../i18n/useLocale';
import { ArrowLeft, ArrowRight, Compass, MapPinned, RotateCcw } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import ToolLayout from '../layouts/ToolLayout';
import type { ToolProps } from '../types/tools';
import { limit, nextStep, type Answer } from '../apartments/adaptive';
import { chapters } from '../apartments/questions';
import Print from '../apartments/Print';
import Results from '../apartments/Results';
import s from '../apartments/Match.module.css';

export default function ApartmentMatch({ tool }: ToolProps) {
    const { t } = useLocale();

    const [seed, setSeed] = useState<number>();
    const [answers, setAnswers] = useState<Answer[]>([]);
    const panel = useRef<HTMLDivElement>(null);
    const step = seed === undefined ? null : nextStep(answers, seed);

    const moved = useRef(false);
    useLayoutEffect(() => {
        if (!moved.current) return;
        const el = panel.current;
        el?.focus({ preventScroll: true });
        if (el && (answers.length > 0 || el.getBoundingClientRect().top < 0)) el.scrollIntoView({ block: 'start' });
    }, [answers]);

    function move(next: Answer[]) {
        moved.current = true;
        setAnswers(next);
    }
    const back = () => move(answers.slice(0, -1));
    function restart() {
        setSeed(undefined);
        move([]);
    }
    function screen() {
        if (seed === undefined)
            return (
                <section className={s.welcome}>
                    <div>
                        <div className={s.kicker}>
                            <Compass aria-hidden /> {t('마음 여행 안내소')}
                        </div>
                        <h2>
                            {t('당신의 마음에는')}
                            <br />
                            {t('어떤 동네가 살고 있나요?')}
                        </h2>
                        <p>
                            {t(
                                '목적지가 비어 있는 여행권이 도착했어요. 마음이 가는 장면을 고르면 나와 어울리는 아파트를 찾을 수 있어요.',
                            )}
                        </p>
                    </div>
                    <div className={s.ticket}>
                        <div className={s.row}>
                            <strong>
                                <MapPinned aria-hidden /> {t('편도 여행권')}
                            </strong>
                            <span>{t('12~20문항')}</span>
                        </div>
                        <h3>{t('나의 취향 → 전국 아파트')}</h3>
                        <p>{t('답에 따라 여정의 길이가 달라져요.')}</p>
                        <Button
                            className={s.primary}
                            onPress={() => {
                                setSeed(Math.floor(Math.random() * 1e9));
                                move([]);
                            }}
                        >
                            {t('여행 시작하기')} <ArrowRight aria-hidden />
                        </Button>
                    </div>
                </section>
            );
        if (!step)
            return (
                <Results answers={answers}>
                    <div className={s.replay}>
                        <Button onPress={back}>
                            <ArrowLeft aria-hidden />
                            {t('마지막 답 바꾸기')}
                        </Button>
                        <Button onPress={restart}>
                            <RotateCcw aria-hidden />
                            {t('처음으로')}
                        </Button>
                    </div>
                </Results>
            );
        const { question: q, reverse } = step;
        const choices = reverse ? ([1, -1] as const) : ([-1, 1] as const);
        return (
            <section className={s.scene} key={answers.length}>
                <div className={s.row}>
                    <strong className={s.kicker}>
                        <Compass aria-hidden />
                        {t(chapters[q.axis])}
                    </strong>
                    <small>
                        {answers.length + 1}
                        {t('번째 장면 · 최대')} {limit}
                        {t('개')}
                    </small>
                </div>
                <div className={s.stamps} aria-hidden>
                    {Array.from({ length: limit }, (_, i) => (
                        <i key={i} data-visited={i <= answers.length} />
                    ))}
                </div>
                <h2 aria-live="polite">{t(q.title)}</h2>
                <div className={s.choices}>
                    {choices.map((value) => (
                        <Button key={value} onPress={() => move([...answers, { id: q.id, value }])}>
                            {q.illustrated && <Print axis={q.axis} high={value === 1} />}
                            <span>{t(value === 1 ? q.high : q.low)}</span>
                        </Button>
                    ))}
                </div>
                <div className={s.sceneFooter}>
                    <Button onPress={answers.length ? back : restart}>
                        <ArrowLeft aria-hidden />
                        {t('이전으로')}
                    </Button>
                    <small>{answers.length >= 12 ? t('조금만 더 알아볼게요.') : t('12~20번째 장면에서 끝나요.')}</small>
                </div>
            </section>
        );
    }
    return (
        <ToolLayout tool={tool}>
            <div ref={panel} className={s.panel} tabIndex={-1}>
                {screen()}
            </div>
        </ToolLayout>
    );
}
