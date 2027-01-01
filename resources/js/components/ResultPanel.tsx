import { useLocale } from '../i18n/useLocale';
import { Check, Copy, Share2 } from 'lucide-react';
import { useEffect, useRef, useState, type Ref } from 'react';
import { Button } from 'react-aria-components';
import type { Result } from '../types/tools';
import { download, resultFiles } from '../tools/share';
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
    const { t, lang } = useLocale();

    heading = t(heading);
    pending = t(pending);
    const literal = result?.literal;
    if (result && lang !== 'ko')
        result = {
            ...result,
            label: t(result.label),
            value: literal?.value ? result.value : t(result.value),
            note: result.note && t(result.note),
            rows: result.rows.map(([a, b]) => [literal?.rowNames ? a : t(a), literal?.rowValues ? b : t(b)]),
        };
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
                        <div
                            className={styles.num}
                            data-clock={!live || undefined}
                            data-date={isDate || undefined}
                            data-short={result.value.length <= 6 || undefined}
                        >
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
                                    <div
                                        key={index}
                                        className={
                                            index > 0 && result.dividers?.includes(index) ? styles.divider : undefined
                                        }
                                    >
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
            {live && result && <ShareResult key={JSON.stringify(result)} result={result} heading={heading} />}
        </section>
    );
}

function CopyResult({ result, heading }: { result: Result; heading: string }) {
    const { t } = useLocale();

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
        <Button className={styles.copy} onPress={copy} aria-label={heading + ' ' + t('복사')}>
            {status === '복사했어요' ? <Check aria-hidden /> : <Copy aria-hidden />}
            <span>{t(status || '복사')}</span>
            <span className={styles.sr} role="status">
                {t(status)}
            </span>
        </Button>
    );
}

function ShareResult({ result, heading }: { result: Result; heading: string }) {
    const { t } = useLocale();

    const [files, setFiles] = useState<File[]>([]);
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);
    const mounted = useRef(false);
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);
    async function share() {
        setBusy(true);
        setStatus('');
        try {
            const images = files.length ? files : await resultFiles(result, heading);
            if (!mounted.current) return;
            if (navigator.canShare?.({ files: images })) {
                setFiles(images);
                try {
                    await navigator.share({ files: images });
                    return;
                } catch (error) {
                    if (error instanceof Error && error.name === 'AbortError') return;
                }
            }
            if (images.length === 1) download(images[0], images[0].name);
            else setFiles(images);
        } catch {
            setStatus('이미지를 만들 수 없어요. 복사를 이용해 주세요.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <div className={styles.controls}>
            {files.length ? (
                <>
                    {navigator.canShare?.({ files }) && (
                        <Button isDisabled={busy} onPress={() => void share()}>
                            {t('다시 공유')}
                        </Button>
                    )}
                    {files.map((file, i) => (
                        <Button key={file.name} onPress={() => download(file, file.name)}>
                            {i + 1}
                            {t('장 저장')}
                        </Button>
                    ))}
                </>
            ) : (
                <Button isDisabled={busy} onPress={() => void share()}>
                    <Share2 aria-hidden />
                    {t('이미지 공유·저장')}
                </Button>
            )}
            {status && <span role="alert">{t(status)}</span>}
        </div>
    );
}
