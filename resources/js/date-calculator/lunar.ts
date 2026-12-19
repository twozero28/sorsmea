import KoreanLunarCalendar from 'korean-lunar-calendar';
import { InputError, readNumber, text } from '../tools/input.ts';
import type { Result } from '../types/tools.ts';

const calendar = new KoreanLunarCalendar();
export function convertDate(year: number, month: number, day: number, lunar: boolean, leap = false) {
    const valid = lunar ? calendar.setLunarDate(year, month, day, leap) : calendar.setSolarDate(year, month, day);
    if (!valid) return null;
    const solar = calendar.getSolarCalendar();
    const moon = calendar.getLunarCalendar();
    if (solar.year < 1900 || solar.year > 2050 || (lunar && !!moon.intercalation !== leap)) return null;
    return lunar ? solar : moon;
}

export function lunarResult(data: FormData): Result {
    const lunar = text(data, 'mode') === '음력 → 양력';
    const year = readNumber(data, 'year', lunar ? 1899 : 1900, 2050, true);
    const month = readNumber(data, 'month', 1, 12, true);
    const day = readNumber(data, 'day', 1, 31, true);
    const leap = lunar && data.has('leap');
    const target = convertDate(year, month, day, lunar, leap);
    if (!target) throw new InputError('day', '날짜와 윤달을 확인해 주세요. 양력 1900~2050년만 변환할 수 있어요.');
    return {
        label: lunar ? '양력' : target.intercalation ? '음력 · 윤달' : '음력 · 평달',
        value: target.year + '년 ' + target.month + '월 ' + target.day + '일',
        rows: [[lunar ? (leap ? '음력 윤달' : '음력 평달') : '양력', year + '년 ' + month + '월 ' + day + '일']],
    };
}
