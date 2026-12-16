import type { Result } from '../types/tools.ts';
import { format } from './input.ts';

const segmenter = new Intl.Segmenter('ko', { granularity: 'grapheme' });
export function characters(text: string): Result {
    let total = 0,
        nonspace = 0;
    for (const { segment } of segmenter.segment(text)) {
        total++;
        if (/\S/u.test(segment)) nonspace++;
    }
    return {
        label: '공백 포함',
        value: format(total) + '자',
        rows: [
            ['공백 제외', format(nonspace) + '자'],
            ['UTF-8', format(new TextEncoder().encode(text).length) + '바이트'],
            ['단어', format(text.match(/\S+/gu)?.length ?? 0) + '개'],
            ['줄', format(text ? text.split(/\r\n?|\n/).length : 0) + '줄'],
        ],
    };
}
