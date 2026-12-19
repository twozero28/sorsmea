import { InputError, readNumber, text } from './input.ts';
import type { Result } from '../types/tools.ts';

function minutes(data: FormData, key: string) {
    const value = text(data, key);
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new InputError(key, '시각을 입력해 주세요.');
    const [hour, minute] = value.split(':').map(Number);
    return hour * 60 + minute;
}
const duration = (min: number) => Math.floor(min / 60) + '시간 ' + (min % 60) + '분';

export function workTime(data: FormData): Result {
    const sum = text(data, 'mode') === '시간 합산';
    let total = 0;
    const rows: Result['rows'] = [];
    for (const [i, id] of data
        .getAll('period')
        .filter((id) => typeof id === 'string')
        .entries()) {
        let delta;
        if (sum) {
            delta = readNumber(data, 'hours' + id, 0, 9999, true) * 60 + readNumber(data, 'minutes' + id, 0, 59, true);
        } else {
            const start = minutes(data, 'start' + id);
            const end = minutes(data, 'end' + id) + (data.has('next' + id) ? 1440 : 0);
            if (end < start) throw new InputError('end' + id, '다음 날 퇴근했다면 아래 항목을 선택해 주세요.');
            delta = end - start - readNumber(data, 'break' + id, 0, 2880, true);
            if (delta < 0) throw new InputError('break' + id, '휴게시간이 근무 구간보다 길어요.');
        }
        total += delta;
        rows.push(['구간 ' + (i + 1), duration(delta)]);
    }
    return { value: duration(total), label: sum ? '총시간' : '휴게시간을 뺀 근무 시간', rows };
}
