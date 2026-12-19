import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate } from '@internationalized/date';
import { birthday } from '../resources/js/date-calculator/birthday.ts';
import { businessDays } from '../resources/js/date-calculator/business.ts';
import { convertDate } from '../resources/js/date-calculator/lunar.ts';
import { workTime } from '../resources/js/tools/workTime.ts';
import { koreanAmount } from '../resources/js/tools/amount.ts';
import { settle } from '../resources/js/tools/settlement.ts';
import { timeLeft } from '../resources/js/tools/timers.ts';
import { characters } from '../resources/js/tools/characters.ts';
import { comparePrices } from '../resources/js/tools/calculators.ts';
import { ladder, trace } from '../resources/js/tools/ladder.ts';

function form(entries: Record<string, string>) {
    const data = new FormData();
    for (const [key, value] of Object.entries(entries)) data.set(key, value);
    return data;
}

void test('한국천문연구원 월별음양력의 연도별 표본과 윤달, 양 끝 날짜가 일치한다', () => {
    // https://astro.kasi.re.kr/kor/life/pageView/5 · 2026-12-20 조회, L은 윤달
    const samples = readFileSync(new URL('./fixtures/kasi-lunar.txt', import.meta.url), 'utf8')
        .trim()
        .split('\n');
    assert.equal(samples.length, 151);
    samples.forEach((line, i) => {
        const [date, expected] = line.split(' ');
        const [y, m, d] = date.split('-').map(Number);
        assert.equal(y, 1900 + i);
        const result = convertDate(y, m, d, false);
        assert.ok(result, date);
        assert.equal(
            [result.year, String(result.month).padStart(2, '0'), String(result.day).padStart(2, '0')].join('-') +
                (result.intercalation ? 'L' : ''),
            expected,
            date,
        );
    });
    assert.equal(convertDate(2025, 5, 1, true, true), null);
    assert.equal(convertDate(1899, 11, 30, true), null);
    assert.equal(convertDate(2050, 11, 19, true), null);
});

void test('1900~2050년 모든 양력 날짜는 음력 변환 후 평달과 윤달을 구분해 복원된다', () => {
    const date = new Date('1900-01-01T00:00:00Z');
    for (; date.getUTCFullYear() <= 2050; date.setUTCDate(date.getUTCDate() + 1)) {
        const y = date.getUTCFullYear(),
            m = date.getUTCMonth() + 1,
            d = date.getUTCDate();
        const moon = convertDate(y, m, d, false);
        assert.ok(moon, date.toISOString());
        const solar = convertDate(moon.year, moon.month, moon.day, true, moon.intercalation);
        assert.ok(solar && solar.year === y && solar.month === m && solar.day === d, date.toISOString());
    }
});

void test('공휴일과 토요일이 겹쳐도 중복 차감하지 않고 미수록 기간 전체를 평일로 계산한다', () => {
    const count = (from: string, to: string, include = true) => businessDays(parseDate(from), parseDate(to), include);
    assert.equal(count('2025-12-29', '2026-01-04').value, '4영업일');
    assert.equal(count('2026-06-06', '2026-06-06').value, '0영업일');
    assert.equal(count('2026-03-02', '2026-03-03').value, '1영업일');
    assert.equal(count('2026-03-03', '2026-03-03', false).value, '0영업일');
    assert.equal(count('2017-12-31', '2018-01-01', false).value, '0영업일');
    const missing = count('2027-12-27', '2028-01-02');
    assert.equal(missing.value, '5일');
    assert.match(missing.note!, /공휴일 미반영/);
});

void test('생일 전후 만 나이와 띠, 별자리 경계일을 구분한다', () => {
    const age = (reference: string, birth = '2000-05-10') => birthday(form({ birth, reference }));
    assert.equal(age('2026-05-09').value, '만 25세');
    assert.equal(age('2026-05-10').value, '만 26세');
    assert.equal(age('2026-05-09').rows[0][1], '26세');
    assert.equal(age('2026-05-09').rows[2][1], '용띠');
    assert.equal(age('2026-05-09', '2000-03-21').rows[3][1], '양자리');
    assert.equal(age('2025-02-28', '2000-02-29').value, '만 24세');
    assert.throws(() => age('1999-12-31'));
});

void test('자정 통과, 휴게시간, 24시간 초과 합산을 구분한다', () => {
    const data = form({ period: '0', start0: '22:00', end0: '06:00', break0: '30', next0: 'on' });
    assert.equal(workTime(data).value, '7시간 30분');
    data.set('break0', '481');
    assert.throws(() => workTime(data), { field: 'break0' });
    const hours = form({ period: '0', mode: '시간 합산', hours0: '7', minutes0: '30', hours1: '1', minutes1: '45' });
    hours.append('period', '1');
    assert.equal(workTime(hours).value, '9시간 15분');
    hours.set('hours0', '27');
    assert.equal(workTime(hours).value, '29시간 15분');
});

void test('한글 금액은 중간 자리와 큰 단위, 16자리 정밀도를 유지한다', () => {
    const read = (amount: string) => koreanAmount(form({ amount })).value;
    assert.equal(read('0'), '영원');
    assert.equal(read('123,456'), '십이만삼천사백오십육원');
    assert.equal(read('10000'), '일만원');
    assert.equal(read('100000000'), '일억원');
    assert.equal(read('9000000000000001'), '구천조일원');
    assert.throws(() => read('10000000000000000'));
});

void test('행사에 필요한 묶음 수, 배송비와 단위를 반영한다', () => {
    const data = form({
        group: '부피',
        product: '1',
        amount1: '500',
        unit1: 'mL',
        price1: '3000',
        pack1: '2',
        count1: '2',
        event1: '2+1',
        shipping1: '1500',
    });
    assert.match(comparePrices(data).rows[0][1], /^250원 .*7,500원/);
    data.set('count1', '1');
    assert.match(comparePrices(data).rows[0][1], /^450원/);
    data.set('event1', '1+1');
    assert.match(comparePrices(data).rows[0][1], /^225원/);
});

void test('다른 참석자와 결제자를 차수별로 정산하고 개인별로 상계한다', () => {
    const data = form({
        member0: '민지',
        member1: '준호',
        member2: '수아',
        amount0: '60000',
        payer0: '0',
        amount1: '30000',
        payer1: '1',
    });
    for (const i of ['0', '1', '2']) {
        data.append('member', i);
        data.set('present0-' + i, 'on');
        if (i !== '2') {
            data.append('round', i);
            data.set('present1-' + i, 'on');
        }
    }
    assert.deepEqual(settle(data).rows.slice(0, 2), [
        ['준호 → 민지', '5,000원'],
        ['수아 → 민지', '20,000원'],
    ]);
    data.set('member1', '민지');
    data.set('amount0', '10000');
    assert.deepEqual(settle(data).rows.slice(-5, -3), [
        ['2. 민지', '3,333원'],
        ['3. 수아', '3,333원'],
    ]);
    data.set('member2', '민지 (1)');
    assert.ok(settle(data).rows.some(([name]) => name.includes('3. 민지 (1)')));
    data.delete('present1-0');
    data.delete('present1-1');
    assert.throws(() => settle(data), { field: 'amount1' });
});

void test('여러 타이머의 종료와 일시정지 상태는 서로 독립적이다', () => {
    const timer = { id: 'a', title: '라면', sound: false, deadline: 180000, left: 180000 };
    assert.equal(timeLeft(timer, 240000), 0);
    assert.equal(timeLeft({ ...timer, deadline: 600000 }, 240000), 360000);
    assert.equal(timeLeft({ ...timer, deadline: null }, 240000), 180000);
});

void test('초과 부분을 나눌 때 한글과 결합 이모지를 분리하지 않는다', () => {
    assert.equal(characters('안녕 세상').progress(4, false).boundary, 4);
    const value = '가 👨‍👩‍👧‍👦나';
    assert.equal(value.slice(characters(value).progress(2, true).boundary), '나');
    assert.equal(characters('').progress(4, false).reading, 0);
});

void test('각 사다리 경로의 마지막 위치는 고유하고 전체 결과와 일치한다', () => {
    for (let size = 2; size <= 12; size++) {
        const rungs = ladder(size);
        const results = Array.from({ length: size }, (_, i) => trace(i, rungs));
        assert.equal(new Set(results.map((item) => item.index)).size, size);
        for (const item of results) assert.equal(item.points.at(-1)?.[0], item.index);
    }
});

void test('두 사람도 사다리 추첨 순서에 따라 양쪽 모두에 도착할 수 있다', () => {
    assert.equal(trace(0, ladder(2, [0, 1])).index, 0);
    assert.equal(trace(0, ladder(2, [1, 0])).index, 1);
});
