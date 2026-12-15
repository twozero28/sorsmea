import assert from 'node:assert/strict';
import test from 'node:test';
import { parseDate } from '@internationalized/date';
import {
    calculate,
    initialInputs,
    seoulDate,
    type Inputs,
    type Mode,
} from '../resources/js/date-calculator/calculations.ts';

const today = parseDate('2026-12-15');

void test('기기 시간대와 관계없이 한국 자정에 날짜가 바뀐다', () => {
    assert.equal(seoulDate(new Date('2026-12-31T14:59:59Z')).toString(), '2026-12-31');
    assert.equal(seoulDate(new Date('2026-12-31T15:00:00Z')).toString(), '2027-01-01');
});

function result(mode: Mode, input: Partial<Inputs>) {
    const answer = calculate(mode, { ...initialInputs(mode, today), ...input }, today);
    if ('message' in answer) assert.fail(answer.message);
    return answer;
}

void test('시작일 포함 여부와 윤일을 반영한다', () => {
    const start = parseDate('2024-02-28');
    assert.equal(result('interval', { start, end: start }).value, '0일');
    assert.equal(result('interval', { start, end: start, include: true }).value, '1일');
    assert.equal(result('interval', { start, end: parseDate('2024-03-01') }).value, '2일');
    assert.deepEqual(result('interval', {}).rows, [
        ['주 단위', '14주 2일'],
        ['개월 단위', '3개월 10일'],
    ]);
});

void test('개월 수는 시작일을 기준으로 계산하며 말일과 다음 달 경계를 처리한다', () => {
    const start = parseDate('2024-01-31');
    assert.equal(result('interval', { start, end: parseDate('2024-02-29') }).rows[1][1], '1개월');
    assert.equal(result('interval', { start, end: parseDate('2024-03-30'), include: true }).rows[1][1], '2개월');
    assert.equal(
        result('interval', { start: parseDate('2026-12-01'), end: parseDate('2026-12-31'), include: true }).rows[1][1],
        '1개월',
    );
});

void test('마지막 지원 연도에도 시작일을 포함해 채운 달을 센다', () => {
    const end = parseDate('9999-12-31');
    const duration = (date: string, include = true) =>
        result('interval', { start: parseDate(date), end, include }).rows[1][1];
    assert.equal(duration('9999-01-01'), '12개월');
    assert.equal(duration('9999-12-01'), '1개월');
    assert.equal(duration('9999-12-01', false), '30일');
    assert.equal(duration('9999-12-02'), '30일');
});

void test('100일 후와 첫날을 포함하는 100일째를 구분한다', () => {
    assert.equal(result('offset', {}).value, '2027년 3월 25일');
    assert.equal(result('anniversary', { start: today }).value, '2027년 3월 24일');
    assert.equal(result('offset', { start: parseDate('2027-03-25'), direction: 'subtract' }).value, '2026년 12월 15일');
});

void test('목표일 전후와 당일을 구분한다', () => {
    assert.equal(result('countdown', {}).value, 'D−100');
    assert.equal(result('countdown', { end: today }).value, 'D-Day');
    assert.equal(result('countdown', { end: today.subtract({ days: 1 }) }).value, 'D+1');
});

void test('생일 당일부터 만 나이가 올라간다', () => {
    const start = parseDate('2000-12-16');
    assert.equal(result('age', { start }).value, '만 25세');
    assert.equal(result('age', { start, end: today.add({ days: 1 }) }).value, '만 26세');
});

void test('2월 29일생은 윤년에는 2월 29일, 평년에는 3월 1일에 만 나이가 올라간다', () => {
    const start = parseDate('2000-02-29');
    const age = (date: string) => result('age', { start, end: parseDate(date) }).value;
    assert.equal(age('2024-02-28'), '만 23세');
    assert.equal(age('2024-02-29'), '만 24세');
    assert.equal(age('2025-02-28'), '만 24세');
    assert.equal(age('2025-03-01'), '만 25세');
});

void test('불완전한 날짜와 잘못된 범위는 수정할 항목을 알린다', () => {
    const inputs = initialInputs('interval', today);
    assert.ok('message' in calculate('interval', { ...inputs, start: null }, today));
    assert.ok('message' in calculate('interval', { ...inputs, end: today.subtract({ days: 1 }) }, today));
    for (const offset of ['0', '1.5', '100000', '', '-2']) {
        assert.ok('message' in calculate('anniversary', { ...inputs, offset }, today));
    }
    assert.ok('message' in calculate('offset', { ...inputs, start: parseDate('9999-12-31') }, today));
});
