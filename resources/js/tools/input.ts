export class InputError extends Error {
    field: string;
    constructor(field: string, message: string) {
        super(message);
        this.field = field;
    }
}

export function text(data: FormData, key: string) {
    const entry = data.get(key);
    return typeof entry === 'string' ? entry.trim() : '';
}

export function readNumber(data: FormData, key: string, min = -1e12, max = 1e12, integer = false) {
    const raw = text(data, key);
    const value = Number(raw.replaceAll(',', ''));
    if (!/^[+-]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d*)?|\.\d+)$/.test(raw) || !Number.isFinite(value))
        throw new InputError(key, '숫자를 입력해 주세요. 천 단위 쉼표도 쓸 수 있어요.');
    if ((raw.split('.')[1]?.length ?? 0) > 12) throw new InputError(key, '소수점 아래 12자리까지 입력해 주세요.');
    // 큰 정수 옆의 작은 소수부는 Number로 바꾸는 순간 사라질 수 있다.
    const hasFraction = /\.\d*[1-9]/.test(raw);
    if (value < min || value > max || (integer && hasFraction))
        throw new InputError(
            key,
            format(min) + '부터 ' + format(max) + ' 사이의 ' + (integer ? '정수' : '숫자') + '를 입력해 주세요.',
        );
    return value;
}

export function format(n: number) {
    if (n === 0) return '0';
    if (Math.abs(n) < 1) return n.toLocaleString('ko-KR', { maximumSignificantDigits: 12 });
    return n.toLocaleString('ko-KR', { maximumFractionDigits: 6 });
}

const inputFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 12 });

// 검증한 입력은 부동소수점으로 다시 변환하지 않고 표시한다.
export function formatInput(data: FormData, key: string) {
    return inputFormat.format(text(data, key).replaceAll(',', '') as Intl.StringNumericLiteral);
}

export const won = (n: number) => format(n) + '원';
