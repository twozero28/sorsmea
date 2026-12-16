import type { Result } from '../types/tools.ts';
import { format, formatInput, InputError, readNumber, text } from './input.ts';

export const units: Record<string, Record<string, number>> = {
    길이: { m: 1, cm: 0.01, mm: 0.001, km: 1000, 인치: 0.0254, 피트: 0.3048, 야드: 0.9144, 마일: 1609.344 },
    무게: { kg: 1, g: 0.001, mg: 0.000001, t: 1000, 파운드: 0.45359237, 온스: 0.028349523125 },
    넓이: { 'm²': 1, 평: 400 / 121, 'cm²': 0.0001, 'km²': 1e6, ha: 10000, 에이커: 4046.8564224 },
    부피: { L: 1, mL: 0.001, 'm³': 1000, '미국 갤런': 3.785411784 },
    온도: { '섭씨(°C)': 1, '화씨(°F)': 5 / 9, '켈빈(K)': 1 },
    속도: { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, 노트: 1.852 },
    '데이터 용량': {
        MB: 1e6,
        GB: 1e9,
        B: 1,
        kB: 1e3,
        TB: 1e12,
        KiB: 1024,
        MiB: 1024 ** 2,
        GiB: 1024 ** 3,
        TiB: 1024 ** 4,
    },
};
const zero: Record<string, number> = { '섭씨(°C)': 0, '화씨(°F)': 32, '켈빈(K)': 273.15 };
const absoluteZero: Record<string, number> = { '섭씨(°C)': -273.15, '화씨(°F)': -459.67, '켈빈(K)': 0 };

export function convert(data: FormData): Result {
    const category = text(data, 'category'),
        from = text(data, 'from'),
        to = text(data, 'to');
    const value = readNumber(data, 'value', category === '온도' ? -1e12 : 0);
    if (category === '온도' && value < absoluteZero[from])
        throw new InputError('value', '절대영도(−273.15°C, −459.67°F, 0K) 이상을 입력해 주세요.');
    const factors = units[category];
    const base = (value - (zero[from] ?? 0)) * factors[from];
    const converted = base / factors[to] + (zero[to] ?? 0);
    const result = category === '온도' && Math.abs(converted) < 1e-12 ? 0 : converted;
    const input = formatInput(data, 'value');
    return {
        label: '변환한 값',
        value: (from === to ? input : format(result)) + ' ' + to,
        rows: [['입력한 값', input + ' ' + from]],
    };
}
