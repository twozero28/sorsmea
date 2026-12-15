import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type Ref } from 'react';
import { Button } from 'react-aria-components';
import type { Result } from './calculations';
import styles from './DateCalculator.module.css';

interface Props {
    result: Result | null;
    isDate: boolean;
    ref: Ref<HTMLElement>;
}

export default function ResultPanel({ result, isDate, ref }: Props) {
    return (
        <section className={styles.result} aria-label="계산 결과" ref={ref}>
            <div className={styles.resultHead}>
                <h2>계산 결과</h2>
                {result && <CopyResult key={result.label + result.value} result={result} />}
            </div>
            <div aria-live="polite" aria-atomic="true" className={styles.live}>
                {result ? (
                    <div>
                        <div className={styles.num} data-date={isDate || undefined}>
                            {result.value}
                        </div>
                        <div className={styles.range}>
                            {result.label.split(' ~ ').map((part, i) => (
                                <span key={i}>
                                    {part}
                                    {i === 0 && result.note && ' ~'}
                                </span>
                            ))}
                        </div>
                        {result.note && <div className={styles.basis}>{result.note}</div>}
                        <dl>
                            {result.rows.map(([name, value]) => (
                                <div key={name}>
                                    <dt>{name}</dt>
                                    <dd>{value}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                ) : (
                    <p className={styles.pending}>
                        입력한 내용을 확인하고
                        <br />
                        계산하기를 눌러 주세요.
                    </p>
                )}
            </div>
        </section>
    );
}

function CopyResult({ result }: { result: Result }) {
    const [status, setStatus] = useState('');
    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    async function copy() {
        const text = [result.label, result.value, ...result.rows.map((pair) => pair.join(' ')), result.note]
            .filter(Boolean)
            .join('\n');
        try {
            await navigator.clipboard.writeText(text);
            setStatus('복사했어요');
        } catch {
            setStatus('복사할 수 없어요');
        }
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setStatus(''), 2000);
    }

    return (
        <Button className={styles.copy} onPress={copy} aria-label="계산 결과 복사">
            {status === '복사했어요' ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{status || '복사'}</span>
        </Button>
    );
}
