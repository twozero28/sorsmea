import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright-core';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
let browser;

before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function open(t, path) {
    const page = await browser.newPage({ baseURL, locale: 'ko-KR', viewport: { width: 390, height: 770 } });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    t.after(async () => {
        await page.close();
        assert.deepEqual(errors, []);
    });
    page.setDefaultTimeout(5000);
    const response = await page.goto(path);
    assert.equal(response.status(), 200);
    await page.waitForSelector('html[data-text-size]');
    return page;
}

const button = (page, name) => page.getByRole('button', { name, exact: true });
const link = (page, name) => page.getByRole('link', { name, exact: true });
const field = (page, name) => page.locator('[name="' + name + '"]');

async function expectPending(page) {
    await page.getByText(/입력한 뒤 .*눌러 주세요/).waitFor();
    assert.equal(await page.getByRole('button', { name: /결과 복사$/ }).count(), 0);
}

test('단위 맞바꾸기는 Enter와 Space 모두 이전 결과와 복사 버튼을 지운다', async (t) => {
    const page = await open(t, '/tools/unit-converter');
    await field(page, 'value').fill('2');
    for (const [key, result, from] of [
        ['Enter', '200 cm', 'cm'],
        ['Space', '0.02 m', 'm'],
    ]) {
        await button(page, '단위 변환하기').click();
        await page.getByText(result, { exact: true }).waitFor();
        await button(page, '변환 결과 복사').waitFor();
        await button(page, '단위 맞바꾸기').press(key);
        assert.equal(await field(page, 'from').inputValue(), from);
        await expectPending(page);
    }
});

test('키보드로 상품을 삭제하면 최저가를 다시 계산해야 하고 같은 상품명도 구별된다', async (t) => {
    const page = await open(t, '/tools/unit-price');
    await button(page, '상품 추가').press('Enter');
    for (const id of [1, 2, 3]) {
        await field(page, 'name' + id).fill('우유');
        await field(page, 'amount' + id).fill('100');
        await field(page, 'price' + id).fill(String((4 - id) * 1000));
    }
    const winner = page.getByRole('region', { name: '비교 결과' });
    await button(page, '단가 비교하기').click();
    assert.match(await winner.innerText(), /우유 \(상품 3\)\s*최저가 상품/);
    await button(page, '마지막 상품 삭제').press('Enter');
    assert.equal(await page.locator('fieldset').count(), 2);
    await expectPending(page);
    await button(page, '단가 비교하기').click();
    assert.match(await winner.innerText(), /우유 \(상품 2\)\s*최저가 상품/);
    assert.doesNotMatch(await winner.innerText(), /상품 3/);
    await button(page, '상품 추가').press('Space');
    await expectPending(page);
});

test('추첨 옵션 변경은 마우스와 키보드 모두 기존 결과를 무효화한다', async (t) => {
    const page = await open(t, '/tools/number-picker');
    await button(page, '숫자 뽑기').click();
    await button(page, '추첨 결과 복사').waitFor();
    await page.getByText('오름차순 정렬', { exact: true }).click();
    assert.ok(await field(page, 'sort').isChecked());
    await expectPending(page);
    await button(page, '숫자 뽑기').click();
    await button(page, '추첨 결과 복사').waitFor();
    await field(page, 'repeat').press('Space');
    assert.ok(await field(page, 'repeat').isChecked());
    await expectPending(page);
});

test('랜덤 뽑기에서 중복 허용을 바꾸면 이전 입력 오류가 사라진다', async (t) => {
    const page = await open(t, '/tools/random-picker');
    await field(page, 'names').fill('가, ' + '가'.normalize('NFD'));
    await field(page, 'count').fill('2');
    await button(page, '랜덤 뽑기').click();
    await page.getByRole('alert').waitFor();
    await page.getByText('중복 허용', { exact: true }).click();
    await page.getByRole('alert').waitFor({ state: 'hidden' });
    await button(page, '랜덤 뽑기').click();
    await page.getByText('가, 가', { exact: true }).waitFor();
});

test('전체 보기와 목록 복원은 새로고침 후에도 URL의 분류와 일치한다', async (t) => {
    const page = await open(t, '/?category=fun');
    const tools = page.locator('main li a');
    const funCount = await tools.count();
    await page.locator('#random-picker').click();
    await link(page, '목록으로').click();
    await page.waitForURL('/?category=fun');
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    assert.equal(await tools.count(), funCount);
    const search = page.getByRole('searchbox');
    await search.fill('숫자');
    await button(page, '전체 보기').click();
    await page.waitForURL('/');
    await page.locator('#timer').waitFor();
    const allCount = await tools.count();
    assert.ok(allCount > funCount);
    await page.goBack();
    await page.waitForURL('/?category=fun');
    await page.waitForFunction(() => document.querySelector('input[type=search]')?.value === '숫자');
    await page.goForward();
    await page.waitForURL('/');
    await page.locator('#timer').waitFor();
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    assert.equal(await tools.count(), allCount);
});

test('다른 도구를 열고 뒤로 두 번 이동해도 원래 검색어와 초점을 복원한다', async (t) => {
    const page = await open(t, '/?category=calculators');
    const search = page.getByRole('searchbox');
    await search.fill('할인');
    await page.locator('#discount-calculator').click();
    await page.waitForURL('/tools/discount-calculator');
    await link(page, '생활 도구').click();
    await search.fill('타이머');
    await page.locator('#timer').click();
    await page.waitForURL('/tools/timer');
    await page.goBack();
    await page.locator('#timer:focus').waitFor();
    await page.goBack();
    await page.waitForURL('/tools/discount-calculator');
    await link(page, '맨 위로').click();
    await link(page, '목록으로').click();
    await page.waitForURL('/?category=calculators');
    await page.locator('#discount-calculator:focus').waitFor();
    assert.equal(await search.inputValue(), '할인');
    assert.equal(await page.locator('main li a').count(), 1);
});

test('글자 확대 상태에서 목록 위치와 보관함 필터를 복원한다', async (t) => {
    const page = await open(t, '/');
    await button(page, '글자 크게').click();
    await button(page, '글자 크게').click();
    await page.waitForSelector('html[data-text-size="130"]');
    const last = page.locator('#number-picker');
    await last.scrollIntoViewIfNeeded();
    const top = await last.evaluate((node) => node.getBoundingClientRect().top);
    assert.ok(top >= 0);
    await last.click();
    await button(page, '보관함에 저장').click();
    await link(page, '목록으로').click();
    await page.locator('#number-picker:focus').waitFor();
    await page.waitForFunction(() => {
        const rect = document.activeElement.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= window.innerHeight;
    });
    await button(page, '보관함').click();
    await last.click();
    await link(page, '목록으로').click();
    await page.locator('#number-picker:focus').waitFor();
    assert.equal(await button(page, '보관함').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('main li a').count(), 1);
});

test('직접 연 도구의 목록 링크는 홈으로 이동한다', async (t) => {
    const page = await open(t, '/tools/timer');
    await link(page, '목록으로').click();
    await page.waitForURL('/');
    await page.getByRole('searchbox').waitFor();
});
