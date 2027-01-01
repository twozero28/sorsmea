import { InputError, readNumber, text, won } from '../tools/input.ts';

export function normalize(raw: string, lang: string) {
    if (lang !== 'es') return raw;
    const value = raw.trim();
    if (!/^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d*)(?:,\d+)?$/.test(value)) {
        if (value.includes(',')) return 'NaN';
        return raw;
    }
    return value.replaceAll('.', '').replace(',', '.');
}

// 언어를 바꾼 뒤 한 글자를 더 입력해도 기존 숫자나 목록의 원소 수가 바뀌지 않게 한다.
export function changeNotation(raw: string, from: string, to: string, list = false) {
    if ((from === 'es') === (to === 'es')) return raw;
    if (list) {
        const values = from === 'es' ? raw.split(/[;\s]+/) : raw.split(/[,\s]+/);
        const parts = values.map((value) => normalize(value, from));
        if (parts.some((value) => value && !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value))) return raw;
        return parts.map((value) => (to === 'es' ? value.replace('.', ',') : value)).join(' ');
    }
    const value = normalize(raw, from);
    if (from === 'es') return value === 'NaN' ? raw : value;
    if (value === normalize(raw, to)) return raw;
    return raw.replace(/[.,]/g, (mark) => (mark === ',' ? '.' : ','));
}

export function prepare(form: HTMLFormElement, unit: string, lang: string) {
    const data = new FormData(form);
    data.set('_currency', unit);
    data.set('_lang', lang);
    if (lang !== 'es') return data;
    for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
        'input[inputmode="decimal"],input[inputmode="numeric"],textarea[name="numbers"]',
    )) {
        if (!data.has(field.name) || field.disabled || field.matches(':disabled') || field.name === 'amount') continue;
        const value =
            field.name === 'numbers'
                ? field.value
                      .split(/[;\s]+/)
                      .map((entry) => normalize(entry, lang))
                      .join(' ')
                : normalize(field.value, lang);
        data.set(field.name, value);
    }
    return data;
}
export function factors(unit: string) {
    return !unit || unit === 'KRW' || unit === 'JPY' ? 1 : 100;
}
export function amount(data: FormData, key: string, min: number, max = 1e12) {
    if (factors(text(data, '_currency')) === 1) return readNumber(data, key, min, max, true);
    const raw = text(data, key);
    readNumber(data, key, 0, 1e12);
    const [whole, fraction = ''] = raw.replaceAll(',', '').split('.');
    if (fraction.length > 2) throw new InputError(key, '소수점 둘째 자리까지 입력해 주세요.');
    const minor = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
    if (minor < min || minor > max) throw new InputError(key, '금액 범위를 확인해 주세요.');
    return minor;
}
export function money(data: FormData, unitPrice = false) {
    const currency = text(data, '_currency');
    const lang = text(data, '_lang');
    const koreanWon = !currency || (currency === 'KRW' && (!lang || lang === 'ko'));
    if (koreanWon) {
        if (!unitPrice) return won;
        const price = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 15 });
        return (value: number) => price.format(value) + '원';
    }
    const display = new Intl.NumberFormat(lang || 'en', {
        style: 'currency',
        currency,
        // 결제 금액과 달리 비교용 단가는 최소 화폐 단위보다 작을 수 있다.
        ...(unitPrice ? { maximumFractionDigits: 12 } : {}),
    });
    const tiny =
        unitPrice && new Intl.NumberFormat(lang || 'en', { style: 'currency', currency, maximumSignificantDigits: 12 });
    return (value: number) => {
        const major = value / factors(currency);
        return tiny && major > 0 && major < 0.000001 ? tiny.format(major) : display.format(major);
    };
}
