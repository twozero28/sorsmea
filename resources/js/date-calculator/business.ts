import calendar from '../../data/calendar.json' with { type: 'json' };
import { getDayOfWeek, type CalendarDate } from '@internationalized/date';
import * as years from '@hyunbinseo/holidays-kr/all';
import type { Result } from '../types/tools.ts';

const holidays = [...new Set(Object.values(years).flatMap((year) => Object.keys(year)))];
export const coverage = '2018~2027년 공휴일 · 2026년 9월 11일 자료';

function yearRanges(years: number[]) {
    const ranges: [number, number][] = [];
    for (const year of years) {
        const last = ranges.at(-1);
        if (last && last[1] + 1 === year) last[1] = year;
        else ranges.push([year, year]);
    }
    return ranges.map(([start, end]) => (start === end ? String(start) : start + '–' + end)).join(', ');
}

export function businessDays(start: CalendarDate, end: CalendarDate, include: boolean, region = 'KR'): Result {
    const count = end.compare(start) + Number(include);
    const first = getDayOfWeek(start, 'ko-KR') + Number(!include);
    let weekdays = Math.floor(count / 7) * 5;
    for (let i = 0; i < count % 7; i++) {
        const day = (first + i) % 7;
        if (day !== 0 && day !== 6) weekdays++;
    }
    const firstDate = include ? start : start.add({ days: 1 });
    const records: Record<string, Record<number, string[]>> = calendar.days;
    const firstYear = firstDate.year;
    const missing: number[] = [];
    const dates: string[] = [];
    for (let y = firstYear; y <= end.year; y++) {
        if (region === 'KR') {
            if (y < 2018 || y > 2027) missing.push(y);
        } else if (records[region]?.[y]) dates.push(...records[region][y]);
        else missing.push(y);
    }
    const covered = missing.length === 0;
    const from = firstDate.toString(),
        to = end.toString();
    function within(date: string) {
        return date >= from && date <= to && count > 0;
    }
    function weekend(date: string) {
        return [0, 6].includes(new Date(date).getUTCDay());
    }
    const excluded = covered
        ? (region === 'KR' ? holidays : dates).filter((date) => within(date) && !weekend(date))
        : [];
    const added = covered && region === 'CN' ? calendar.work.filter((date) => within(date) && weekend(date)) : [];
    const context = covered
        ? region === 'KR'
            ? coverage
            : region + ' · 2018–2027'
        : '평일 수(월~금) · 공휴일 미반영 · ' + yearRanges(missing);
    return {
        label: start.toString() + ' ~ ' + to,
        value: (weekdays - excluded.length + added.length).toLocaleString('ko-KR') + (covered ? '영업일' : '일'),
        note: context + ' · 시작일 ' + (include ? '포함' : '제외'),
        rows: [
            ['주말 제외', weekdays + '일'],
            ...(covered ? [['평일 중 공휴일', excluded.length + '일'] as [string, string]] : []),
            ...(added.length ? [['주말 근무일', added.length + '일'] as [string, string]] : []),
        ],
    };
}
