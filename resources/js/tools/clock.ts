import { InputError, readNumber } from './input.ts';

export function duration(values: string[]) {
    const data = new FormData();
    const [hours, minutes, seconds] = ['hours', 'minutes', 'seconds'].map((key, i) => {
        data.set(key, values[i].trim() || '0');
        return readNumber(data, key, 0, i === 0 ? 99 : 59, true);
    });
    const ms = ((hours * 60 + minutes) * 60 + seconds) * 1000;
    if (ms === 0) throw new InputError('seconds', '시간을 1초 이상 설정해 주세요.');
    return ms;
}

export function clock(ms: number, elapsed = false) {
    const seconds = elapsed ? Math.floor(ms / 1000) : Math.ceil(ms / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    const time = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map(pad).join(':');
    return elapsed ? time + '.' + pad(Math.floor(ms / 10) % 100) : time;
}
export function remaining(deadline: number, now: number) {
    return Math.max(0, deadline - now);
}
