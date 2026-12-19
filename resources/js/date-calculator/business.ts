import { getDayOfWeek, type CalendarDate } from '@internationalized/date';
import * as years from '@hyunbinseo/holidays-kr/all';
import type { Result } from '../types/tools.ts';

const holidays = [...new Set(Object.values(years).flatMap((year) => Object.keys(year)))];
export const coverage = '2018~2027년 공휴일 · 2026년 9월 11일 자료';

export function businessDays(start: CalendarDate, end: CalendarDate, include: boolean): Result {
    const count = end.compare(start) + Number(include);
    const first = getDayOfWeek(start, 'ko-KR') + Number(!include);
    let weekdays = Math.floor(count / 7) * 5;
    for (let i = 0; i < count % 7; i++) {
        const day = (first + i) % 7;
        if (day !== 0 && day !== 6) weekdays++;
    }
    const firstDate = include ? start : start.add({ days: 1 });
    const covered = firstDate.year >= 2018 && end.year <= 2027;
    const from = start.toString();
    const to = end.toString();
    const excluded = covered
        ? holidays.filter((date) => {
              if (date < from || date > to || (!include && date === from)) return false;
              const day = new Date(date).getUTCDay();
              return day !== 0 && day !== 6;
          })
        : [];
    return {
        label: from + ' ~ ' + to,
        value: (weekdays - excluded.length).toLocaleString('ko-KR') + (covered ? '영업일' : '일'),
        note: (covered ? coverage : '평일 수(월~금) · 공휴일 미반영') + ' · 시작일 ' + (include ? '포함' : '제외'),
        rows: [
            ['주말 제외', weekdays + '일'],
            ...(covered ? [['평일 중 공휴일', excluded.length + '일'] as [string, string]] : []),
        ],
    };
}
