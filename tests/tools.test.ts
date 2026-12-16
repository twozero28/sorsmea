import assert from 'node:assert/strict';
import { test } from 'node:test';
import { characters } from '../resources/js/tools/characters.ts';
import { clock, duration, remaining } from '../resources/js/tools/clock.ts';
import { matches } from '../resources/js/tools/directory.ts';
import { draw, pickNames, pickNumbers, teams } from '../resources/js/tools/draw.ts';
import { InputError } from '../resources/js/tools/input.ts';

void test('검색은 띄어쓰기와 대소문자를 무시하고 분류와 보관함 필터를 함께 적용한다', () => {
    const tool = {
        slug: 'date-calculator',
        name: '날짜 계산기',
        category: '계산기',
        description: '날짜 차이',
        keywords: 'D-day 기념일',
    } as const;
    const filters = { category: 'calculators', query: 'd-DAY', savedOnly: true } as const;
    assert.equal(matches(tool, filters, []), false);
    for (const query of ['날짜계산기', '차이', 'd-DAY', '기 념 일'])
        assert.equal(matches(tool, { ...filters, query }, [tool.slug]), true);
    assert.equal(matches(tool, { ...filters, category: 'daily' }, [tool.slug]), false);
});

void test('이모지, 결합 문자, 줄바꿈과 공백의 글자 수와 바이트 수', () => {
    const result = characters('가 \ne\u0301👨‍👩‍👦');
    assert.equal(result.value, '5자');
    assert.deepEqual(
        result.rows.map((row) => row[1]),
        ['3자', '26바이트', '2개', '2줄'],
    );
    assert.equal(characters('').rows[3][1], '0줄');
});

void test('타이머는 마감 시각을 기준으로 계산하고 스톱워치는 백분의 일 초를 표시한다', () => {
    assert.equal(duration(['1', '2', '3']), 3723000);
    assert.throws(() => duration(['0', '0', '0']), { field: 'seconds' });
    assert.throws(() => duration(['0', '60', '0']), { field: 'minutes' });
    assert.equal(clock(remaining(5000, 4999)), '00:00:01');
    assert.equal(clock(remaining(5000, 8000)), '00:00:00');
    assert.equal(clock(3723999, true), '01:02:03.99');
});

void test('중복 없는 추첨과 큰 범위, 중복 허용', () => {
    assert.equal(new Set(draw(10000, 10000, false)).size, 10000);
    assert.deepEqual(
        draw(2000000001, 3, false, () => 0),
        [0, 2000000000, 1999999999],
    );
    assert.deepEqual(draw(1, 3, true), [0, 0, 0]);
    assert.throws(() => draw(2, 3, false), InputError);
});

void test('숫자 뽑기는 양쪽 끝을 포함하고 오름차순을 지원한다', () => {
    const data = new FormData();
    data.set('min', '-1');
    data.set('max', '1');
    data.set('count', '3');
    data.set('sort', 'on');
    assert.equal(pickNumbers(data).value, '-1, 0, 1');
    data.set('count', '4');
    assert.throws(() => pickNumbers(data), { field: 'count' });
});

void test('후보는 중복을 제거하고 팀은 동명이인까지 빠짐없이 나눈다', () => {
    const data = new FormData();
    data.set('names', '가, 나, 다\n라, 마, 가, 바');
    data.set('count', '7');
    assert.throws(() => pickNames(data), { field: 'count' });
    data.set('repeat', 'on');
    assert.equal(pickNames(data).value.split(', ').length, 7);
    data.set('count', '3');
    const groups = teams(data).rows.map((row) => row[1].split(', '));
    assert.deepEqual(
        groups.map((group) => group.length),
        [3, 2, 2],
    );
    assert.deepEqual(groups.flat().sort(), ['가', '가', '나', '다', '라', '마', '바']);
});

void test('완성형과 자모 조합으로 입력한 같은 이름은 추첨 후보 한 명으로 센다', () => {
    const data = new FormData();
    data.set('names', '가, ' + '가'.normalize('NFD'));
    data.set('count', '2');
    assert.throws(() => pickNames(data), { field: 'count' });
    data.set('repeat', 'on');
    assert.equal(pickNames(data).value, '가, 가');
});
