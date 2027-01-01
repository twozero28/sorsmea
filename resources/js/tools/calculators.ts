import { forForm } from '../i18n/translate.ts';
import { amount as readAmount, money } from '../regions/amount.ts';
import type { Result } from '../types/tools.ts';
import { format, formatInput, InputError, readNumber, text } from './input.ts';

export const discountModes = ['할인가 계산', '할인율 계산', '추가 할인 적용'];
function discountFactor(data: FormData, key: string) {
    const rate = readNumber(data, key, 0, 100);
    const decimal = text(data, key).split('.')[1];
    if (decimal && decimal.length > 2) throw new InputError(key, '할인율은 소수점 둘째 자리까지 입력해 주세요.');
    return BigInt(10000 - Math.round(rate * 100));
}

export function discount(data: FormData): Result {
    const won = money(data);
    const price = readAmount(data, 'price', 1, 1e12);
    const mode = text(data, 'mode');
    if (mode === discountModes[1]) {
        const sale = readAmount(data, 'sale', 0, price);
        return {
            label: '할인율',
            value: format(((price - sale) * 100) / price) + '%',
            rows: [
                ['결제 금액', won(sale)],
                ['절약한 금액', won(price - sale)],
            ],
        };
    }

    const factor = discountFactor(data, 'rate') * (mode === discountModes[2] ? discountFactor(data, 'extra') : 10000n);
    // 두 할인을 모두 적용하고 마지막에 한 번만 원 단위로 반올림한다.
    const sale = Number((BigInt(price) * factor + 50000000n) / 100000000n);
    return {
        label: '결제 금액',
        value: won(sale),
        rows: [
            ['절약한 금액', won(price - sale)],
            ['총 할인율', format((100000000 - Number(factor)) / 1000000) + '%'],
        ],
    };
}

export const percentModes = ['전체의 몇 % 구하기', '전체에서 차지하는 비율', '비율로 전체 값 구하기', '증감률 구하기'];
export const percentLabels = [
    ['전체 값', '비율(%)'],
    ['전체 값', '부분 값'],
    ['부분 값', '비율(%)'],
    ['이전 값', '현재 값'],
];

export function percent(data: FormData): Result {
    const mode = percentModes.indexOf(text(data, 'mode'));
    const a = readNumber(data, 'a'),
        b = readNumber(data, 'b');
    if ((mode === 1 || mode === 3) && a === 0)
        throw new InputError('a', '기준이 되는 값은 0 이외의 숫자로 입력해 주세요.');
    if (mode === 2 && b === 0) throw new InputError('b', '전체 값을 구하려면 0 이외의 비율을 입력해 주세요.');
    const [first, second] = percentLabels[mode];
    const value = [(a * b) / 100, (b / a) * 100, (a / b) * 100, ((b - a) / Math.abs(a)) * 100][mode];
    const label = ['부분 값', '차지하는 비율', '전체 값', '증감률'][mode];
    return {
        label,
        value: format(value) + (mode === 1 || mode === 3 ? '%' : ''),
        rows: [
            [first, formatInput(data, 'a')],
            [second, formatInput(data, 'b')],
        ],
    };
}

export function splitBill(data: FormData): Result {
    const won = money(data);
    const total = readAmount(data, 'total', 1, 1e12);
    const people = readNumber(data, 'people', 2, 100000, true);
    const base = Math.floor(total / people);
    const extra = total % people;
    const rows: Result['rows'] = [];
    if (extra) rows.push([format(extra) + '명 · 1인당', won(base + 1)]);
    rows.push([format(people - extra) + '명 · 1인당', won(base)], ['총금액', won(total)]);
    return { label: '한 사람이 낼 금액', value: extra ? won(base) + ' 또는 ' + won(base + 1) : won(base), rows };
}

export function average(data: FormData): Result {
    const raw = text(data, 'numbers');
    const parts = raw.split(/[,\s]+/);
    if (!raw || parts.some((part) => !/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(part) || Math.abs(Number(part)) > 1e12))
        throw new InputError('numbers', '1조 이내의 숫자를 쉼표나 공백으로 구분해 주세요.');
    const digits = parts.reduce((max, value) => Math.max(max, value.split('.')[1]?.length ?? 0), 0);
    if (digits > 12) throw new InputError('numbers', '소수점 아래 12자리까지 입력해 주세요.');
    // 같은 소수 자릿수의 정수로 더해 0.1 + 0.2 - 0.3 같은 입력의 오차를 없앤다.
    const scale = 10n ** BigInt(digits);
    const sorted = parts
        .map((part) => {
            const [whole, fraction = ''] = part.split('.');
            return BigInt(whole + fraction.padEnd(digits, '0'));
        })
        .sort((a, b) => Number(a - b));
    const n = sorted.length;
    const sum = sorted.reduce((a, b) => a + b, 0n);
    const middle = sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)];
    return {
        label: '평균',
        value: formatRatio(sum, scale * BigInt(n)),
        rows: [
            ['개수', format(n) + '개'],
            ['합계', formatRatio(sum, scale)],
            ['중앙값', formatRatio(middle, 2n * scale)],
            ['최솟값', formatRatio(sorted[0], scale)],
            ['최댓값', formatRatio(sorted[n - 1], scale)],
        ],
    };
}

function formatRatio(numerator: bigint, denominator: bigint) {
    const magnitude = numerator < 0n ? -numerator : numerator;
    if (magnitude < denominator) return format(Number(numerator) / Number(denominator));

    // 정수부까지 반올림 오차가 전파되지 않도록 12자리 소수까지 정수로 계산한다.
    const scale = 10n ** 12n;
    const rounded = (magnitude * scale + denominator / 2n) / denominator;
    const whole = (rounded / scale).toLocaleString('ko-KR');
    const fraction = String(rounded % scale)
        .padStart(12, '0')
        .replace(/0+$/, '');
    return (numerator < 0n ? '-' : '') + whole + (fraction ? '.' + fraction : '');
}

export const measures = {
    무게: { g: 1, kg: 1000 },
    부피: { mL: 1, L: 1000 },
    수량: { 개: 1 },
};
export function comparePrices(data: FormData): Result {
    const won = money(data);
    const perUnit = money(data, true);
    const t = forForm(data);
    const group = text(data, 'group') as keyof typeof measures;
    const units: Record<string, number> = measures[group];
    const basis = group === '수량' ? 1 : 100;
    const products = data
        .getAll('product')
        .filter((id) => typeof id === 'string')
        .map((id, index) => {
            const unitPrice = readAmount(data, 'price' + id, 0, 1e12);
            const count = data.has('count' + id) ? readNumber(data, 'count' + id, 1, 1000, true) : 1;
            const pack = data.has('pack' + id) ? readNumber(data, 'pack' + id, 1, 1000, true) : 1;
            const shipping = data.has('shipping' + id) ? readAmount(data, 'shipping' + id, 0, 1e12) : 0;
            const event = text(data, 'event' + id);
            const extra = event === '1+1' ? count : event === '2+1' ? Math.floor(count / 2) : 0;
            const price = unitPrice * count + shipping;
            const quantity = readNumber(data, 'amount' + id, group === '수량' ? 1 : 0.001, 1e9, group === '수량');
            if ((text(data, 'amount' + id).split('.')[1]?.length ?? 0) > 3)
                throw new InputError('amount' + id, '소수점 셋째 자리까지 입력해 주세요.');
            const unit = text(data, 'unit' + id);
            const amount = BigInt(Math.round(quantity * 1000)) * BigInt(units[unit]) * BigInt(pack * (count + extra));
            const item = t('상품 ' + (index + 1));
            const name = text(data, 'name' + id).normalize('NFC') || item;
            return { item, name, price, amount, extra, count, pack, shipping };
        });
    const displayName = (product: (typeof products)[number]) =>
        products.some((other) => other !== product && other.name === product.name)
            ? product.name + ' (' + product.item + ')'
            : product.name;
    const sorted = products.toSorted((a, b) => Number(BigInt(a.price) * b.amount - BigInt(b.price) * a.amount));
    const first = sorted[0];
    const best = sorted.filter((p) => BigInt(p.price) * first.amount === BigInt(first.price) * p.amount);
    return {
        label: best.length > 1 ? '공동 최저가' : '최저가 상품',
        literal: { value: true, rowNames: true },
        value: best.map(displayName).join(', '),
        note: basis + Object.keys(units)[0] + '당 가격',
        rows: sorted.map((p) => {
            const detail =
                p.extra || p.shipping || p.count > 1 || p.pack > 1
                    ? ' · ' + (p.count + p.extra) + '묶음(' + p.extra + '묶음 증정) · 총 ' + won(p.price)
                    : '';
            return [displayName(p), perUnit((p.price * basis * 1000) / Number(p.amount)) + detail];
        }),
    };
}
