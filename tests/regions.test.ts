import assert from 'node:assert/strict';
import test from 'node:test';
import { fromDate, parseDate, toCalendarDate } from '@internationalized/date';
import { businessDays } from '../resources/js/date-calculator/business.ts';
import { lunarResult } from '../resources/js/date-calculator/lunar.ts';
import { translate } from '../resources/js/i18n/translate.ts';
import { splitBill, discount } from '../resources/js/tools/calculators.ts';
import { zone, validRegion, countries } from '../resources/js/regions/countries.ts';
import { normalize } from '../resources/js/regions/amount.ts';
import { localized } from '../resources/js/i18n/languages.ts';

void test('주소를 바꿔도 도구와 분류를 유지한다', () => {
    assert.equal(localized('/?category=fun', 'en'), '/en?category=fun');
    assert.equal(localized('/zh?category=fun', 'ko'), '/?category=fun');
    assert.equal(localized('/en/tools/d-day', 'zh-Hans'), '/zh/tools/d-day');
});
void test('캐나다 광역 지역에 따라 겨울과 여름 자정의 기준일이 다르다', () => {
    const date = (id: string, instant: string) => toCalendarDate(fromDate(new Date(instant), zone(id))).toString();
    const winter = '2026-01-01T04:30:00Z';
    const summer = '2026-06-01T03:30:00Z';
    assert.equal(date('CA-PE', winter), '2026-01-01');
    assert.equal(date('CA-QC', winter), '2025-12-31');
    assert.equal(date('CA-PE', summer), '2026-06-01');
    assert.equal(date('CA-QC', summer), '2026-05-31');
    assert.equal(date('CA-QC', '2026-06-01T04:00:00Z'), '2026-06-01');
});

void test('음력 2월 30일을 양력 3월로 넘기지 않고 두 변환 방향 모두 같은 날을 표시한다', () => {
    function convert(mode: string, year: number, month: number, day: number, leap = false) {
        const data = new FormData();
        for (const [key, value] of Object.entries({ mode, year, month, day })) data.set(key, String(value));
        if (leap) data.set('leap', 'on');
        return lunarResult(data);
    }
    const moon = convert('양력 → 음력', 2024, 4, 8);
    const solar = convert('음력 → 양력', 2024, 2, 30);
    assert.equal(moon.value, '2024년 2월 30일');
    assert.equal(solar.value, '2024년 4월 8일');
    for (const [lang, expected] of [
        ['ko', '2024년 2월 30일'],
        ['en', 'Feb 30, 2024'],
        ['ja', '2024/02/30'],
        ['zh-Hans', '2024年2月30日'],
        ['es', '30 feb 2024'],
    ] as const) {
        assert.equal(translate(lang, moon.value), expected);
        assert.equal(translate(lang, solar.rows[0][1]), expected);
    }
    assert.equal(convert('음력 → 양력', 2025, 6, 1, true).value, '2025년 7월 25일');
    assert.equal(convert('양력 → 음력', 2025, 7, 25).label, '음력 · 윤달');
});

void test('광역 휴일과 주말 대체 근무를 반영하고 미지원 연도는 모두 평일로 센다', () => {
    const count = (id: string, date: string) => businessDays(parseDate(date), parseDate(date), true, id).value;
    for (const id of countries) {
        assert.ok(validRegion(id));
        assert.ok(zone(id));
        assert.match(count(id, '2026-06-01'), /영업일/);
    }
    assert.equal(zone('US-CA'), 'America/Los_Angeles');
    assert.equal(zone('ES-CN'), 'Atlantic/Canary');
    assert.equal(count('GB-ENG', '2026-08-03'), '1영업일');
    assert.equal(count('GB-SCT', '2026-08-03'), '0영업일');
    assert.equal(count('CN', '2026-02-14'), '1영업일');
    assert.equal(count('CN', '2026-02-16'), '0영업일');
    const fallback = businessDays(parseDate('2017-12-29'), parseDate('2018-01-01'), true, 'US');
    assert.equal(fallback.value, '2일');
    assert.match(fallback.note!, /2017/);
    const mixed = businessDays(parseDate('2016-10-01'), parseDate('2029-01-01'), true, 'US');
    assert.match(mixed.note!, /2016–2017, 2028–2029/);
});

void test('공표 후 바뀐 임시 휴일과 주말 근무일, 지역 정정 공고를 반영한다', async () => {
    const day = (region: string, date: string) => businessDays(parseDate(date), parseDate(date), true, region).value;
    for (const date of [
        '2020-08-17',
        '2023-10-02',
        '2024-10-01',
        '2025-01-27',
        '2025-06-03',
        '2026-05-01',
        '2026-07-17',
        '2027-07-19',
    ]) {
        assert.equal(day('KR', date), '0영업일', date);
    }
    assert.equal(day('KR', '2025-07-17'), '1영업일');
    assert.equal(day('CN', '2019-04-28'), '1영업일');
    assert.equal(day('CN', '2019-05-02'), '0영업일');
    assert.equal(day('CN', '2020-01-31'), '0영업일');
    assert.equal(day('CN', '2020-02-01'), '0영업일');
    assert.equal(day('CN', '2027-02-14'), '1영업일');
    assert.equal(day('GB', '2020-05-04'), '1영업일');
    assert.equal(day('GB', '2020-05-08'), '0영업일');

    // 주말과 겹친 휴일의 누락은 영업일 수만으로 확인할 수 없다.
    const { default: calendar } = await import('../resources/data/calendar.json', { with: { type: 'json' } });
    assert.ok(calendar.days['ES-CN'][2018].includes('2018-12-08'));
    assert.ok(calendar.days.ES[2018].includes('2018-12-08'));
    assert.ok(calendar.days.MX[2018].includes('2018-07-01'));
    assert.ok(calendar.days.MX[2021].includes('2021-06-06'));
    assert.ok(calendar.days.MX[2024].includes('2024-06-02'));
    assert.ok(calendar.days.MX[2027].includes('2027-06-06'));
    assert.ok(!calendar.days.MX[2025].includes('2025-06-01'));
});

void test('화폐 최소 단위로 나머지를 배분하고 스페인어 소수점을 처리한다', () => {
    const data = new FormData();
    data.set('_currency', 'USD');
    data.set('_lang', 'en');
    data.set('total', '10.00');
    data.set('people', '3');
    assert.deepEqual(
        splitBill(data).rows.map(([, v]) => v),
        ['$3.34', '$3.33', '$10.00'],
    );
    data.set('price', normalize('1.500,50', 'es'));
    data.set('rate', '50');
    assert.equal(discount(data).value, '$750.25');
    data.set('_currency', 'JPY');
    assert.throws(() => discount(data));
});

void test('광역 달력마다 10년치 날짜와 유효한 시간대를 제공한다', async () => {
    const { divisions } = await import('../resources/js/regions/countries.ts');
    const { default: calendar } = await import('../resources/data/calendar.json', { with: { type: 'json' } });
    const records: Record<string, Record<number, string[]>> = calendar.days;
    let n = 0;
    for (const [country, areas] of Object.entries(divisions)) {
        for (const area of Object.keys(areas)) {
            const id = country + '-' + area;
            assert.ok(validRegion(id));
            new Intl.DateTimeFormat('en', { timeZone: zone(id) });
            for (let year = 2018; year <= 2027; year++) {
                const days = records[id][year];
                assert.ok(days.length, id + ' ' + year);
                assert.equal(new Set(days).size, days.length);
                for (const day of days) assert.equal(parseDate(day).year, year);
            }
            n++;
        }
    }
    assert.equal(n, 87);
});

void test('연방·광역 달력의 서로 다른 휴무 기준과 대체일을 섞지 않는다', () => {
    const day = (region: string, date: string) => businessDays(parseDate(date), parseDate(date), true, region).value;
    for (const [closed, open, date] of [
        ['US', 'US-CA', '2026-07-03'],
        ['US', 'US-CA', '2026-06-19'],
        ['US-CA', 'US', '2026-11-27'],
        ['CA', 'CA-ON', '2024-09-30'],
        ['CA-BC', 'CA-ON', '2026-09-30'],
        ['ES-CT', 'ES-MD', '2026-04-06'],
        ['ES-MD', 'ES-CT', '2026-04-02'],
        ['GB-ENG', 'GB', '2026-04-06'],
    ]) {
        assert.equal(day(closed, date), '0영업일', closed + ' ' + date);
        assert.equal(day(open, date), '1영업일', open + ' ' + date);
    }
    assert.equal(day('CA', '2021-12-28'), '0영업일');
    assert.equal(day('US', '2023-11-10'), '0영업일');
    assert.equal(day('US', '2018-11-12'), '0영업일');
    assert.equal(day('CA-ON', '2026-04-06'), '1영업일');
    assert.equal(day('MX', '2024-10-01'), '0영업일');
    assert.equal(day('JP', '2026-09-22'), '0영업일');
});

void test('캐나다 광역 달력에서 지역 휴일의 시행 연도와 관공서 전용 휴무를 구분한다', () => {
    const day = (region: string, date: string) => businessDays(parseDate(date), parseDate(date), true, region).value;
    for (const id of ['CA-BC', 'CA-MB', 'CA-NT', 'CA-NU', 'CA-PE', 'CA-YT']) {
        assert.equal(day(id, '2021-09-30'), '1영업일', id);
        assert.equal(day(id, '2022-09-30'), ['CA-NT', 'CA-NU', 'CA-PE'].includes(id) ? '0영업일' : '1영업일', id);
        assert.equal(day(id, '2024-09-30'), '0영업일', id);
    }
    for (const id of ['CA-NT', 'CA-YT']) assert.equal(day(id, '2026-04-06'), '1영업일', id);
    assert.equal(day('CA-NT', '2025-12-26'), '1영업일');
    assert.equal(day('CA-NU', '2019-07-09'), '1영업일');
    assert.equal(day('CA-NU', '2020-07-09'), '0영업일');
    assert.equal(day('CA-PE', '2022-09-19'), '0영업일');
    assert.equal(day('CA-PE', '2026-08-21'), '1영업일');
});

void test('미국 주별 대체일과 연도별 주청 휴무를 연방 달력과 구별한다', () => {
    for (const [closed, open, date] of [
        ['US-AZ', 'US-WI', '2023-11-10'],
        ['US-WA', 'US-CT', '2022-06-20'],
        ['US-CT', 'US-RI', '2023-06-19'],
        ['US-RI', 'US-AK', '2024-06-19'],
        ['US-WA', 'US', '2026-11-27'],
        ['US', 'US-AZ', '2026-06-19'],
        ['US-UT', 'US', '2026-06-15'],
        ['US-UT', 'US-RI', '2027-06-18'],
        ['US-RI', 'US-UT', '2027-06-21'],
        ['US-NJ', 'US', '2024-06-21'],
        ['US', 'US-TX', '2026-07-03'],
        ['US-RI', 'US', '2026-07-06'],
        ['US-MI', 'US', '2026-11-03'],
        ['US-SC', 'US', '2027-12-28'],
    ]) {
        const day = parseDate(date);
        assert.equal(businessDays(day, day, true, closed).value, '0영업일', closed + ' ' + date);
        assert.equal(businessDays(day, day, true, open).value, '1영업일', open + ' ' + date);
    }
});

void test('캐나다의 날과 광역별 일요일 휴무의 대체일을 중복 없이 반영한다', async () => {
    const { divisions } = await import('../resources/js/regions/countries.ts');
    const day = (id: string, date: string) => businessDays(parseDate(date), parseDate(date), true, id).value;
    for (const code of Object.keys(divisions.CA)) {
        assert.equal(day('CA-' + code, '2018-07-02'), '0영업일', code);
        assert.equal(day('CA-' + code, '2018-07-03'), '1영업일', code);
    }
    assert.equal(day('CA-QC', '2018-06-25'), '0영업일');
    assert.equal(day('CA-SK', '2022-12-26'), '0영업일');
    assert.equal(day('CA-YT', '2023-10-02'), '0영업일');
    assert.equal(day('CA-AB', '2023-10-02'), '1영업일');
});

void test('번역한 단가와 정산, 단위 변환 결과에 한국어 접미사가 섞이지 않는다', () => {
    for (const lang of ['en', 'ja', 'zh-Hans', 'es'] as const) {
        for (const key of [
            '2명 · 1인당',
            '3개 추첨',
            '1팀 (3명)',
            '100mL당 가격',
            '1개당 가격',
            '3차',
            '구간 2',
            '1,000일째 되는 날',
            '1 피트',
            '2 섭씨(°C)',
            '$2.35 · 3묶음(1묶음 증정) · 총 $7.05',
        ]) {
            assert.doesNotMatch(translate(lang, key), /[가-힣]|\{\d+\}/, lang + ' ' + key);
        }
    }
    assert.equal(translate('es', '1,500.75 kg'), '1.500,75 kg');
});

void test('카탈로그의 모든 항목에 네 가지 번역을 제공한다', async () => {
    const { default: entries } = await import('../resources/locales/ui.json', { with: { type: 'json' } });
    for (const [key, translations] of Object.entries(entries)) {
        assert.equal(translations.length, 4, key);
        for (const copy of translations) assert.ok(copy.trim(), key);
    }
});

void test('일본어와 중국어의 전체 날짜는 서버와 브라우저의 요일 구분을 통일한다', () => {
    assert.equal(translate('ja', '2027년 1월 2일 토요일'), '2027年1月2日 土曜日');
    assert.equal(translate('zh-Hans', '2027년 1월 2일 토요일'), '2027年1月2日 星期六');
    assert.equal(translate('en', '2027. 1. 2. ~ 2027. 1. 3.'), 'Jan 2, 2027 ~ Jan 3, 2027');
    assert.equal(translate('en', '1주 1일'), '1 week 1 day');
    assert.equal(translate('es', '1영업일'), '1 día laborable');
    assert.equal(translate('es', '0부터 99,999까지 정수로 입력해 주세요.'), 'Entero · 0 – 99.999');
    assert.equal(translate('en', '1부터 99,999 사이의 정수를 입력해 주세요.'), 'Whole number · 1 – 99,999');
});
