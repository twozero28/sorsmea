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

void test('실력 확인에서 첫 묶음을 다시 푼 뒤에도 다음 열 글자로 넘어간다', async (t) => {
    const page = await open(t);
    await button(page, '실력 확인').click();
    await page.getByLabel('유형').selectOption('읽기');
    await button(page, '퀴즈 시작').click();
    for (const action of ['다시 하기', '다음 10개']) {
        for (let i = 1; i <= 10; i++) {
            await button(page, '모르겠어요').click();
            await button(page, i === 10 ? '결과 보기' : '계속하기').click();
        }
        await button(page, action).click();
    }
    await button(page, '모르겠어요').waitFor();
});

void test('あ행에서 오답 직후 이어하기, 키보드 진행, 마지막 복습과 기록 초기화', async (t) => {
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

void test('자유 학습의 선택을 유지하고 저장이 차단돼도 연습할 수 있다', async (t) => {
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

void test('음성 실패를 채점하지 않고 문자 연습으로 전환한다', async (t) => {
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

void test('요청한 음성만 재생하고 재방문해도 진도가 남는다', async (t) => {
    const page = await open(t);
    const requests = [];
    page.on('request', (req) => {
        if (req.url().includes('/kana/v2/')) requests.push(req.url());
    });
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    await page.locator('summary').click();
    await page.getByRole('link', { name: 'VOICEVOX Nemo' }).waitFor();
    assert.equal(requests.length, 0);
    await button(page, '히라가나 あ행 시작').click();
    const audio = page.waitForResponse((r) => r.url().endsWith('.mp3') && r.ok());
    await button(page, 'あ 발음 듣기').click();
    await audio;
    assert.equal(requests.length, 1);
    await button(page, '다음 글자').click();
    await button(page, 'い 발음 듣기').waitFor();
    // 다른 탭과 쓰기를 조율하는 Web Lock 안에서 진도 저장이 끝난 다음 재방문한다.
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sorsmea.kana.v1') ?? '{}').resume?.index === 1);
    await page.reload();
    await button(page, '이어서 학습하기').click();
    await button(page, 'い 발음 듣기').waitFor();
});

void test('다른 탭에서 자유 퀴즈를 풀어도 커리큘럼의 이어하기와 오답을 보존한다', async (t) => {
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

void test('듣기 로딩 도중 화면을 가려도 돌아와서 다시 들을 수 있다', async (t) => {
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
