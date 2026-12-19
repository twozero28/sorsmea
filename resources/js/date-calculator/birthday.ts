import { parseDate } from '@internationalized/date';
import { InputError, text } from '../tools/input.ts';
import type { Result } from '../types/tools.ts';
import { calculate, initialInputs } from './calculations.ts';

const animals = ['원숭이', '닭', '개', '돼지', '쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양'];
const signs = ['염소', '물병', '물고기', '양', '황소', '쌍둥이', '게', '사자', '처녀', '천칭', '전갈', '사수'];
const boundaries = [120, 219, 321, 420, 521, 622, 723, 823, 923, 1023, 1123, 1222];
export function readDate(data: FormData, key: string) {
    const value = text(data, key);
    try {
        const date = parseDate(value);
        if (date.toString() === value && date.era === 'AD') return date;
    } catch {
        // 브라우저가 완성하지 못한 날짜도 같은 오류로 표시한다.
    }
    throw new InputError(key, '올바른 날짜를 입력해 주세요.');
}

export function birthday(data: FormData): Result {
    const start = readDate(data, 'birth');
    const end = readDate(data, 'reference');
    const result = calculate('age', { ...initialInputs('age', end), start, end }, end);
    if ('message' in result) throw new InputError('reference', result.message);
    const sign = boundaries.filter((day) => start.month * 100 + start.day >= day).length % 12;
    return {
        ...result,
        note: end.toString() + ' 기준',
        rows: [
            ...result.rows,
            ['출생연도 기준', animals[start.year % 12] + '띠'],
            ['양력 생일 기준', signs[sign] + '자리'],
        ],
    };
}
