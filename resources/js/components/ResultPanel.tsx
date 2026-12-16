import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState, type Ref } from 'react';
import { Button } from 'react-aria-components';
import type { Result } from '../types/tools';
import styles from './ToolPanel.module.css';

interface Props {
    result: Result | null;
    isDate?: boolean;
    heading?: string;
    pending?: string;
    live?: boolean;
    ref?: Ref<HTMLElement>;
}

export default function ResultPanel({
    result,
    isDate,
    ref,
    heading = '계산 결과',
    pending = '입력한 내용을 확인하고 계산하기를 눌러 주세요.',
    live = true,
}: Props) {
    return (
        <section className={styles.result} aria-label={heading} ref={ref}>
            <div className={styles.resultHead}>
                <h2>{heading}</h2>
                {result && (
                    <CopyResult key={live ? result.label + result.value : heading} result={result} heading={heading} />
                )}
            </div>
            <div aria-live={live ? 'polite' : 'off'} aria-atomic="true" className={styles.live}>
                {result ? (
                    <div>
                        <div className={styles.num} data-clock={!live || undefined} data-date={isDate || undefined}>
                            {result.value}
                        </div>
                        <div className={styles.range}>
                            {isDate === undefined
                                ? result.label
                                : result.label.split(' ~ ').map((part, i) => (
                                      <span key={i}>
                                          {part}
                                          {i === 0 && result.note && ' ~'}
                                      </span>
                                  ))}
                        </div>
                        {result.note && <div className={styles.basis}>{result.note}</div>}
                        {result.rows.length > 0 && (
                            <dl>
                                {result.rows.map(([name, value], index) => (
                                    <div key={index}>
                                        <dt>{name}</dt>
                                        <dd>{value}</dd>
                                    </div>
                                ))}
                            </dl>
                        )}
                    </div>
                ) : (
                    <p className={styles.pending}>{pending}</p>
                )}
            </div>
        </section>
    );
}

function CopyResult({ result, heading }: { result: Result; heading: string }) {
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
        <Button className={styles.copy} onPress={copy} aria-label={heading + ' 복사'}>
            {status === '복사했어요' ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span aria-live="polite">{status || '복사'}</span>
        </Button>
    );
}
