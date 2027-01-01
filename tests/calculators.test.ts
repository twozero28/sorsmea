import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
    average,
    comparePrices,
    discount,
    percent,
    percentModes,
    splitBill,
} from '../resources/js/tools/calculators.ts';
import { convert } from '../resources/js/tools/conversion.ts';
import { InputError, readNumber } from '../resources/js/tools/input.ts';

function inputs(fields: Record<string, string>) {
    const data = new FormData();
    for (const [key, value] of Object.entries(fields)) data.append(key, value);
    return data;
}

void test('숫자 표기와 정수 조건을 검사한다', () => {
    assert.equal(readNumber(inputs({ n: ' 1,245.7 ' }), 'n'), 1245.7);
    for (const n of ['', '0xFF', 'Infinity', '2e2', '1,00', '1.2.3'])
        assert.throws(() => readNumber(inputs({ n }), 'n'), InputError);
    assert.throws(() => readNumber(inputs({ n: '1.5' }), 'n', 0, 10, true), InputError);
});

void test('할인과 역산, 연속 할인 및 원 단위 반올림', () => {
    assert.equal(discount(inputs({ price: '25,000', rate: '20' })).value, '20,000원');
    assert.equal(discount(inputs({ price: '25,000', mode: '할인율 계산', sale: '20000' })).value, '20%');
    const stacked = discount(inputs({ price: '25000', mode: '추가 할인 적용', rate: '20', extra: '10' }));
    assert.equal(stacked.value, '18,000원');
    assert.deepEqual(stacked.rows, [
        ['절약한 금액', '7,000원'],
        ['총 할인율', '28%'],
    ]);
    assert.equal(discount(inputs({ price: '50', rate: '55' })).value, '23원');
    assert.equal(discount(inputs({ price: '100', rate: '100' })).value, '0원');
    assert.throws(() => discount(inputs({ price: '20', rate: '100.1' })), { field: 'rate' });
    assert.throws(() => discount(inputs({ price: '20', mode: '할인율 계산', sale: '21' })), { field: 'sale' });
});

void test('퍼센트 계산 네 방식과 0으로 나누는 경우', () => {
    const calc = (index: number, a: string, b: string) => percent(inputs({ mode: percentModes[index], a, b })).value;
    assert.equal(calc(0, '200', '15'), '30');
    assert.equal(calc(1, '200', '30'), '15%');
    assert.equal(calc(2, '30', '15'), '200');
    assert.equal(calc(3, '80', '100'), '25%');
    assert.equal(calc(3, '100', '80'), '-20%');
    assert.throws(() => calc(1, '0', '10'), { field: 'a' });
    assert.throws(() => calc(2, '1', '0'), { field: 'b' });
    assert.throws(() => calc(3, '0', '10'), { field: 'a' });
});

void test('더치페이는 나머지가 있어도 합계가 정확하다', () => {
    for (const [total, people] of [
        [10000, 3],
        [3, 8],
        [50000, 4],
        [1e12, 99999],
    ]) {
        const result = splitBill(inputs({ total: String(total), people: String(people) }));
        const number = (s: string) => Number(s.split('명')[0].replace(/\D/g, ''));
        const amounts = result.rows.slice(0, -1);
        assert.equal(
            amounts.reduce((sum, [n, price]) => sum + number(n) * number(price), 0),
            total,
        );
        assert.equal(
            amounts.reduce((sum, [n]) => sum + number(n), 0),
            people,
        );
    }
});

void test('단위가 다른 상품을 비교하고 공동 최저가를 표시한다', () => {
    const data = inputs({
        group: '무게',
        price1: '4000',
        amount1: '500',
        unit1: 'g',
        price2: '7000',
        amount2: '1',
        unit2: 'kg',
    });
    data.append('product', '1');
    data.append('product', '2');
    assert.equal(comparePrices(data).value, '상품 2');
    data.set('price2', '8000');
    assert.equal(comparePrices(data).label, '공동 최저가');
    data.set('amount1', '0');
    assert.throws(() => comparePrices(data), { field: 'amount1' });
});

void test('음수와 소수, 홀수 및 짝수 개 자료의 평균과 중앙값', () => {
    assert.equal(average(inputs({ numbers: '0.1, 0.2, -0.3' })).value, '0');
    const answer = average(inputs({ numbers: '1.5, 3\n-1 2.5' }));
    assert.equal(answer.value, '1.5');
    assert.deepEqual(
        answer.rows.map((row) => row[1]),
        ['4개', '6', '2', '-1', '3'],
    );
    assert.equal(average(inputs({ numbers: '2, 1, 6' })).rows[2][1], '2');
    assert.throws(() => average(inputs({ numbers: '1, 숫자' })), { field: 'numbers' });
});

void test('일곱 종류의 단위와 온도 기준점', () => {
    const calc = (category: string, from: string, to: string, value: string) =>
        convert(inputs({ category, from, to, value })).value;
    assert.equal(calc('길이', '인치', 'cm', '1'), '2.54 cm');
    assert.equal(calc('무게', 'kg', 'g', '1'), '1,000 g');
    assert.equal(calc('넓이', 'm²', '평', '100'), '30.25 평');
    assert.equal(calc('부피', 'm³', 'L', '1'), '1,000 L');
    assert.equal(calc('온도', '섭씨(°C)', '화씨(°F)', '-40'), '-40 화씨(°F)');
    assert.equal(calc('온도', '화씨(°F)', '켈빈(K)', '-459.67'), '0 켈빈(K)');
    assert.throws(() => calc('온도', '켈빈(K)', '섭씨(°C)', '-1'), InputError);
    assert.equal(calc('속도', 'm/s', 'km/h', '10'), '36 km/h');
    assert.equal(calc('데이터 용량', 'KiB', 'B', '1'), '1,024 B');
});

void test('작은 단위를 변환할 때 유효숫자와 입력값의 정밀도를 보존한다', () => {
    const weight = convert(inputs({ category: '무게', from: 'mg', to: 'kg', value: '1.5' }));
    assert.equal(weight.value, '0.0000015 kg');
    assert.equal(convert(inputs({ category: '길이', from: 'mm', to: 'km', value: '1.4' })).value, '0.0000014 km');

    const result = percent(inputs({ mode: percentModes[0], a: '1,000,000,000', b: '0.0000014' }));
    assert.equal(result.value, '14');
    assert.deepEqual(result.rows[1], ['비율(%)', '0.0000014']);
    const precise = convert(inputs({ category: '길이', from: 'm', to: 'cm', value: '123456.123456789012' }));
    assert.equal(precise.rows[0][1], '123,456.123456789012 m');
});

void test('절대영도는 입력한 단위에서 경계까지 허용하고 그 아래는 거부한다', () => {
    for (const [from, limit, below] of [
        ['켈빈(K)', '0', '-0.00000000001'],
        ['섭씨(°C)', '-273.15', '-273.150000000001'],
        ['화씨(°F)', '-459.67', '-459.670000000001'],
    ]) {
        const kelvin = (value: string) => convert(inputs({ category: '온도', from, to: '켈빈(K)', value }));
        assert.equal(kelvin(limit).value, '0 켈빈(K)');
        assert.throws(() => kelvin(below), { field: 'value' });
    }
});

void test('큰 수의 평균과 통계를 구할 때 정수부와 소수부를 보존한다', () => {
    const answer = average(inputs({ numbers: '10000000003.000000000000' }));
    assert.equal(answer.value, '10,000,000,003');
    for (const [, value] of answer.rows.slice(1)) assert.equal(value, answer.value);

    const pair = average(inputs({ numbers: '-10000000003.000000000001 -10000000003.000000000003' }));
    assert.equal(pair.value, '-10,000,000,003.000000000002');
    assert.equal(pair.rows[1][1], '-20,000,000,006.000000000004');
    assert.equal(pair.rows[2][1], pair.value);
    assert.equal(average(inputs({ numbers: '0.000000000001 0' })).value, '0.0000000000005');
});

void test('같은 상품명은 입력 순서로 구분하고 정렬과 공동 최저가에도 번호를 유지한다', () => {
    const data = inputs({
        group: '부피',
        name1: '우유',
        price1: '1500',
        amount1: '500',
        unit1: 'mL',
        name4: '우유',
        price4: '2800',
        amount4: '1',
        unit4: 'L',
    });
    data.append('product', '1');
    data.append('product', '4');
    const result = comparePrices(data);
    assert.equal(result.value, '우유 (상품 2)');
    assert.deepEqual(result.rows, [
        ['우유 (상품 2)', '280원'],
        ['우유 (상품 1)', '300원'],
    ]);
    data.set('price4', '3000');
    assert.equal(comparePrices(data).value, '우유 (상품 1), 우유 (상품 2)');
});

void test('큰 원화 금액에서 Number 변환으로 사라지는 소수점도 거절한다', () => {
    assert.throws(() => splitBill(inputs({ total: '999999999999.000001', people: '3' })), { field: 'total' });
    assert.equal(splitBill(inputs({ total: '10000.00', people: '2' })).value, '5,000원');
});

void test('비교용 단가는 결제 통화의 최소 단위보다 작은 가격 차이도 표시한다', () => {
    const data = inputs({
        group: '무게',
        _currency: 'KRW',
        _lang: 'en',
        price1: '1000',
        amount1: '1000',
        unit1: 'g',
        price2: '1001',
        amount2: '1000',
        unit2: 'g',
    });
    data.append('product', '1');
    data.append('product', '2');
    assert.deepEqual(comparePrices(data).rows, [
        ['Product 1', '₩100'],
        ['Product 2', '₩100.1'],
    ]);
    data.set('_currency', 'USD');
    data.set('price1', '10');
    data.set('price2', '10.01');
    assert.deepEqual(comparePrices(data).rows, [
        ['Product 1', '$1.00'],
        ['Product 2', '$1.001'],
    ]);
    data.set('_lang', 'ko');
    data.set('_currency', 'KRW');
    data.set('price1', '100000000');
    data.set('price2', '100000001');
    data.set('amount1', '1000000000');
    data.set('amount2', '1000000000');
    assert.deepEqual(comparePrices(data).rows, [
        ['상품 1', '10원'],
        ['상품 2', '10.0000001원'],
    ]);
    data.set('_lang', 'en');
    data.set('_currency', 'USD');
    data.set('price1', '0.01');
    data.set('unit1', 'kg');
    data.set('pack1', '1000');
    assert.equal(comparePrices(data).rows[0][1].split(' · ')[0], '$0.000000000000001');
});

void test('숫자와 평균 목록은 언어를 바꿔 편집하기 전에 구분자를 맞춘다', async () => {
    const { changeNotation } = await import('../resources/js/regions/amount.ts');
    assert.equal(changeNotation('1,500.50', 'en', 'es'), '1.500,50');
    assert.equal(changeNotation('1.500,50', 'es', 'en'), '1500.50');
    assert.equal(changeNotation('10.00', 'en', 'es'), '10.00');
    assert.equal(changeNotation('1,5 2,5', 'es', 'en', true), '1.5 2.5');
    assert.equal(changeNotation('1.5, 2.5', 'en', 'es', true), '1,5 2,5');
    assert.equal(changeNotation('0.001', 'en', 'es'), '0,001');
    assert.equal(changeNotation('1.500', 'es', 'en'), '1500');
});

void test('스페인어 오류에도 소수점과 천 단위 구분자를 적용한다', async () => {
    const { translate } = await import('../resources/js/i18n/translate.ts');
    assert.match(translate('es', '0.001부터 1,000,000 사이의 숫자를 입력해 주세요.'), /0,001 – 1\.000\.000$/);
});
