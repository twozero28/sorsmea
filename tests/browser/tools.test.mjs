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

void test('단위 맞바꾸기는 Enter와 Space 모두 이전 결과와 복사 버튼을 지운다', async (t) => {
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

void test('키보드로 상품을 삭제하면 최저가를 다시 계산해야 하고 같은 상품명도 구별된다', async (t) => {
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

void test('추첨 옵션 변경은 마우스와 키보드 모두 기존 결과를 무효화한다', async (t) => {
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

void test('랜덤 뽑기에서 중복 허용을 바꾸면 이전 입력 오류가 사라진다', async (t) => {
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

void test('전체 보기와 목록 복원은 새로고침 후에도 URL의 분류와 일치한다', async (t) => {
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

void test('다른 도구를 열고 뒤로 두 번 이동해도 원래 검색어와 초점을 복원한다', async (t) => {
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

void test('글자 확대 상태에서 목록 위치와 보관함 필터를 복원한다', async (t) => {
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

void test('모바일 홈 추천에서 학습을 열고 돌아와도 검색창이 최근 사용보다 먼저 나온다', async (t) => {
    const page = await open(t, '/');
    await link(page, '히라가나 연습하기').click();
    await page.waitForURL('/tools/japanese-kana');
    await link(page, '목록으로').click();
    await page.locator('#featured:focus').waitFor();
    const search = await page.getByRole('searchbox').boundingBox();
    const recent = await page.getByRole('region', { name: '최근 사용한 도구' }).boundingBox();
    assert.ok(search.y + search.height <= recent.y);
});

void test('모바일 날짜 계산기는 첫 화면에 결과가 보이고 큰 글씨에서는 탭과 버튼을 나눠 배치한다', async (t) => {
    const page = await open(t, '/tools/date-calculator');
    await page.evaluate(() => document.fonts.ready);
    const tabs = page.getByRole('tab');
    const rows = () => tabs.evaluateAll((items) => new Set(items.map((item) => item.getBoundingClientRect().top)).size);
    const top = async (name) => (await button(page, name).boundingBox()).y;
    assert.equal(await tabs.count(), 6);
    assert.equal(await rows(), 1);
    assert.equal(await top('계산하기'), await top('초기화'));
    const result = await page.getByRole('region', { name: '계산 결과' }).boundingBox();
    assert.ok(result.y < page.viewportSize().height);

    await button(page, '글자 크게').click();
    await button(page, '글자 크게').click();
    await page.waitForSelector('html[data-text-size="130"]');
    assert.equal(await rows(), 2);
    assert.ok((await top('계산하기')) < (await top('초기화')));
});

void test('모바일 기본 날짜 입력은 계산, 오류 초점, 오늘과 초기화를 지원한다', async (t) => {
    const page = await open(t, '/tools/date-calculator');
    const start = page.getByLabel('시작일', { exact: true });
    const end = page.getByLabel('종료일', { exact: true });
    assert.equal(await start.getAttribute('type'), 'date');
    assert.equal(await end.getAttribute('type'), 'date');
    const today = await start.inputValue();
    const initialEnd = await end.inputValue();
    await start.fill('2024-02-28');
    await end.fill('2024-03-01');
    await button(page, '계산하기').click();
    const result = page.getByRole('region', { name: '계산 결과' });
    await result.getByText('2일', { exact: true }).first().waitFor();

    await end.fill('');
    await result.getByText(/계산하기를 눌러 주세요/).waitFor();
    await button(page, '계산하기').click();
    assert.match(await page.getByRole('alert').innerText(), /연도, 월, 일을 모두 입력해 주세요/);
    await page.locator('input[name="end"]:focus').waitFor();
    await button(page, '오늘 (종료일)').click();
    assert.equal(await end.inputValue(), today);
    await button(page, '초기화').click();
    assert.equal(await start.inputValue(), today);
    assert.equal(await end.inputValue(), initialEnd);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: '달력 열기' }).first().click();
    await page.getByRole('dialog').waitFor();
});

void test('날짜 일부를 지우고 화면을 좁혀도 이전 값으로 계산하지 않는다', async (t) => {
    const page = await open(t, '/tools/date-calculator');
    await page.setViewportSize({ width: 1280, height: 800 });
    const end = page.getByRole('group', { name: '종료일', exact: true });
    const day = end.getByRole('spinbutton').last();
    // 일자가 두 자리면 첫 삭제 후에도 유효한 한 자리가 남는다.
    const digits = (await day.innerText()).trim().length;
    for (let i = 0; i < digits; i++) await day.press('Backspace');
    await day.locator('xpath=self::*[@data-placeholder]').waitFor();
    await page.getByText(/계산하기를 눌러 주세요/).waitFor();

    await page.setViewportSize({ width: 390, height: 800 });
    await page.locator('input[type="date"][name="start"]').waitFor();
    await button(page, '계산하기').click();
    assert.match(await page.getByRole('alert').innerText(), /연도, 월, 일을 모두 입력해 주세요/);
    await day.press('1');
    await day.press('2');
    await button(page, '계산하기').click();
    await page.locator('input[type="date"][name="end"]').waitFor();
    assert.match(await field(page, 'end').inputValue(), /-12$/);
});

void test('작은 화면에서 연도만 지운 뒤 화면을 넓혀도 월과 일을 이어서 편집한다', async (t) => {
    const page = await open(t, '/tools/date-calculator');
    const start = field(page, 'start');
    await start.fill('2024-02-28');
    await start.blur();
    await start.focus();
    // 운영체제마다 날짜의 첫 칸이 달라서, 어떤 값이 바뀌는지 확인해 연도로 이동한다.
    for (let i = 0; i < 3; i++) {
        await start.press('ArrowUp');
        const changed = await start.inputValue();
        await start.press('ArrowDown');
        if (changed === '2025-02-28') break;
        await start.press('ArrowRight');
    }
    assert.equal(await start.inputValue(), '2024-02-28');
    await start.press('Backspace');
    await page.setViewportSize({ width: 1000, height: 800 });
    await page.locator('[data-date-input="end"] [role="spinbutton"]').first().waitFor();
    assert.ok(await start.evaluate((el) => el === document.activeElement && el.validity.badInput));
    await start.pressSequentially('2020');
    assert.equal(await start.inputValue(), '2020-02-28');
    await start.blur();
    await page.locator('[data-date-input="start"] [role="spinbutton"]').first().waitFor();
    await page.setViewportSize({ width: 390, height: 800 });
    assert.equal(await start.inputValue(), '2020-02-28');
});

void test('도구의 목록과 보관 버튼이 이동할 때 같은 조작에 초점이 남는다', async (t) => {
    const page = await open(t, '/tools/timer');
    for (const control of [link(page, '목록으로'), button(page, '보관함에 저장')]) {
        await control.focus();
        for (const width of [801, 390]) {
            await page.setViewportSize({ width, height: 800 });
            await control.and(page.locator(':focus')).waitFor();
        }
    }
});

void test('머리글의 탭 순서가 화면 너비와 글자 크기에 맞춰 바뀐다', async (t) => {
    const page = await open(t, '/');
    const logo = link(page, 'Sorsmea 홈');
    const theme = page.getByLabel('화면 테마');
    const home = link(page, '홈');
    const focused = (locator) => locator.evaluate((el) => el === document.activeElement);
    await logo.press('Tab');
    assert.ok(await focused(theme));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('header nav + div').waitFor();
    await logo.press('Tab');
    assert.ok(await focused(home));
    await link(page, '재미').press('Tab');
    assert.ok(await focused(theme));

    const larger = button(page, '글자 크게');
    await larger.press('Enter');
    await page.waitForSelector('html[data-text-size="115"]');
    assert.ok(await focused(larger));
    await logo.press('Tab');
    assert.ok(await focused(theme));
});

void test('직접 연 도구의 목록 링크는 홈으로 이동한다', async (t) => {
    const page = await open(t, '/tools/timer');
    await link(page, '목록으로').click();
    await page.waitForURL('/');
    await page.getByRole('searchbox').waitFor();
});

void test('스페인어 평균 목록을 영어로 전환하고 숫자를 추가해도 기존 소수를 보존한다', async (t) => {
    const page = await open(t, '/es/tools/average-calculator');
    const numbers = field(page, 'numbers');
    await numbers.fill('1,5 2,5');
    await page.locator('header select').last().selectOption('en');
    await page.waitForSelector('html[lang=en]');
    assert.equal(await numbers.inputValue(), '1.5 2.5');
    await numbers.press('End');
    await numbers.pressSequentially(' 3');
    await page.locator('form button[type=submit]').click();
    await page.getByText('3 items', { exact: true }).waitFor();
    await page.getByText('2.333333333333', { exact: true }).waitFor();
    await page.locator('header select').last().selectOption('es');
    await page.waitForSelector('html[lang=es]');
    assert.equal(await numbers.inputValue(), '1,5 2,5 3');
    await page.locator('form button[type=button]').last().click();
    assert.equal(await numbers.inputValue(), '');
});

void test('계산 후 언어를 바꾸면 기존 금액을 새 언어로 표시한다', async (t) => {
    const page = await open(t, '/tools/split-bill');
    await field(page, 'total').fill('10,000');
    await field(page, 'people').fill('3');
    await page.locator('form button[type=submit]').click();
    await page.getByText('10,000원', { exact: true }).waitFor();
    await page.locator('header select').last().selectOption('en');
    await page.waitForSelector('html[lang=en]');
    await page.getByText('₩10,000', { exact: true }).waitFor();
    await page.locator('header select').last().selectOption('es');
    await page.waitForSelector('html[lang=es]');
    assert.equal(await field(page, 'total').inputValue(), '10.000');
    await page.locator('form button[type=submit]').click();
    await page.getByText('10.000 KRW', { exact: true }).waitFor();
});

void test('목록으로 돌아갈 때 도구에서 바꾼 언어와 기존 분류·검색어를 함께 유지한다', async (t) => {
    const page = await open(t, '/en?category=daily');
    const search = page.getByRole('searchbox');
    await search.fill('timer');
    await page.locator('#timer').click();
    await page.waitForURL('/en/tools/timer');
    await page.locator('header select').last().selectOption('es');
    await page.waitForSelector('html[lang=es]');
    await page.locator('[data-tool-action=back]:visible').click();
    await page.waitForURL('/es?category=daily');
    await page.waitForSelector('html[lang=es]');
    assert.equal(await search.inputValue(), 'timer');
    await page.locator('#timer:focus').waitFor();
    assert.equal(await page.locator('#timer').getAttribute('href'), '/es/tools/timer');
});

void test('브라우저의 국가 이름과 시간대 목록이 서버와 달라도 초기 화면을 유지한다', async (t) => {
    const page = await open(t, '/');
    await page.addInitScript(() => {
        // 서로 다른 ICU 자료를 쓰는 브라우저에서 렌더링을 재현한다.
        const supported = Intl.supportedValuesOf;
        Intl.supportedValuesOf = (key) => (key === 'timeZone' ? ['America/Toronto', 'Asia/Seoul'] : supported(key));
        Intl.DisplayNames = class extends Intl.DisplayNames {
            of(code) {
                return code === 'KR' ? 'Korea' : super.of(code);
            }
        };
    });
    await page.goto('/en/tools/age-calculator');
    await page.waitForSelector('html[data-text-size]');
    await page.locator('main summary').click();
    const select = page.locator('main details select').last();
    await select.selectOption('America/Toronto');
    assert.equal(await select.inputValue(), 'America/Toronto');
    assert.match(await page.locator('main summary').innerText(), /South Korea/);
});
