import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import jsQR from 'jsqr';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
let browser;
before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function open(t, path = '/') {
    const context = await browser.newContext({ baseURL, locale: 'ko-KR', viewport: { width: 390, height: 844 } });
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
    context.setDefaultTimeout(6000);
    t.after(async () => {
        await context.close();
        assert.deepEqual(errors, []);
    });
    const page = await context.newPage();
    await page.goto(path);
    await page.waitForSelector('html[data-text-size]');
    if (await page.locator('script[src*="@vite/client"]').count()) {
        t.skip('오프라인 검사는 운영용 빌드에서 실행합니다.');
        return;
    }
    await page.getByText('오프라인 준비 완료').waitFor({ timeout: 45000 });
    await context.setOffline(true);
    return page;
}

const field = (page, name) => page.locator('[name="' + name + '"]');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const fill = async (page, values) => {
    for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
};
async function visit(page, slug) {
    const response = await page.goto('/tools/' + slug);
    assert.equal(response.fromServiceWorker(), true, slug);
    await page.waitForSelector('html[data-text-size]');
    assert.equal(await page.locator('main h1').count(), 1, slug);
}

const cases = [
    ['discount-calculator', { price: '25000', rate: '20' }, '할인가 계산하기', '20,000원'],
    ['percent-calculator', { a: '100', b: '10' }, '퍼센트 계산하기', '10'],
    ['average-calculator', { numbers: '1,2,3' }, '평균 계산하기', '2'],
    ['unit-converter', { value: '2' }, '단위 변환하기', '200 cm'],
    ['number-picker', {}, '숫자 뽑기'],
    ['random-picker', { names: '사과' }, '랜덤 뽑기', '사과'],
    ['team-generator', { names: '가,나,다,라' }, '팀 나누기'],
    ['korean-amount', { amount: '123456' }, '한글로 바꾸기', '십이만삼천사백오십육원'],
    ['time-calculator', { break0: '30' }, '시간 계산하기', '8시간 30분'],
    ['lunar-calendar', { year: '2025', month: '7', day: '25' }, '날짜 변환하기', '2025년 6월 1일'],
    ['age-calculator', { birth: '2000-05-10', reference: '2026-05-09' }, '나이와 띠 확인하기', '만 25세'],
    ['unit-price', { price1: '1500', amount1: '100', price2: '1000', amount2: '100' }, '단가 비교하기', '상품 2'],
];

test('홈만 방문한 뒤 오프라인에서 계산과 추첨 12종을 실행하고 이미지를 저장한다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
    assert.equal(await page.locator('main li a').count(), 22);
    for (const [slug, values, action, expected] of cases) {
        await t.test(slug, async () => {
            await visit(page, slug);
            await fill(page, values);
            await button(page, action).click();
            const result = page.locator('main section').filter({ has: button(page, '이미지 공유·저장') });
            await result.waitFor();
            if (expected) assert.ok((await result.innerText()).includes(expected), await result.innerText());
            if (slug === 'discount-calculator') {
                const file = await download(page, '이미지 공유·저장');
                assert.equal(file.readUInt32BE(16), 1080);
                await field(page, 'price').fill('60');
                assert.equal(await button(page, '이미지 공유·저장').count(), 0);
            }
        });
    }
});

test('첫 도구에서 홈으로 돌아와 영업일, 글자 수, 차수별 정산, 사다리와 스톱워치를 쓴다', async (t) => {
    const page = await open(t, '/tools/character-counter');
    if (!page) return;
    await page.reload();
    await page.waitForSelector('html[data-text-size]');
    await fill(page, { target: '4', content: '안녕 세상' });
    assert.equal(await page.locator('mark').innerText(), '상');
    await page.getByRole('link', { name: '목록으로' }).click();
    await page.locator('#date-calculator').click();
    await page.getByRole('tab', { name: '영업일' }).click();
    await page
        .getByRole('tabpanel')
        .getByRole('region', { name: '계산 결과' })
        .getByText(/^[0-9,]+(영업)?일$/)
        .first()
        .waitFor();
    await page
        .getByRole('tabpanel')
        .filter({ visible: true })
        .getByText(/공휴일/)
        .first()
        .waitFor();
    await visit(page, 'split-bill');
    await field(page, 'mode').selectOption('차수별 통합 정산');
    await fill(page, { member0: '민지', member1: '준호', member2: '수아', amount0: '60000', amount1: '30000' });
    await field(page, 'payer1').selectOption('1');
    await field(page, 'present1-2').press('Space');
    await button(page, '송금액 계산하기').click();
    const result = page.getByRole('region', { name: '계산 결과' });
    assert.match(await result.innerText(), /준호 → 민지\s*5,000원\s*수아 → 민지\s*20,000원/);
    await visit(page, 'ladder');
    await fill(page, { names: '봄,여름,가을', prizes: '1,2,3' });
    await button(page, '사다리 만들기').click();
    await button(page, '전체 결과 보기').click();
    assert.deepEqual((await page.locator('dd').allTextContents()).sort(), ['1', '2', '3']);
    await visit(page, 'stopwatch');
    await button(page, '시작').click();
    await button(page, '구간 기록').click();
    await button(page, '일시정지').click();
    await page
        .getByText(/구간 기록 1개/)
        .first()
        .waitFor();
});

test('디데이와 타이머는 이동·재실행 뒤에도 유지되고 최근 기록은 따로 지울 수 있다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.clock.install({ time: new Date('2026-12-31T14:59:40Z') });
    await visit(page, 'd-day');
    await fill(page, { name: '새해', date: '2027-01-01' });
    await button(page, '디데이 추가').click();
    await page.getByText('새해 · D−1').waitFor();
    await page.clock.fastForward(61000);
    await page.getByText('새해 · D-Day').waitFor();
    await page.getByLabel('화면 테마').selectOption('dark');
    await visit(page, 'timer');
    for (const preset of ['라면 3분', '계란 10분']) {
        await button(page, preset).click();
        await button(page, '시작').click();
    }
    const egg = page.getByRole('article', { name: '계란' });
    await egg.getByRole('button', { name: '일시정지' }).click();
    await egg.getByRole('button', { name: '이어서 시작' }).waitFor();
    await visit(page, 'd-day');
    await page.getByRole('link', { name: /타이머 2개/ }).waitFor();
    await page.clock.fastForward(240000);
    await page.reload();
    await page.waitForSelector('html[data-theme="dark"]');
    await page.getByText('새해 · D-Day').waitFor();
    await page.getByText(/완료 라면/).waitFor();
    await page.getByRole('link', { name: /타이머 2개/ }).click();
    await page.getByText('시간이 다 됐어요!').waitFor();
    await button(page, '이어서 시작').click();
    await page.locator('article').filter({ hasText: '계란' }).getByText('작동 중').waitFor();
    await page.goto('/');
    await page.waitForSelector('html[data-text-size]');
    const recent = page.getByRole('region', { name: '최근 사용한 도구' });
    assert.equal(await recent.getByRole('link').count(), 2);
    await button(page, '기록 지우기').click();
    await recent.waitFor({ state: 'detached' });
    await visit(page, 'd-day');
    await page.getByText('새해 · D-Day').waitFor();
    await button(page, '새해 삭제').click();
    await page.locator('article').waitFor({ state: 'detached' });
    assert.equal(await page.locator('article').count(), 0);
});

async function download(page, label) {
    const [file] = await Promise.all([page.waitForEvent('download'), button(page, label).click()]);
    return readFile(await file.path());
}

async function decode(page, bytes) {
    return page.evaluate(async (data) => {
        const image = await createImageBitmap(await (await fetch('data:image/png;base64,' + data)).blob());
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        return {
            width: image.width,
            height: image.height,
            pixels: Array.from(ctx.getImageData(0, 0, image.width, image.height).data.filter((_, i) => i % 4 === 0)),
        };
    }, bytes.toString('base64'));
}

test('QR 파일을 판독하고 사진을 변환해 저장한 실제 파일을 확인한다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await visit(page, 'qr-code');
    for (const [type, values, expected] of [
        ['URL', { content: 'https://sorsmea.com' }, 'https://sorsmea.com'],
        ['텍스트', { content: '한글 코드' }, '한글 코드'],
        ['와이파이', { ssid: 'a;b', password: 'test:1234' }, 'WIFI:T:WPA;S:a\\;b;P:test\\:1234;;'],
    ]) {
        await field(page, 'mode').selectOption(type);
        await fill(page, values);
        const bounds = await page.locator('canvas').boundingBox();
        assert.ok(bounds && Math.abs(bounds.width - bounds.height) < 1);
        const { pixels, width, height } = await decode(page, await download(page, 'PNG 저장'));
        const rgba = new Uint8ClampedArray(width * height * 4);
        pixels.forEach((v, i) => rgba.set([v, v, v, 255], i * 4));
        assert.equal(jsQR(rgba, width, height)?.data, expected);
    }
    assert.doesNotMatch(await page.evaluate(() => JSON.stringify(localStorage)), /test:1234/);
    await visit(page, 'photo-resizer');
    const input = page.locator('input[type=file]');
    await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('invalid') });
    await page.getByText(/사진을 열 수 없어요/).waitFor();
    await input.setInputFiles('public/share/home.jpg');
    await field(page, 'width').fill('400');
    await button(page, '사진 변환하기').click();
    const file = await download(page, 'JPEG 저장');
    const output = await decode(page, file);
    assert.equal(file.readUInt16BE(0), 0xffd8);
    assert.equal(output.width, 400);
    assert.equal(output.height, 210);
    assert.ok(file.length < (await readFile('public/share/home.jpg')).length);
    await field(page, 'format').selectOption('PNG');
    assert.equal(await button(page, 'JPEG 저장').count(), 0);
});

test('공유를 취소한 뒤에도 원래 결과와 PNG 저장이 유지된다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'canShare', { value: () => true });
        Object.defineProperty(navigator, 'share', {
            value: ({ files }) => {
                window.sharedTypes = files.map((file) => file.type);
                return Promise.reject(new DOMException('취소', 'AbortError'));
            },
        });
    });
    await visit(page, 'korean-amount');
    await fill(page, { amount: '123456' });
    await button(page, '한글로 바꾸기').click();
    await button(page, '이미지 공유·저장').click();
    await button(page, '다시 공유').waitFor();
    assert.deepEqual(await page.evaluate(() => window.sharedTypes), ['image/png']);
    assert.equal(await field(page, 'amount').inputValue(), '123456');
    await page.getByText('십이만삼천사백오십육원', { exact: true }).waitFor();
    assert.equal((await download(page, '1장 저장')).readUInt32BE(16), 1080);
});

test('저장소가 차단돼도 테마 조절과 디데이 추가가 가능하고 한계를 알린다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.addInitScript(() =>
        Object.defineProperty(window, 'localStorage', {
            get: () => {
                throw new DOMException('차단', 'SecurityError');
            },
        }),
    );
    await visit(page, 'd-day');
    await page.getByLabel('화면 테마').selectOption('dark');
    await page.waitForSelector('html[data-theme="dark"]');
    await fill(page, { name: '여행', date: '2028-01-02' });
    await button(page, '디데이 추가').click();
    await page.getByText(/새로고침하면 기록이 사라져요/).waitFor();
    await button(page, '여행 수정').click();
    await field(page, 'name').fill('가족 여행');
    await button(page, '수정 저장').click();
    await button(page, '가족 여행 삭제').waitFor();
});

test('4,000×3,000 사진을 1,000×750으로 줄이고 형식별 투명도와 저장 용량을 검증한다', async (t) => {
    const page = await open(t, '/tools/photo-resizer');
    if (!page) return;
    const source = await page.evaluate(() => {
        const canvas = document.createElement('canvas');
        canvas.width = 4000;
        canvas.height = 3000;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = 'green';
        ctx.fillRect(2000, 0, 2000, 3000);
        return canvas.toDataURL().split(',')[1];
    });
    const buffer = Buffer.from(source, 'base64');
    await page.locator('input[type=file]').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer });
    await field(page, 'width').fill('1000');
    for (const format of ['JPEG', 'PNG', 'WebP']) {
        await field(page, 'format').selectOption(format);
        await button(page, '사진 변환하기').click();
        const bytes = await download(page, format + ' 저장');
        assert.ok(bytes.length < buffer.length);
        const actual = await page.evaluate(async (base64) => {
            const file = await (await fetch('data:application/octet-stream;base64,' + base64)).blob();
            const image = await createImageBitmap(file);
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.drawImage(image, 0, 0, 100, 75);
            const pixel = (x) => [...ctx.getImageData(x, 30, 1, 1).data];
            return [image.width, image.height, pixel(25), pixel(75)];
        }, bytes.toString('base64'));
        assert.deepEqual(actual.slice(0, 2), [1000, 750]);
        assert.deepEqual(actual[2], format === 'JPEG' ? [255, 255, 255, 255] : [0, 0, 0, 0]);
        assert.ok(actual[3][1] > 120 && actual[3][0] < 8);
        if (format === 'WebP') assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
        if (format === 'PNG') assert.equal(bytes.toString('ascii', 1, 4), 'PNG');
    }
});

test('두 탭에 완료를 표시해도 타이머 소리는 한 번만 요청한다', async (t) => {
    const page = await open(t);
    if (!page) return;
    const context = page.context();
    await context.addInitScript(() => {
        window.tones = 0;
        AudioContext.prototype.createOscillator = function () {
            window.tones++;
            const tone = new OscillatorNode(this);
            tone.start = () => {};
            tone.stop = () => {};
            return tone;
        };
    });
    await page.clock.install();
    const second = await context.newPage();
    await visit(page, 'timer');
    await visit(second, 'timer');
    await button(page, '뽀모도로 25분').click();
    await field(page, 'sound').press('Space');
    await button(page, '시작').click();
    await button(second, '이 탭에서 소리 켜기').click();
    await page.clock.fastForward(25 * 60000);
    for (const tab of [page, second]) await tab.getByText('시간이 다 됐어요!').waitFor();
    const tones = await Promise.all([page, second].map((tab) => tab.evaluate(() => window.tones)));
    assert.equal(tones[0] + tones[1], 1);
    await button(second, '초기화').click();
    await page.locator('article').waitFor({ state: 'detached' });
});

test('소리를 켤 수 없어도 타이머를 시작하고 안내한다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.addInitScript(() => {
        AudioContext.prototype.resume = () => Promise.reject(new DOMException('차단', 'NotAllowedError'));
    });
    await visit(page, 'timer');
    await field(page, 'sound').press('Space');
    await button(page, '시작').click();
    await page.getByText(/소리를 재생할 수 없어/).waitFor();
    await page.getByText('작동 중').waitFor();
});

test('두 탭의 동시 시작을 모두 보존하고 삭제한 디데이를 되살리지 않는다', async (t) => {
    const page = await open(t);
    if (!page) return;
    const other = await page.context().newPage();
    const tabs = [page, other];
    await Promise.all(tabs.map((tab) => visit(tab, 'timer')));
    await fill(page, { title: '라면' });
    await fill(other, { title: '계란' });
    for (let n = 1; n <= 3; n++) {
        await Promise.all(tabs.map((tab) => tab.locator('form').evaluate((form) => form.requestSubmit())));
        for (const tab of tabs)
            await tab.waitForFunction((count) => document.querySelectorAll('article').length === count, n * 2);
    }
    await visit(page, 'd-day');
    await fill(page, { name: '기념일', date: '2028-03-01' });
    await button(page, '디데이 추가').click();
    await button(page, '기념일 수정').click();
    await visit(other, 'd-day');
    await button(other, '기념일 삭제').click();
    await page.locator('article').waitFor({ state: 'detached' });
    await button(page, '수정 저장').click();
    await page.getByText(/다른 탭에서 변경하거나 삭제한/).waitFor();
    await page.reload();
    await page.getByText('첫 기념일을 추가해 보세요.').waitFor();
    assert.equal(await page.locator('article').count(), 0);
});

test('차수별 결제자 삭제를 막고 계산 방법을 오가도 이전 입력을 보존한다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await visit(page, 'split-bill');
    await fill(page, { total: '10000', people: '2' });
    const mode = field(page, 'mode');
    await mode.selectOption('차수별 통합 정산');
    await fill(page, { member0: '민지', member1: '준호', member2: '수아', amount0: '30000', amount1: '10000' });
    await field(page, 'payer0').selectOption('2');
    await field(page, 'present1-2').press('Space');
    assert.ok(await button(page, '마지막 참석자 삭제').isDisabled());
    await mode.selectOption('간편 계산');
    assert.equal(await field(page, 'total').inputValue(), '10000');
    await mode.selectOption('차수별 통합 정산');
    assert.equal(await field(page, 'amount0').inputValue(), '30000');
    assert.equal(await field(page, 'payer0').inputValue(), '2');
    assert.equal(await field(page, 'present1-2').isChecked(), false);
    await button(page, '송금액 계산하기').click();
    await page.getByText('1차 · 수아 결제').waitFor();
    await field(page, 'payer0').selectOption('1');
    await button(page, '마지막 참석자 삭제').click();
    assert.equal(await field(page, 'member2').count(), 0);
    await visit(page, 'time-calculator');
    await fill(page, { start0: '22:00', end0: '06:00', break0: '30' });
    await field(page, 'next0').press('Space');
    await mode.selectOption('시간 합산');
    await button(page, '구간 추가').click();
    await fill(page, { hours1: '25' });
    await mode.selectOption('출퇴근 시간');
    await button(page, '시간 계산하기').click();
    await page.getByText('7시간 30분', { exact: true }).first().waitFor();
    await mode.selectOption('시간 합산');
    assert.equal(await field(page, 'hours1').inputValue(), '25');
});

test('한국 자정이 지나면 이전 기준일로 계산한 나이가 사라진다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await page.clock.install({ time: new Date('2026-12-31T14:59:30Z') });
    await visit(page, 'age-calculator');
    await fill(page, { birth: '2000-01-01' });
    await button(page, '나이와 띠 확인하기').click();
    await page.getByText('만 26세', { exact: true }).waitFor();
    await page.clock.fastForward(61000);
    await page.getByText('만 26세', { exact: true }).waitFor({ state: 'detached' });
    assert.equal(await field(page, 'reference').inputValue(), '2027-01-01');
    await button(page, '나이와 띠 확인하기').click();
    await page.getByText('만 27세', { exact: true }).waitFor();
});

test('기록 삭제 실패와 손상된 사진 선택 후에도 이전 작업을 확인할 수 있다', async (t) => {
    const page = await open(t);
    if (!page) return;
    await visit(page, 'photo-resizer');
    const input = page.locator('input[type=file]');
    await input.setInputFiles('public/share/home.jpg');
    await button(page, '사진 변환하기').click();
    await button(page, 'JPEG 저장').waitFor();
    await input.setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('bad') });
    await page.getByText(/사진을 열 수 없어요/).waitFor();
    assert.ok(await button(page, 'JPEG 저장').isVisible());
    await page.goto('/');
    await page.evaluate(() => {
        Storage.prototype.removeItem = () => {
            throw new DOMException('차단', 'SecurityError');
        };
    });
    await button(page, '기록 지우기').click();
    await page.getByText(/기록을 지우지 못했어요/).waitFor();
    assert.ok(await page.getByRole('region', { name: '최근 사용한 도구' }).isVisible());
});

test('업데이트 실패와 대기 상태를 구분하고 새 버전이 활성화될 때까지 기존 화면을 유지한다', async (t) => {
    const home = await (await fetch(baseURL)).text();
    if (home.includes('@vite/client')) return t.skip('운영용 빌드에서 실행합니다.');
    const entry = home.match(/\/build\/assets\/app-[\w.-]+\.js/)?.[0];
    assert.ok(entry);
    const worker = await (await fetch(baseURL + '/sw.js?app=' + encodeURIComponent(entry))).text();
    assert.ok(worker.includes(entry), '서비스 워커와 홈의 앱 스크립트가 일치해야 한다');
    const scripts = [...new Set(Array.from(worker.matchAll(/\/build\/assets\/([\w.-]+\.js)"/g), (match) => match[1]))];
    function versioned(source, version) {
        for (const name of scripts) source = source.replaceAll(name, name.replace(/\.js$/, '-test-' + version + '.js'));
        return source;
    }

    // 별도 출처에서 앱 스크립트와 캐시 버전만 바꿔 연속 배포를 재현한다.
    let revision = 1;
    let interrupted = false;
    const files = new Map();
    const server = createServer(async (req, res) => {
        try {
            const url = new URL(req.url, baseURL);
            const path = url.pathname;
            if ((interrupted && path === '/icon-512.png') || path === '/tools/timer') {
                res.writeHead(503).end();
                return;
            }
            if (path === '/' || path === '/sw.js') {
                const script = path === '/sw.js';
                if (script && url.searchParams.get('app') !== versioned(entry, revision)) {
                    res.writeHead(409).end();
                    return;
                }
                res.writeHead(200, { 'Content-Type': script ? 'text/javascript' : 'text/html; charset=utf-8' });
                const source = script ? worker.replace(/"version":"\w+"/, '"version":"test-' + revision + '"') : home;
                res.end(versioned(source, revision));
                return;
            }
            const version = path.match(/-test-(\d+)\.js$/)?.[1];
            const file = path.replace(/-test-\d+\.js$/, '.js');
            if (!files.has(file)) {
                const response = await fetch(baseURL + file);
                files.set(file, [
                    response.status,
                    response.headers.get('content-type'),
                    Buffer.from(await response.arrayBuffer()),
                ]);
            }
            const [status, type, data] = files.get(file);
            res.writeHead(status, { 'Content-Type': type ?? 'application/octet-stream' }).end(
                version ? versioned(data.toString(), version) : data,
            );
        } catch {
            res.writeHead(500).end();
        }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const context = await browser.newContext({ baseURL: 'http://127.0.0.1:' + server.address().port });
    t.after(async () => {
        await context.close();
        server.close();
    });
    context.setDefaultTimeout(45000);
    const original = await context.newPage();
    await original.goto('/');
    await original.getByText('오프라인 준비 완료').waitFor();

    revision++;
    interrupted = true;
    const updated = await context.newPage();
    await updated.goto('/');
    await updated.getByText('오프라인 준비 실패').waitFor();
    await visit(original, 'timer');
    await original.getByText('타이머', { exact: true }).first().waitFor();

    interrupted = false;
    await button(updated, '다시 시도').click();
    await updated.getByText(/새 버전을 준비했어요/).waitFor();
    revision++;
    await updated.reload();
    await updated.getByText(/새 버전을 준비했어요/).waitFor();
    await updated.waitForFunction(async () => !(await caches.has('sorsmea-public-test-2')));
    assert.deepEqual(await updated.evaluate(async () => (await caches.keys()).sort()), [
        'sorsmea-public-test-1',
        'sorsmea-public-test-3',
    ]);

    await original.close();
    await updated.close();
    await context.setOffline(true);
    const reopened = await context.newPage();
    await visit(reopened, 'qr-code');
    await field(reopened, 'content').waitFor();
    assert.deepEqual(await reopened.evaluate(() => caches.keys()), ['sorsmea-public-test-3']);
});
