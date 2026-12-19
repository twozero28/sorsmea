import type { Result } from '../types/tools.ts';
import { format } from './input.ts';

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
export function characters(text: string) {
    const all: number[] = [];
    const letters: number[] = [];
    for (const { segment, index } of segmenter.segment(text)) {
        all.push(index);
        if (/\S/u.test(segment)) letters.push(index);
    }
    const result: Result = {
        label: '공백 포함',
        value: format(all.length) + '자',
        rows: [
            ['공백 제외', format(letters.length) + '자'],
            ['UTF-8', format(new TextEncoder().encode(text).length) + '바이트'],
            ['단어', format(text.match(/\S+/gu)?.length ?? 0) + '개'],
            ['줄', format(text ? text.split(/\r\n?|\n/).length : 0) + '줄'],
        ],
    };

    function progress(goal: number, exclude: boolean) {
        const offsets = exclude ? letters : all;
        return {
            count: offsets.length,
            boundary: offsets[goal] ?? text.length,
            reading: Math.ceil((offsets.length * 60) / 500),
        };
    }
    return { ...result, progress };
}
