import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test, before, after } from 'node:test';
import { chromium } from 'playwright-core';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
const path = '/tools/japanese-kana';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
let browser;
before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

const button = (page, name) => page.getByRole('button', { name, exact: true });
async function open(t, blocked = false) {
    const context = await browser.newContext({ baseURL, locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (e) => errors.push(e.message)));
    t.after(async () => {
        await context.close();
        assert.deepEqual(errors, []);
    });
    if (blocked)
        await context.addInitScript(() => {
            Storage.prototype.setItem = () => {
                throw new Error('저장 차단');
            };
        });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    await page.goto(path);
    await page.waitForSelector('html[data-text-size]');
    return page;
}

async function inspect(page) {
    await page.addScriptTag({ path: axe });
    for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(() => {
            const root = document.documentElement;
            const original = root.style.fontSize;
            const size = root.dataset.textSize;
            const issues = [];
            for (const percent of [100, 115, 130, 200]) {
                root.style.fontSize = percent + '%';
                root.dataset.textSize = String(percent);
                if (root.scrollWidth > root.clientWidth) issues.push(percent);
            }
            root.style.fontSize = original;
            root.dataset.textSize = size;
            return issues;
        });
        assert.deepEqual(overflow, [], '화면 너비 ' + width);
    }
    const issues = await page.evaluate(async () => {
        const result = await window.axe.run({
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
        });
        return result.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
    });
    assert.deepEqual(issues, []);
}

test('あ행에서 오답 직후 이어하기, 키보드 진행, 마지막 복습과 기록 초기화', async (t) => {
    const page = await open(t);
    await button(page, '소리 없이 연습').click();
    await button(page, '히라가나 あ행 시작').press('Enter');
    await button(page, '다음 글자').press('Enter');
    await button(page, '퀴즈 시작').press('Enter');
    await button(page, '모르겠어요').press('Enter');
    await button(page, '계속하기').waitFor();
    await page.reload();
    await button(page, '이어서 학습하기').click();
    await page.getByText('다시 확인해 보세요.').waitFor();
    await inspect(page);
    for (let i = 0; i < 45; i++) {
        if (await button(page, '결과 보기').isVisible()) break;
        const control = page.getByRole('button', { name: /^(계속하기|퀴즈 시작|모르겠어요)$/ });
        await control.press('Enter');
    }
    await button(page, '결과 보기').click();
    await page.getByText('정답 0 / 14').waitFor();
    await inspect(page);
    await button(page, '학습 홈').click();
    await page.getByText('복습할 글자 · 5개').waitFor();
    await page.locator('summary').click();
    await button(page, '학습 기록 초기화').click();
    await button(page, '모두 지우기').click();
    await button(page, '히라가나 あ행 시작').waitFor();
});

test('자유 학습의 선택을 유지하고 저장이 차단돼도 연습할 수 있다', async (t) => {
    const page = await open(t, true);
    await button(page, '헷갈리는 글자').click();
    await button(page, 'シ · ツ').waitFor();
    await button(page, 'ツ 듣기').waitFor();
    await inspect(page);
    await button(page, '깜빡이').click();
    await button(page, '읽기 확인').click();
    await page.getByText('시 · shi').waitFor();
    await button(page, '깜빡이 종료').click();
    await page.getByText('2개 선택').waitFor();
    await button(page, '퀴즈 시작').click();
    await button(page, '모르겠어요').click();
    await page.getByText(/지금 화면에서만/).waitFor();
    await button(page, '선택으로 돌아가기').click();
    await button(page, '촉음').click();
    await button(page, '과정으로').click();
    await button(page, '촉음 읽기 배우기').click();
    await button(page, '2번째 박자 ッ').click();
    await page.getByText(/맞아요. 2번째/).waitFor();
});

test('음성 실패를 채점하지 않고 문자 연습으로 전환한다', async (t) => {
    const page = await open(t);
    await page.route('**/kana/v2/*.mp3', (route) => route.abort());
    await button(page, '헷갈리는 글자').click();
    await page.getByLabel('유형').selectOption('듣기');
    await button(page, '퀴즈 시작').click();
    await button(page, '문제 듣기').click();
    await button(page, '문자 연습으로 전환').click();
    await page.getByText('어떻게 읽을까요?').waitFor();
    await page.getByText('문제 1 / 2').waitFor();
    assert.equal(await button(page, '모르겠어요').isEnabled(), true);
});

test('저장한 발음은 오프라인에서 재생되고 학습 기록과 따로 삭제된다', async (t) => {
    const page = await open(t);
    if (await page.locator('script[src*="@vite/client"]').count()) {
        t.skip('운영 빌드 전용');
        return;
    }
    await page.getByText('오프라인 준비 완료').waitFor({ timeout: 45000 });
    await page.evaluate(async () => {
        await caches.open('sorsmea-kana-v1');
    });
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    await page.locator('summary').click();
    await page.getByRole('link', { name: 'VOICEVOX Nemo' }).waitFor();
    await button(page, '오프라인 발음 받기').click();
    await page.getByText('발음 저장 완료').waitFor({ timeout: 90000 });
    await page.context().setOffline(true);
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    await button(page, '헷갈리는 글자').click();
    await page.getByLabel('유형').selectOption('듣기');
    await button(page, '퀴즈 시작').click();
    await button(page, '문제 듣기').click();
    await button(page, '다시 듣기').waitFor();
    await button(page, '모르겠어요').click();
    await button(page, '선택으로 돌아가기').click();
    await page.locator('summary').click();
    await button(page, '저장한 발음 삭제').click();
    await page.getByText('0 / 147개 저장').waitFor();
    await button(page, '학습 홈').click();
    await button(page, '오답 복습하기').waitFor();
});

test('이전 발음은 자동으로 갱신하고, 실패하면 새 발음을 모두 받은 뒤에만 이전 저장본을 지운다', async (t) => {
    const page = await open(t);
    await page.evaluate(async () => {
        const cache = await caches.open('sorsmea-kana-v1');
        await cache.put('/kana/v1/i.mp3', new Response('이전 발음'));
    });
    await page.route('**/kana/v2/i.mp3', (route) => route.abort(), { times: 1 });
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    await page.locator('summary').click();
    await page.getByText(/저장 공간과 연결/).waitFor({ timeout: 30000 });
    assert.equal(await page.evaluate(() => caches.has('sorsmea-kana-v1')), true);
    await button(page, '이어서 받기').click();
    await page.getByText('발음 저장 완료').waitFor({ timeout: 90000 });
    await page.waitForFunction(async () => !(await caches.has('sorsmea-kana-v1')));
    const saved = await page.evaluate(async () => {
        const cache = await caches.open('sorsmea-kana-v2');
        const response = await cache.match('/kana/v2/i.mp3');
        return [(await cache.keys()).length, response?.headers.get('content-type')];
    });
    assert.equal(saved[0], 147);
    assert.match(saved[1], /^audio\//);
});

test('다른 탭에서 자유 퀴즈를 풀어도 커리큘럼의 이어하기와 오답을 보존한다', async (t) => {
    const first = await open(t);
    const other = await first.context().newPage();
    await other.goto(path);
    await other.waitForSelector('html[data-text-size]');
    await button(first, '히라가나 あ행 시작').click();
    await button(first, '다음 글자').click();
    await button(other, '헷갈리는 글자').click();
    await button(other, '퀴즈 시작').click();
    await button(other, '모르겠어요').click();
    await button(first, '학습 홈').click();
    await button(first, '오답 복습하기').waitFor();
    await button(first, '이어서 학습하기').click();
    await button(first, 'い 발음 듣기').waitFor();
});

test('듣기 로딩 도중 화면을 가려도 돌아와서 다시 들을 수 있다', async (t) => {
    const page = await open(t);
    let release;
    const delayed = new Promise((resolve) => {
        release = resolve;
    });
    await page.route(
        '**/kana/v2/*.mp3',
        async (route) => {
            await delayed;
            await route.continue();
        },
        { times: 1 },
    );
    await button(page, '헷갈리는 글자').click();
    await page.getByLabel('유형').selectOption('듣기');
    await button(page, '퀴즈 시작').click();
    const request = page.waitForRequest('**/kana/v2/*.mp3');
    await button(page, '문제 듣기').click();
    await request;
    await page.evaluate(() => {
        Object.defineProperty(document, 'hidden', { value: true, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        delete document.hidden;
        document.dispatchEvent(new Event('visibilitychange'));
    });
    release();
    await button(page, '문제 듣기').click();
    await button(page, '다시 듣기').waitFor();
});
