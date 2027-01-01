import { useLocale } from '../i18n/useLocale';
import { useEffect, useRef, useState } from 'react';
import { Button, FileTrigger } from 'react-aria-components';
import { Choice, Field, Guide } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { download, encode } from '../tools/share';
import type { ToolProps } from '../types/tools';

const formats = ['JPEG', 'PNG', 'WebP'];
const size = (bytes: number) => bytes.toLocaleString('ko-KR') + '바이트';
interface Photo {
    source: ImageBitmap;
    bytes: number;
}
interface Output {
    blob: Blob;
    width: number;
    height: number;
}

export default function PhotoResizer({ tool }: ToolProps) {
    const { t } = useLocale();

    const [photo, setPhoto] = useState<Photo>();
    const [width, setWidth] = useState('');
    const [quality, setQuality] = useState('80');
    const [format, setFormat] = useState(formats[0]);
    const [error, setError] = useState('');
    const [output, setOutput] = useState<Output>();
    const [busy, setBusy] = useState(false);
    const version = useRef(0);
    useEffect(() => () => photo?.source.close(), [photo]);
    useEffect(
        () => () => {
            version.current++;
        },
        [],
    );
    function clear() {
        version.current++;
        setOutput(undefined);
        setError('');
    }
    async function load(file: File) {
        const id = ++version.current;
        setError('');
        setBusy(true);
        try {
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error();
            const source = await createImageBitmap(file, { imageOrientation: 'from-image' });
            if (id !== version.current) {
                source.close();
                return;
            }
            setOutput(undefined);
            setPhoto({ source, bytes: file.size });
            setWidth(String(Math.min(source.width, 1600)));
        } catch {
            setError('사진을 열 수 없어요. JPG, PNG, WebP 파일을 확인해 주세요.');
        } finally {
            setBusy(false);
        }
    }
    async function convert() {
        if (!photo) return;
        clear();
        const id = version.current;
        const w = Number(width);
        const h = Math.max(1, Math.round((w * photo.source.height) / photo.source.width));
        if (!/^\d+$/.test(width) || w < 1 || Math.max(w, h) > 16384 || w * h > 32000000)
            return setError('가로와 세로는 1~16,384px, 전체는 3,200만 화소 이내로 설정해 주세요.');
        if (format !== 'PNG' && (!/^\d+$/.test(quality) || +quality < 1 || +quality > 100))
            return setError('화질은 1부터 100까지 입력해 주세요.');
        setBusy(true);
        try {
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) throw new Error();
            if (format === 'JPEG') {
                ctx.fillStyle = 'white';
                ctx.fillRect(0, 0, w, h);
            }
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(photo.source, 0, 0, w, h);
            const blob = await encode(canvas, 'image/' + format.toLowerCase(), Number(quality) / 100);
            if (version.current === id) setOutput({ blob, width: w, height: h });
        } catch {
            setError('이 크기나 형식으로 저장할 수 없어요. 더 작은 너비나 다른 형식을 선택하세요.');
        } finally {
            setBusy(false);
        }
    }
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div className={styles.stack}>
                        <div className={styles.controls}>
                            <FileTrigger
                                acceptedFileTypes={['image/jpeg', 'image/png', 'image/webp']}
                                onSelect={(files) => {
                                    if (files?.[0]) void load(files[0]);
                                }}
                            >
                                <Button isDisabled={busy}>{t('사진 선택')}</Button>
                            </FileTrigger>
                        </div>
                        {photo && (
                            <>
                                <p>
                                    {t('원본')} {photo.source.width} × {photo.source.height}px · {size(photo.bytes)}
                                </p>
                                <Field
                                    name="width"
                                    kind="numeric"
                                    label="너비(px)"
                                    value={width}
                                    onChange={(v) => {
                                        clear();
                                        setWidth(v);
                                    }}
                                />
                                <Choice
                                    name="format"
                                    label="저장 형식"
                                    options={formats}
                                    value={format}
                                    onChange={(v) => {
                                        clear();
                                        setFormat(v);
                                    }}
                                />
                                {format !== 'PNG' && (
                                    <Field
                                        name="quality"
                                        label="화질(1~100)"
                                        kind="numeric"
                                        value={quality}
                                        onChange={(v) => {
                                            clear();
                                            setQuality(v);
                                        }}
                                    />
                                )}
                                <div className={styles.actions}>
                                    <Button isDisabled={busy} className={styles.go} onPress={() => void convert()}>
                                        {t('사진 변환하기')}
                                    </Button>
                                    <Button
                                        className={styles.reset}
                                        isDisabled={busy}
                                        onPress={() => {
                                            clear();
                                            setPhoto(undefined);
                                        }}
                                    >
                                        {t('초기화')}
                                    </Button>
                                </div>
                            </>
                        )}
                        {error && <p role="alert">{error}</p>}
                    </div>
                    <section className={styles.result} aria-live="polite">
                        <h2>{t('변환 결과')}</h2>
                        {output && photo ? (
                            <>
                                <Preview blob={output.blob} />
                                <p>
                                    {output.width} × {output.height}px · {size(output.blob.size)}
                                </p>
                                <p>
                                    {output.blob.size < photo.bytes
                                        ? size(photo.bytes - output.blob.size) + ' 줄었어요.'
                                        : t('원본보다 작아지지 않았어요.')}
                                </p>
                                <div className={styles.actions}>
                                    <Button
                                        className={styles.go}
                                        onPress={() => download(output.blob, 'sorsmea.' + format.toLowerCase())}
                                    >
                                        {format} {t('저장')}
                                    </Button>
                                </div>
                            </>
                        ) : (
                            <p className={styles.pending}>
                                {busy ? t('사진을 처리하고 있어요.') : t('JPG, PNG, WebP 사진을 선택하세요.')}
                            </p>
                        )}
                    </section>
                </div>
                <Guide
                    lines={[
                        '사진은 서버에 올리지 않고 브라우저에서만 처리해요. 원본의 가로세로 비율을 유지합니다.',
                        'JPEG에서는 투명한 곳이 흰색으로 바뀌어요. PNG는 화질을 조절하지 않아요. 움직이는 사진은 한 장으로 저장돼요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}

function Preview({ blob }: { blob: Blob }) {
    const { t } = useLocale();

    const image = useRef<HTMLImageElement>(null);
    useEffect(() => {
        const url = URL.createObjectURL(blob);
        if (image.current) image.current.src = url;
        return () => URL.revokeObjectURL(url);
    }, [blob]);
    return <img ref={image} alt={t('변환한 사진 미리보기')} />;
}
