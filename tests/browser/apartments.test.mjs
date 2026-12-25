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
    count: 11,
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
        ...Array.from({ length: 9 }, (_, i) => ({ ...item, code: 'D' + i, name: '숲마을 ' + (i + 3), rank: i + 3 })),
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
    const destination = page.getByRole('heading', { name: '전국 1위 · 산책마을' });
    await destination.waitFor();
    const alignment = await destination.evaluate(async (heading) => {
        await document.fonts.ready;
        const top = (node) => {
            const range = document.createRange();
            range.selectNodeContents(node);
            return range.getClientRects()[0].top;
        };
        return Math.abs(top(heading.querySelector('strong').lastChild) - top(heading.lastChild));
    });
    assert.ok(alignment < 1, `전국 순위와 단지명 높이 차이 ${alignment}px`);
    for (const title of ['전국 1위 · 산책마을', '산책마을']) {
        const titleElement = page.getByRole('heading', { name: title, exact: true });
        const price =
            title === '산책마을'
                ? titleElement.locator('../..').locator('div').filter({ hasText: '6억' }).first()
                : titleElement.locator('+ div');
        assert.equal(await price.locator('strong').first().innerText(), '6억 8,000만 원');
        assert.match(await price.innerText(), /전용 84.9㎡ · 2026\.11\.18 매매 실거래/);
    }
    await page.getByText('매매 실거래 기록 미확인').waitFor();
    const rankLabel = (n) => page.locator('ol').getByText('전국 ' + n + '위', { exact: true });
    for (const n of [1, 2, 3, 4, 10, 11]) {
        assert.equal(await rankLabel(n).locator('svg').count(), n <= 3 ? 1 : 0);
    }
    const color = (label) => label.evaluate((element) => getComputedStyle(element).color);
    const colors = await Promise.all([1, 2, 3, 4, 10, 11].map((n) => color(rankLabel(n))));
    assert.equal(new Set(colors).size, 5);
    assert.equal(colors[3], colors[4]);
    assert.deepEqual(Object.keys(queries[0]).sort(), ['model', 'page', 'preferences']);
    assert.deepEqual(queries[0], queries[1]);
    assert.equal(queries[0].preferences.length, 6);
    for (const p of queries[0].preferences) assert.deepEqual(Object.keys(p).sort(), ['target', 'tolerance', 'weight']);
    assert.equal(new URL(page.url()).search, '');
    await page.getByRole('link', { name: '검색 조건 바꾸기' }).click();
    await page.locator('#apartment-search:focus').waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await page.getByLabel('아파트 이름 또는 주소').fill('여행');
    await button('필터').click();
    await page.getByRole('dialog', { name: '검색 필터' }).waitFor();
    await page.locator('select[name=region]').selectOption('대전광역시');
    await page.getByLabel('전용면적 최솟값').fill('9999.9999');
    await button('적용하기').click();
    await page.getByRole('alert').filter({ hasText: '9,999㎡' }).waitFor();
    assert.equal(queries.length, 2);
    await page.getByLabel('매매가 최댓값').fill('55000');
    await page.getByLabel('전용면적 최솟값').fill('84.5');
    await page.getByLabel('사용승인 최솟값').fill('2010');
    await button('적용하기').click();
    await page.getByText('전국 742위', { exact: true }).waitFor();
    assert.deepEqual(queries[2], {
        ...queries[0],
        query: '여행',
        region: '대전광역시',
        min_year: 2010,
        min_area: 84.5,
        max_price: 55000,
        revision: 4,
    });
    const match = page.locator('ol > li').filter({ has: page.getByRole('heading', { name: '여행마을' }) });
    assert.equal(await color(rankLabel(742)), colors[5]);
    const rank = await match.getByText('전국 742위', { exact: true }).boundingBox();
    const title = await match.getByRole('heading', { name: '여행마을' }).boundingBox();
    assert.ok(rank.y + rank.height <= title.y);
    assert.doesNotMatch(await match.innerText(), /결과 1위|전국 1위/);
    const range = page.locator('ol li strong').filter({ hasText: '5억 4,000만 원' });
    assert.deepEqual(await range.locator('span').allTextContents(), ['5억 4,000만 원', '~ 5억 5,000만 원']);
    await page.getByText(/2건.*1년 이상 경과/).waitFor();
    await page.getByText('주변 환경과 실거래 내역 보기').click();
    await button('전체 거래 내역 보기').click();
    await button('새 자료로 다시 계산하기').click();
    await page.getByText('전국 742위', { exact: true }).waitFor();
    const fresh = { ...queries[2] };
    delete fresh.revision;
    assert.deepEqual(queries[3], fresh);
    await button('필터 4').click();
    assert.equal(await page.getByLabel('매매가 최댓값').inputValue(), '55000');
    await page.getByLabel('매매가 최댓값').fill('1');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.locator('button:focus').filter({ hasText: '필터' }).waitFor();
    assert.equal(queries.length, 4);
    await page.getByText('주변 환경과 실거래 내역 보기').click();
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

void test('늦은 응답은 새 입력을 방해하지 않고 통신 장애는 같은 페이지, 자료 만료는 최신 첫 페이지로 복구한다', async (t) => {
    const browser = await chromium.launch({ channel: 'chrome' });
    t.after(() => browser.close());
    const page = await browser.newPage({ baseURL, locale: 'ko-KR', viewport: { width: 320, height: 740 } });
    page.setDefaultTimeout(5500);
    const calls = [];
    const pending = Promise.withResolvers();
    const release = Promise.withResolvers();
    await page.route('**/api/apartments/ranking', async (route) => {
        const payload = route.request().postDataJSON();
        calls.push(payload);
        if (calls.length === 2) {
            pending.resolve();
            await release.promise;
        }
        if (calls.length === 3) return route.abort();
        if (calls.length === 5) return route.fulfill({ status: 409 });
        return route.fulfill({
            json: { ...ranking, count: 21, offset: (payload.page - 1) * 20, revision: calls.length > 5 ? 6 : 4 },
        });
    });
    await page.goto('/tools/apartment-match');
    await page.waitForSelector('html[data-text-size]');
    const button = (name) => page.getByRole('button', { name, exact: true });
    await button('여행 시작하기').click();
    const choice = page.locator('main section button').first();
    while (await choice.count()) await choice.press('Enter');
    const input = page.getByLabel('아파트 이름 또는 주소');
    await input.fill('이전');
    await input.press('Enter');
    await pending.promise;
    await input.fill('새 검색어');
    release.resolve();
    await page.getByRole('heading', { name: '검색 결과 21곳' }).waitFor();
    await page.getByText('‘이전’ 검색 결과').waitFor();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await input.evaluate((element) => element === document.activeElement));
    assert.equal(await input.inputValue(), '새 검색어');
    await button('다음').click();
    await button('다시 시도하기').click();
    await page.getByText('2 / 2').waitFor();
    assert.equal(calls[2].query, '이전');
    assert.equal(calls[2].revision, 4);
    assert.equal(calls[2].page, 2);
    assert.deepEqual(calls[3], calls[2]);
    await button('이전').click();
    await button('다시 계산하기').click();
    await page.getByText('1 / 2').waitFor();
    assert.deepEqual(calls[5], { ...calls[0], query: '이전' });
    await button('필터').click();
    await page.getByRole('dialog').waitFor();
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '130%';
    });
    await page.addScriptTag({ path: createRequire(import.meta.url).resolve('axe-core/axe.min.js') });
    const issues = await page.evaluate(async () =>
        (
            await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })
        ).violations.map((v) => [v.id, v.nodes[0].target]),
    );
    assert.deepEqual(issues, []);
    assert.ok(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth));
});
