import { useLocale } from '../i18n/useLocale';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { Guide, showResult } from '../components/ToolPanel';
import ResultPanel from '../components/ResultPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { clock } from '../tools/clock';
import type { ToolProps } from '../types/tools';

export default function Stopwatch({ tool }: ToolProps) {
    const { t } = useLocale();

    const [start, setStart] = useState<number | null>(null);
    const [elapsed, setElapsed] = useState(0);
    const [laps, setLaps] = useState<number[]>([]);
    const panel = useRef<HTMLElement>(null);
    const running = start !== null;
    const status = running ? '측정 중' : elapsed ? '일시정지' : '시작 대기';

    useEffect(() => {
        if (start === null) return;
        const interval = window.setInterval(() => setElapsed(performance.now() - start), 30);
        return () => window.clearInterval(interval);
    }, [start]);

    function toggle() {
        if (start === null) {
            setStart(performance.now() - elapsed);
            requestAnimationFrame(() => showResult(panel.current));
        } else {
            setElapsed(performance.now() - start);
            setStart(null);
        }
    }
    function reset() {
        setStart(null);
        setElapsed(0);
        setLaps([]);
    }

    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div>
                        <div className={styles.actions}>
                            <Button className={styles.go} onPress={toggle}>
                                {running ? <Pause aria-hidden /> : <Play aria-hidden />}
                                {running ? t('일시정지') : elapsed ? t('이어서 시작') : t('시작')}
                            </Button>
                            <Button className={styles.reset} onPress={reset}>
                                <RotateCcw aria-hidden />
                                {t('초기화')}
                            </Button>
                        </div>
                        <div className={styles.actions}>
                            <Button
                                className={styles.reset}
                                isDisabled={!running}
                                onPress={() => {
                                    if (start !== null) setLaps([...laps, performance.now() - start]);
                                }}
                            >
                                <Flag aria-hidden />
                                {t('구간 기록')}
                            </Button>
                        </div>
                        <p role="status">
                            {t(status)} {t('· 구간 기록')} {laps.length}
                            {t('개')}
                        </p>
                    </div>
                    <ResultPanel
                        live={false}
                        ref={panel}
                        heading="경과 시간"
                        result={{
                            label: status,
                            value: clock(elapsed, true),
                            rows: laps.map((lap, i) => [
                                i + 1 + '구간',
                                clock(lap - (laps[i - 1] ?? 0), true) + ' (누적 ' + clock(lap, true) + ')',
                            ]),
                        }}
                    />
                </div>
                <Guide
                    lines={[
                        '시작을 누른 뒤 한 바퀴를 돌 때마다 구간 기록을 누르세요. 구간별 소요 시간과 누적 시간을 100분의 1초까지 보여 드려요.',
                        '일시정지한 동안의 시간은 제외해요. 초기화하거나 화면을 나가면 기록이 사라져요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
