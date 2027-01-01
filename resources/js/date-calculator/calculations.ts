import { businessDays } from './business.ts';
import { CalendarDate, fromDate, getDayOfWeek, toCalendarDate } from '@internationalized/date';

import type { Result } from '../types/tools.ts';

export const timeZone = 'Asia/Seoul';

export function seoulDate(instant: Date) {
    return toCalendarDate(fromDate(instant, timeZone));
}

export type Mode = 'interval' | 'business' | 'offset' | 'countdown' | 'anniversary' | 'age';

export interface Inputs {
    start: CalendarDate | null;
    end: CalendarDate | null;
    include: boolean;
    offset: string;
    direction: 'add' | 'subtract';
}

export interface InputError {
    field: 'start' | 'end' | 'offset';
    message: string;
}

const number = (value: number) => value.toLocaleString('ko-KR');

export function initialInputs(mode: Mode, today: CalendarDate): Inputs {
    let start = today;
    if (mode === 'age') start = new CalendarDate(1990, 5, 20);
    if (mode === 'anniversary') start = today.subtract({ days: 49 });

    return {
        start,
        end: mode === 'age' ? today : today.add({ days: 100 }),
        include: false,
        offset: '100',
        direction: 'add',
    };
}

export function calculate(mode: Mode, inputs: Inputs, today: CalendarDate, region = 'KR'): Result | InputError {
    const { start, end, offset, direction, include } = inputs;
    if (!start) return { field: 'start', message: '연도, 월, 일을 모두 입력해 주세요.' };

    if (mode === 'offset' || mode === 'anniversary') {
        const count = Number(offset);
        const minimum = mode === 'anniversary' ? 1 : 0;
        if (!/^\d+$/.test(offset) || count < minimum || count > 99999) {
            return { field: 'offset', message: `${minimum}부터 99,999까지 정수로 입력해 주세요.` };
        }

        const anniversary = mode === 'anniversary';
        const delta = anniversary ? count - 1 : direction === 'add' ? count : -count;
        const target = start.add({ days: delta });
        if (target.era !== 'AD' || target.compare(start) !== delta) {
            return { field: 'offset', message: '계산 결과가 1년부터 9999년 사이가 되도록 일수를 조정해 주세요.' };
        }

        const distance = target.compare(today);
        return {
            value: formatDate(target),
            label: anniversary
                ? `${number(count)}일째 되는 날`
                : `${number(count)}일 ${direction === 'add' ? '후' : '전'}`,
            rows: [
                ['요일', weekday(target)],
                [
                    '오늘 기준',
                    distance === 0 ? '오늘' : `${number(Math.abs(distance))}일 ${distance > 0 ? '후' : '전'}`,
                ],
            ],
        };
    }

    if (!end) return { field: 'end', message: '연도, 월, 일을 모두 입력해 주세요.' };
    const days = end.compare(start);

    if (mode === 'countdown') {
        return {
            value: days === 0 ? 'D-Day' : `D${days > 0 ? '−' : '+'}${number(Math.abs(days))}`,
            label: days === 0 ? '바로 그날이에요' : days > 0 ? '목표일까지 남은 날' : '목표일부터 지난 날',
            rows: [
                ['목표일', formatDate(end)],
                ['기간', weeks(Math.abs(days))],
            ],
        };
    }

    if (days < 0) {
        return {
            field: 'end',
            message:
                mode === 'age'
                    ? '기준일은 생년월일과 같거나 이후여야 해요.'
                    : '종료일은 시작일과 같거나 이후여야 해요.',
        };
    }

    if (mode === 'business') return businessDays(start, end, include, region);

    if (mode === 'age') {
        const years = end.year - start.year;
        // 연도를 더하면 평년의 2월 29일이 28일로 보정되므로 월·일을 직접 비교한다.
        const beforeBirthday = end.month < start.month || (end.month === start.month && end.day < start.day);
        const fullYears = beforeBirthday ? years - 1 : years;
        return {
            value: `만 ${number(fullYears)}세`,
            label: '기준일의 만 나이',
            rows: [
                ['연 나이', `${number(years)}세`],
                ['세는나이', `${number(years + 1)}세`],
            ],
        };
    }

    const count = days + Number(include);
    return {
        value: `${number(count)}일`,
        label: `${shortDate(start)} ~ ${shortDate(end)}`,
        note: include ? '시작일도 포함했어요.' : '시작일을 제외했어요.',
        rows: [
            ['주 단위', weeks(count)],
            ['개월 단위', monthsAndDays(start, end, include)],
        ],
    };
}

export function formatDate(date: CalendarDate) {
    return `${date.year}년 ${date.month}월 ${date.day}일`;
}

export function weekday(date: CalendarDate) {
    return '일월화수목금토'[getDayOfWeek(date, 'ko-KR', 'sun')] + '요일';
}

function shortDate(date: CalendarDate) {
    return `${date.year}. ${date.month}. ${date.day}.`;
}

function weeks(days: number) {
    const whole = Math.floor(days / 7);
    if (!whole) return `${days}일`;
    return `${number(whole)}주` + (days % 7 ? ` ${days % 7}일` : '');
}

function monthsAndDays(start: CalendarDate, end: CalendarDate, include: boolean) {
    let months = (end.year - start.year) * 12 + end.month - start.month;
    // 1일부터 말일까지 모두 포함하면 다음 달 1일을 만들지 않아도 한 달을 채운다.
    if (include && start.day === 1 && end.day === end.calendar.getDaysInMonth(end)) {
        return `${number(months + 1)}개월`;
    }

    const count = end.compare(start) + Number(include);
    const elapsed = (n: number) => start.add({ months: n }).compare(start);
    if (elapsed(months) > count) months--;

    if (!months) return `${count}일`;
    const rest = count - elapsed(months);
    return `${number(months)}개월` + (rest ? ` ${rest}일` : '');
}
