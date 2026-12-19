import type { Result } from '../types/tools';

export function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function encode(canvas: HTMLCanvasElement, type = 'image/png', quality?: number) {
    return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
            (blob) => {
                if (blob?.type === type) resolve(blob);
                else reject(new Error('이 기기에서 선택한 형식으로 저장할 수 없어요.'));
            },
            type,
            quality,
        ),
    );
}

export async function resultFiles(result: Result, heading: string) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error();
    const lines: string[] = [];
    const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
    const font = '500 38px "Pretendard Variable", sans-serif';
    ctx.font = font;
    for (const text of [result.value, result.label, result.note, ...result.rows.map((row) => row.join('  ·  '))]) {
        if (!text) continue;
        let line = '';
        for (const { segment } of segmenter.segment(text)) {
            if (segment === '\n' || ctx.measureText(line + segment).width > 940) {
                lines.push(line);
                line = '';
            }
            if (segment !== '\n') line += segment;
        }
        lines.push(line);
    }
    const files: File[] = [];
    for (let start = 0; start < lines.length; start += 30) {
        const page = lines.slice(start, start + 30);
        canvas.height = 260 + page.length * 64;
        ctx.fillStyle = '#fcf9ee';
        ctx.fillRect(0, 0, 1080, canvas.height);
        ctx.fillStyle = '#103f33';
        ctx.font = 'bold 48px Georgia, serif';
        ctx.fillText('Sorsmea', 68, 92);
        ctx.font = font;
        ctx.fillText(heading, 650, 92, 350);
        ctx.fillRect(68, 132, 944, 4);
        page.forEach((line, i) => {
            ctx.fillStyle = i + start === 0 ? '#943217' : '#103f33';
            ctx.fillText(line, 68, 208 + i * 64, 944);
        });
        ctx.fillText(files.length + 1 + ' / ' + Math.ceil(lines.length / 30), 68, canvas.height - 42);
        files.push(new File([await encode(canvas)], 'sorsmea-' + (files.length + 1) + '.png', { type: 'image/png' }));
    }
    return files;
}
