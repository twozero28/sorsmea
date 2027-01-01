import type { Result } from '../types/tools.ts';
import { InputError, readNumber, text } from './input.ts';

function randomIndex(size: number) {
    const limit = 2 ** 32 - (2 ** 32 % size);
    const buffer = new Uint32Array(1);
    do {
        crypto.getRandomValues(buffer);
    } while (buffer[0] >= limit);
    return buffer[0] % size;
}

// 범위 전체를 배열로 만들지 않고 추첨으로 자리가 바뀐 항목만 기록한다.
export function draw(size: number, count: number, repeat: boolean, random = randomIndex) {
    if (
        !Number.isInteger(size) ||
        size < 1 ||
        size > 2 ** 32 ||
        !Number.isInteger(count) ||
        count < 1 ||
        count > 10000 ||
        (!repeat && count > size)
    )
        throw new InputError('count', '중복 없이 뽑을 수 있는 수를 확인해 주세요.');
    const swaps = new Map<number, number>();
    return Array.from({ length: count }, (_, i) => {
        if (repeat) return random(size);
        const last = size - i - 1;
        const selected = random(last + 1);
        const index = swaps.get(selected) ?? selected;
        swaps.set(selected, swaps.get(last) ?? last);
        return index;
    });
}

function candidates(data: FormData) {
    const list = text(data, 'names')
        .split(/[,\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    if (!list.length || list.length > 10000)
        throw new InputError('names', '1개에서 10,000개까지 쉼표나 줄바꿈으로 구분해 주세요.');
    return list;
}

export function pickNames(data: FormData): Result {
    const names = [...new Set(candidates(data).map((name) => name.normalize('NFC')))];
    const repeat = data.has('repeat');
    const count = readNumber(data, 'count', 1, repeat ? 1000 : Math.min(names.length, 1000), true);
    return selection(draw(names.length, count, repeat).map((index) => names[index]));
}

function selection(values: string[]): Result {
    return { label: values.length + '개 추첨', value: values.join(', '), rows: [], literal: { value: true } };
}

export function pickNumbers(data: FormData): Result {
    const min = readNumber(data, 'min', -1e9, 1e9, true);
    const max = readNumber(data, 'max', min, 1e9, true);
    const repeat = data.has('repeat');
    const count = readNumber(data, 'count', 1, repeat ? 1000 : Math.min(max - min + 1, 1000), true);
    const numbers = draw(max - min + 1, count, repeat).map((i) => i + min);
    if (data.has('sort')) numbers.sort((a, b) => a - b);
    return selection(numbers.map(String));
}

export function teams(data: FormData): Result {
    const names = candidates(data);
    if (names.length < 2) throw new InputError('names', '두 명 이상 입력해 주세요.');
    const count = readNumber(data, 'count', 2, names.length, true);
    const groups = Array.from({ length: count }, (): string[] => []);
    draw(names.length, names.length, false).forEach((index, i) => groups[i % count].push(names[index]));
    return {
        label: names.length + '명',
        value: count + '팀',
        literal: { rowValues: true },
        rows: groups.map((group, i) => [i + 1 + '팀 (' + group.length + '명)', group.join(', ')]),
    };
}
