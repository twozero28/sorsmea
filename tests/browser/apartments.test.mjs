import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { chromium } from 'playwright-core';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
const latest = [54000, 55000].map((price) => ({ area: 84.5, date: '2021-10-05', price }));
const item = {
    code: 'A',
    name: '여행마을',
    address: '대전광역시 유성구',
    road: '여행길 1',
    year: 2012,
    location: [127.3, 36.3],
    rank: 742,
    score: 91.5,
    coverage: 85,
    facts: [150, null, 120, 45, 20, 1],
    fit: [97, null, 80, 65, 78, 89],
    latest,
};
const ranking = {
    revision: 4,
    date: '2026-12-01',
    ranked: 30000,
    sources: { regions: ['대전광역시'], total: 40000, priced: 1 },
    count: 1,
    offset: 0,
    pageSize: 20,
    items: [item],
};
const nationwide = {
    ...ranking,
    count: 2,
    items: [
        {
            ...item,
            code: 'B',
            rank: 1,
            name: '산책마을',
            latest: [
                { area: 84.9, date: '2026-11-18', price: 68000 },
                { area: 59, date: '2026-11-18', price: 41000 },
            ],
        },
        { ...item, code: 'C', rank: 2, name: '별빛마을', latest: [] },
    ],
};

void test('키보드로 여행을 마치고 연결 복구 후 답변 재입력 없이 전국 순위와 거래를 조회한다', async (t) => {
    const browser = await chromium.launch({ channel: 'chrome' });
    t.after(() => browser.close());
    const page = await browser.newPage({ baseURL, locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5500);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const queries = [];
    let revision = 4;
    await page.route('**/api/apartments/ranking', async (route) => {
        queries.push(route.request().postDataJSON());
        if (queries.length === 1) return route.abort();
        const data = queries.at(-1).query ? ranking : nationwide;
        await route.fulfill({ json: { ...data, revision } });
    });
    await page.route('**/api/apartments/4/A/sales', (route) => {
        revision = 6;
        return route.fulfill({ status: 409 });
    });
    await page.route('**/api/apartments/6/A/sales', (route) =>
        route.fulfill({ json: [...latest, { date: '2010-01-08', price: 30000, area: 84.5 }] }),
    );
    await page.goto('/tools/apartment-match');
    await page.waitForSelector('html[data-text-size]');
    const button = (name) => page.getByRole('button', { name, exact: true });
    await button('여행 시작하기').press('Enter');
    const choice = page.locator('main section button').first();
    const first = await choice.innerText();
    assert.ok(await choice.locator('svg').count());
    await choice.press('Enter');
    await button('이전으로').click();
    assert.equal(await choice.innerText(), first);
    let steps = 0;
    while (await choice.count()) {
        assert.equal(queries.length, 0);
        await choice.press('Enter');
        assert.ok(++steps <= 20);
    }
    assert.ok(steps >= 12);
    await button('다시 계산하기').click();
    await page.getByRole('heading', { name: '전국 1위 · 산책마을' }).waitFor();
    for (const title of ['전국 1위 · 산책마을', '산책마을']) {
        const price = page.getByRole('heading', { name: title, exact: true }).locator('+ div');
        assert.equal(await price.locator('strong').innerText(), '6억 8,000만 원');
        assert.match(await price.innerText(), /전용 84.9㎡ · 2026\.11\.18 매매 실거래/);
    }
    await page.getByText('매매 실거래 기록 미확인').waitFor();
    assert.deepEqual(Object.keys(queries[0]).sort(), ['model', 'page', 'preferences']);
    assert.deepEqual(queries[0], queries[1]);
    assert.equal(queries[0].preferences.length, 6);
    for (const p of queries[0].preferences) assert.deepEqual(Object.keys(p).sort(), ['target', 'tolerance', 'weight']);
    assert.equal(new URL(page.url()).search, '');
    await page.getByRole('link', { name: '검색 조건 바꾸기' }).click();
    await page.locator('#apartment-search:focus').waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await page.getByLabel('아파트 이름 또는 주소').fill('여행');
    await page.locator('select[name=region]').selectOption('대전광역시');
    await page.locator('form summary').click();
    await page.getByLabel('매매가 최댓값').fill('55000');
    await page.getByLabel('전용면적 최솟값').fill('84.5');
    await page.getByLabel('사용승인 최솟값').fill('2010');
    await button('검색하기').click();
    await page.getByText('결과 1위 · 전국 742위').waitFor();
    assert.deepEqual(queries[2], {
        ...queries[0],
        query: '여행',
        region: '대전광역시',
        min_year: 2010,
        min_area: 84.5,
        max_price: 55000,
        revision: 4,
    });
    const range = page.getByRole('heading', { name: '여행마을' }).locator('+ div strong');
    assert.deepEqual(await range.locator('span').allTextContents(), ['5억 4,000만 원', '~ 5억 5,000만 원']);
    await page.getByText(/2건.*1년 이상 경과/).waitFor();
    await page.getByText('주변 환경과 거래 내역').click();
    await button('전체 거래 내역 보기').click();
    await button('새 자료로 다시 계산하기').click();
    await page.getByText('결과 1위 · 전국 742위').waitFor();
    const fresh = { ...queries[2] };
    delete fresh.revision;
    assert.deepEqual(queries[3], fresh);
    assert.equal(await page.getByLabel('매매가 최댓값').inputValue(), '55000');
    await page.getByText('주변 환경과 거래 내역').click();
    await button('전체 거래 내역 보기').click();
    await page.getByText(/2010-01-08/).waitFor();
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
    for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 820 });
        assert.equal(
            await page.evaluate(async () => {
                document.documentElement.style.fontSize = '130%';
                await document.fonts.ready;
                return document.documentElement.scrollWidth > innerWidth;
            }),
            false,
        );
    }
    const issues = await page.evaluate(async () =>
        (
            await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })
        ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    assert.deepEqual(issues, []);
    await button('초기화').click();
    await page.getByRole('heading', { name: '전국 1위 · 산책마을' }).waitFor();
    assert.deepEqual(queries[4], { ...queries[0], revision: 6 });
    await button('마지막 답 바꾸기').click();
    assert.ok(await choice.isVisible());
    assert.deepEqual(errors, []);
});
