import { InputError, text } from './input.ts';
import type { Result } from '../types/tools.ts';

export function koreanAmount(data: FormData): Result {
    const raw = text(data, 'amount');
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(raw))
        throw new InputError('amount', '0 이상의 정수 금액을 입력해 주세요.');
    const digits = raw.replaceAll(',', '').replace(/^0+(?=\d)/, '');
    if (digits.length > 16) throw new InputError('amount', '최대 16자리까지 입력해 주세요.');
    let value = '';
    for (let i = 0; i < digits.length; i++) {
        const digit = Number(digits[i]);
        const power = digits.length - i - 1;
        if (!digit) continue;
        if (digit !== 1 || power % 4 === 0) value += '영일이삼사오육칠팔구'[digit];
        value += ['', '십', '백', '천'][power % 4];
        // 네 자리 단위에서 마지막으로 읽는 숫자에 만·억·조를 붙인다.
        if (!Number(digits.slice(i + 1, i + 1 + (power % 4)))) value += ['', '만', '억', '조'][Math.floor(power / 4)];
    }
    return { value: (value || '영') + '원', label: BigInt(digits).toLocaleString('ko-KR') + '원', rows: [] };
}
