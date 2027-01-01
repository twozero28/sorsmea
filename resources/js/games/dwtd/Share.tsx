import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, Checkbox } from 'react-aria-components';
import { localized, type Language } from '../../i18n/languages';
import { download, encode } from '../../tools/share';
import type { Texts } from './story';
import type { Game } from './core/game';
import LazyStage from './LazyStage';
import styles from './royal.module.css';

interface Props {
    game: Game;
    t: Texts;
    lang: Language;
    count: number;
}

export default function Share(props: Props) {
    const [open, setOpen] = useState(false);
    return (
        <details onToggle={(e) => setOpen(e.currentTarget.open)}>
            <summary>{props.t.share}</summary>
            {open && <Card {...props} key={props.lang} />}
        </details>
    );
}

function Card({ game, t, lang, count }: Props) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const container = useRef<HTMLDivElement>(null);
    const [reveal, setReveal] = useState(false);
    const [waiting, setWaiting] = useState(false);
    const [status, setStatus] = useState('');
    const link = location.origin + localized('/tools/dont-write-that-down', lang);
    const title = reveal ? t[game.k + '.title'] : t.intro;
    const progress = t.year.replace('{0}', String(game.age - 21)) + '   ·   ' + t.discover + ' ' + count + '/200';
    const frame = useCallback(() => {
        const source = container.current?.querySelector('canvas');
        if (!source || !canvas.current) return;
        canvas.current.getContext('2d')!.drawImage(source, 650, 156, 480, 300);
        setWaiting(false);
    }, []);
    useEffect(() => {
        if (!waiting) return;
        // 3D 장면을 불러올 수 없어도 글로 된 카드는 저장할 수 있다.
        const timer = window.setTimeout(() => setWaiting(false), 4000);
        return () => window.clearTimeout(timer);
    }, [waiting]);
    useLayoutEffect(() => {
        const ctx = canvas.current!.getContext('2d', { willReadFrequently: true })!;
        ctx.fillStyle = '#113d33';
        ctx.fillRect(0, 0, 1200, 630);
        ctx.strokeStyle = '#d1b377';
        ctx.lineWidth = 3;
        ctx.strokeRect(30, 30, 1140, 570);
        ctx.fillStyle = '#f1d69a';
        ctx.textAlign = 'center';
        ctx.font = 'bold 42px serif';
        ctx.fillText('♛  ' + t.title + '  ♛', 600, 111, 1020);
        ctx.fillStyle = '#fff9e8';
        ctx.font = 'bold 62px serif';
        ctx.fillText(title, reveal ? 350 : 600, reveal ? 220 : 290, reveal ? 540 : 1030);
        if (reveal) {
            ctx.font = '28px sans-serif';
            const rows: string[] = [];
            let line = '';
            for (const segment of new Intl.Segmenter(lang, { granularity: 'word' }).segment(t[game.k + '.margin'])) {
                if (ctx.measureText(line + segment.segment).width > 530) {
                    rows.push(line);
                    line = '';
                }
                line += segment.segment;
            }
            rows.push(line);
            rows.forEach((row, i) => ctx.fillText(row, 350, 277 + i * Math.min(38, 128 / rows.length), 530));
        }
        ctx.font = '32px sans-serif';
        ctx.fillText(progress, reveal ? 350 : 600, reveal ? 452 : 406, reveal ? 550 : 1020);
        ctx.font = '30px sans-serif';
        ctx.fillText(link, 600, 549, 1040);
    }, [title, progress, t, link, reveal, game.k, lang]);
    async function send(native: boolean) {
        setStatus('');
        try {
            const file = new File([await encode(canvas.current!)], 'sorsmea.png', { type: 'image/png' });
            if (native) {
                const payload = { files: [file], title: t.title, url: link };
                try {
                    if (navigator.canShare?.(payload)) {
                        await navigator.share(payload);
                        return;
                    }
                } catch (e) {
                    // 사용자가 취소했을 때만 이미지 다운로드도 생략한다.
                    if (e instanceof Error && e.name === 'AbortError') return;
                }
            }
            download(file, file.name);
        } catch {
            setStatus(t.fail);
        }
    }
    return (
        <>
            <Checkbox
                isSelected={reveal}
                onChange={(selected) => {
                    setWaiting(selected);
                    setReveal(selected);
                }}
            >
                {reveal ? '☑' : '☐'} {t.reveal}
            </Checkbox>
            <canvas
                key={reveal ? 'ending' : 'neutral'}
                ref={canvas}
                width="1200"
                height="630"
                aria-label={title + ' · ' + progress}
            />
            {reveal && (
                <div ref={container} className={styles.capture} aria-hidden>
                    <LazyStage game={game} message={t.no3d} motion={false} reaction={false} line={0} capture={frame} />
                </div>
            )}
            <div>
                <Button isDisabled={waiting} onPress={() => void send(false)}>
                    {t.save}
                </Button>
                <Button isDisabled={waiting} onPress={() => void send(true)}>
                    {t.share}
                </Button>
                <Button
                    onPress={() =>
                        navigator.clipboard
                            ? navigator.clipboard.writeText(link).then(
                                  () => setStatus(t.copied),
                                  () => setStatus(link),
                              )
                            : setStatus(link)
                    }
                >
                    {t.link}
                </Button>
            </div>
            <output>{status}</output>
        </>
    );
}
