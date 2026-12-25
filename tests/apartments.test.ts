import assert from 'node:assert/strict';
import test from 'node:test';
import { nextStep, profile, type Answer } from '../resources/js/apartments/adaptive.ts';
import { describe, matchReason, oldSale } from '../resources/js/apartments/describe.ts';
import { questions } from '../resources/js/apartments/questions.ts';

function finish(seed: number, choose: (axis: number, index: number) => 1 | -1) {
    const answers: Answer[] = [];
    let step;
    while ((step = nextStep(answers, seed))) {
        const { id, axis } = step.question;
        answers.push({ id, value: choose(axis, answers.length) });
        assert.ok(answers.length <= 20);
    }
    assert.ok(answers.length >= 12);
    assert.equal(new Set(answers.map((a) => a.id)).size, answers.length);
    for (let axis = 0; axis < 6; axis++) assert.ok(answers.filter((a) => questions[a.id].axis === axis).length >= 2);
    return answers;
}

void test('여행 중 선택을 되돌리면 보기 순서를 복원하고 답을 바꾸면 선호와 분기를 다시 계산한다', () => {
    assert.equal(new Set(questions.map((q) => q.title)).size, 60);
    const quiet = finish(42, (axis) => (axis === 0 || axis === 5 ? 1 : -1));
    const busy = finish(42, (axis) => (axis === 0 || axis === 5 ? -1 : 1));
    assert.deepEqual(nextStep([], 42)?.question, questions[quiet[0].id]);
    assert.notDeepEqual(
        quiet.map((a) => a.id),
        busy.map((a) => a.id),
    );
    const [a, b] = [profile(quiet), profile(busy)];
    assert.ok(a[0].target > b[0].target && a[2].target < b[2].target && a[5].weight > b[5].weight);
    assert.deepEqual(nextStep(quiet.slice(0, -1), 42)?.question, questions[quiet.at(-1)!.id]);
});

void test('안정성에 따라 12~20문항에 자동 종료하며 고정 표본에서 평균 16문항 안팎이다', () => {
    let random = 7621;
    const lengths = Array.from(
        { length: 1200 },
        (_, seed) =>
            finish(seed, () => {
                random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
                return random >= 0x80000000 ? 1 : -1;
            }).length,
    );
    const average = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    assert.equal(Math.min(...lengths), 12);
    assert.equal(Math.max(...lengths), 20);
    assert.ok(Math.abs(average - 16) < 1, String(average));
});

void test('다른 성향이 상권 목표를 높여도 소수 모임을 고른 답과 결과 설명이 일치한다', () => {
    const values = '-+-+++++-+--+-+--';
    const answers = finish(229, (_, i) => (values[i] === '+' ? 1 : -1));
    assert.equal(answers.length, values.length);
    assert.deepEqual(
        answers.filter(({ id }) => questions[id].axis === 2).map((a) => a.value),
        [-1, -1],
    );
    const preferences = profile(answers);
    assert.equal(preferences[2].target, 40);
    assert.match(describe(preferences, answers).story, /몇 사람/);
    const social = finish(42, (axis) => (axis === 2 ? 1 : -1));
    assert.match(describe(profile(social), social).story, /여럿/);
});

void test('계약일로부터 한 해가 지난 날부터 오래된 거래로 안내한다', () => {
    assert.equal(oldSale('2025-12-25', '2026-12-24'), false);
    assert.equal(oldSale('2025-12-25', '2026-12-25'), true);
});

void test('상권이 기대보다 조용한 경우와 붐비는 경우를 구분해 안내한다', () => {
    assert.match(matchReason(2, 973, 40, false), /번잡/);
    assert.match(matchReason(2, 18, 80, false), /한산/);
    assert.match(matchReason(2, 136, 40, true), /잘 맞아요/);
});
