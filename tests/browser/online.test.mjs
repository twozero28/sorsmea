import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright-core';
import jsQR from 'jsqr';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
let browser;
before(async () => {
    browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => browser?.close());

async function open(t, path = '/', origin = baseURL, init) {
    const context = await browser.newContext({
        baseURL: origin,
        locale: 'ko-KR',
        viewport: { width: 390, height: 844 },
    });
    const errors = [];
    context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)));
    context.setDefaultTimeout(6000);
    t.after(async () => {
        await context.close();
        assert.deepEqual(errors, []);
    });
    if (init) await context.addInitScript(init);
    const page = await context.newPage();
    await page.goto(path);
    await page.waitForSelector('html[data-text-size]');
    return page;
}

const field = (page, name) => page.locator('[name="' + name + '"]');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const fill = async (page, values) => {
    for (const [name, value] of Object.entries(values)) await field(page, name).fill(value);
};
async function visit(page, slug) {
    const response = await page.goto('/tools/' + slug);
    assert.equal(response.fromServiceWorker(), false, slug);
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

void test('계산과 추첨 12종을 실행하고 이미지를 저장한다', async (t) => {
    const page = await open(t);
    await page.addInitScript(() => Object.defineProperty(navigator, 'canShare', { value: () => false }));
    assert.equal(await page.locator('main li a').count(), 24);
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

void test('첫 도구에서 홈으로 돌아와 영업일, 글자 수, 차수별 정산, 사다리와 스톱워치를 쓴다', async (t) => {
    const page = await open(t, '/tools/character-counter');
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

void test('디데이와 타이머는 이동·재실행 뒤에도 유지되고 최근 기록은 따로 지울 수 있다', async (t) => {
    const page = await open(t);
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

void test('QR 파일을 판독하고 사진을 변환해 저장한 실제 파일을 확인한다', async (t) => {
    const page = await open(t);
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

void test('공유를 취소한 뒤에도 원래 결과와 PNG 저장이 유지된다', async (t) => {
    const page = await open(t);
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

void test('저장소가 차단돼도 테마 조절과 디데이 추가가 가능하고 한계를 알린다', async (t) => {
    const page = await open(t);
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

void test('4,000×3,000 사진을 1,000×750으로 줄이고 형식별 투명도와 저장 용량을 검증한다', async (t) => {
    const page = await open(t, '/tools/photo-resizer');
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

void test('두 탭에 완료를 표시해도 타이머 소리는 한 번만 요청한다', async (t) => {
    const page = await open(t);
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
    await second.goto('/en/tools/timer');
    await second.waitForSelector('html[data-text-size]');
    await button(page, '뽀모도로 25분').click();
    await field(page, 'sound').press('Space');
    await button(page, '시작').click();
    await button(second, 'Enable sound here').click();
    await page.clock.fastForward(25 * 60000);
    await page.getByText('시간이 다 됐어요!').waitFor();
    await second.getByText('Time’s up!').waitFor();
    const tones = await Promise.all([page, second].map((tab) => tab.evaluate(() => window.tones)));
    assert.equal(tones[0] + tones[1], 1);
    await button(second, 'Reset').click();
    await page.locator('article').waitFor({ state: 'detached' });
});

void test('소리를 켤 수 없어도 타이머를 시작하고 안내한다', async (t) => {
    const page = await open(t);
    await page.addInitScript(() => {
        AudioContext.prototype.resume = () => Promise.reject(new DOMException('차단', 'NotAllowedError'));
    });
    await visit(page, 'timer');
    await field(page, 'sound').press('Space');
    await button(page, '시작').click();
    await page.getByText(/소리를 재생할 수 없어/).waitFor();
    await page.getByText('작동 중').waitFor();
});

void test('두 탭에서 동시에 시작한 타이머가 모두 남고 새로고침 후에도 일치한다', async (t) => {
    const page = await open(t, '/tools/timer');
    const other = await page.context().newPage();
    const tabs = [page, other];
    await visit(other, 'timer');
    await fill(page, { title: '라면' });
    await fill(other, { title: '계란' });
    for (let n = 1; n <= 3; n++) {
        await Promise.all(tabs.map((tab) => tab.locator('form').evaluate((form) => form.requestSubmit())));
        for (const tab of tabs) {
            await tab.waitForFunction((count) => document.querySelectorAll('article').length === count, n * 2);
        }
    }
    await other.reload();
    for (const tab of tabs) {
        await tab.locator('article').nth(5).waitFor();
        for (const name of ['계란', '라면']) {
            assert.equal(await tab.getByRole('article', { name }).count(), 3);
        }
    }
});

void test('다른 탭의 저장이 localStorage에 늦게 반영돼도 먼저 시작한 타이머를 덮어쓰지 않는다', async (t) => {
    const page = await open(t, '/tools/timer');
    const other = await page.context().newPage();
    await visit(other, 'timer');
    await fill(page, { title: '라면' });
    await fill(other, { title: '계란' });

    // 두 번째 탭에서 첫 번째 탭이 쓰기 전의 목록을 읽는 상황을 재현한다.
    await other.evaluate(() => {
        const key = 'sorsmea.timers';
        const previous = localStorage.getItem(key);
        const read = Object.getOwnPropertyDescriptor(Storage.prototype, 'getItem').value;
        Storage.prototype.getItem = function (name) {
            if (this === localStorage && name === key) return previous;
            return read.call(this, name);
        };
    });
    await button(page, '시작').click();
    await page.getByRole('article', { name: '라면' }).waitFor();
    await button(other, '시작').click();
    await page.getByRole('article', { name: '계란' }).waitFor();
    await other.reload();
    await other.getByRole('article', { name: '계란' }).waitFor();
    for (const tab of [page, other]) {
        assert.deepEqual((await tab.locator('article strong').allTextContents()).sort(), ['계란', '라면']);
    }
});

void test('기존 타이머를 한 번만 옮기고 다른 탭에서 삭제한 타이머를 되살리지 않는다', async (t) => {
    const page = await open(t, '/tools/timer', baseURL, () => {
        if (location.pathname !== '/tools/timer') return;
        Object.defineProperty(window, 'BroadcastChannel', { value: undefined });
        const timer = { id: 'old', title: '차', deadline: null, left: 90000, sound: false };
        localStorage.setItem('sorsmea.timers', JSON.stringify([timer, null]));
    });
    const tea = page.getByRole('article', { name: '차' });
    await tea.getByText('00:01:30').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('sorsmea.timers')), null);
    await tea.getByRole('button', { name: '이어서 시작' }).click();
    await tea.getByText('작동 중').waitFor();
    const other = await page.context().newPage();
    await visit(other, 'timer');
    await other.getByText('작동 중').waitFor();
    await button(other, '초기화').click();
    await tea.waitFor({ state: 'detached' });
    await fill(other, { title: '계란' });
    await button(other, '시작').click();
    await page.getByRole('article', { name: '계란' }).waitFor();
    await page.reload();
    await page.getByRole('article', { name: '계란' }).waitFor();
    assert.equal(await tea.count(), 0);
});

void test('타이머 저장소가 차단되면 탭 안에서 계속 사용하고 저장 한계를 알린다', async (t) => {
    const page = await open(t, '/tools/timer', baseURL, () => {
        Object.defineProperty(window, 'indexedDB', {
            get: () => {
                throw new DOMException('차단', 'SecurityError');
            },
        });
    });
    await button(page, '라면 3분').click();
    await button(page, '시작').click();
    await page.getByText(/이 기기에 저장할 수 없어/).waitFor();
    await button(page, '일시정지').click();
    await button(page, '이어서 시작').click();
    await page.getByText('작동 중').waitFor();
    await button(page, '초기화').click();
    await page.locator('article').waitFor({ state: 'detached' });
});

void test('다른 탭에서 삭제한 디데이를 수정해도 되살리지 않는다', async (t) => {
    const page = await open(t);
    const other = await page.context().newPage();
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

void test('차수별 결제자 삭제를 막고 계산 방법을 오가도 이전 입력을 보존한다', async (t) => {
    const page = await open(t);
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

void test('한국 자정이 지나면 이전 기준일로 계산한 나이가 사라진다', async (t) => {
    const page = await open(t);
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

void test('기록 삭제 실패와 손상된 사진 선택 후에도 이전 작업을 확인할 수 있다', async (t) => {
    const page = await open(t);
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

// 운영 사이트를 검증할 때도 구버전 워커는 테스트 전용 로컬 출처에만 등록한다.
async function openWithLegacyWorker(t, path) {
    const script = '/sw.js?app=%2Fbuild%2Fassets%2Fold.js';
    let retired = false;
    const server = createServer(async (request, response) => {
        if (request.url === script && !retired) {
            response.writeHead(200, { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-store' });
            response.end("self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));");
            return;
        }
        try {
            const source = await fetch(new URL(baseURL).origin + request.url);
            const body = await source.arrayBuffer();
            response.writeHead(source.status, { 'Content-Type': source.headers.get('content-type') ?? '' });
            response.end(Buffer.from(body));
        } catch {
            response.writeHead(502).end();
        }
    });
    await new Promise((resolve, reject) => server.once('error', reject).listen(0, '127.0.0.1', resolve));
    t.after(() => server.close());

    const page = await open(t, path, 'http://127.0.0.1:' + server.address().port);
    await page.evaluate(async (url) => {
        await navigator.serviceWorker.register(url, { updateViaCache: 'none' });
    }, script);
    await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
    return {
        page,
        update: async () => {
            retired = true;
            await page.evaluate(async () => {
                const registration = await navigator.serviceWorker.getRegistration('/');
                await registration.update();
            });
        },
    };
}

async function expectRetired(t, page, retainedCache) {
    await t.waitFor(
        async () => {
            assert.deepEqual(await page.evaluate(() => caches.keys()), [retainedCache]);
            assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
        },
        { timeout: 6000 },
    );
}

void test('구버전 워커가 남아 있어도 앱 재방문 시 등록을 해제하고 학습 진도를 보존한다', async (t) => {
    const { page } = await openWithLegacyWorker(t, '/tools/japanese-kana');
    await button(page, '히라가나 あ행 시작').click();
    await button(page, '다음 글자').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('sorsmea.kana.v1') ?? '{}').resume?.index === 1);
    await page.evaluate(async () => {
        for (const name of ['sorsmea-public-old', 'sorsmea-kana-v1', 'sorsmea-kana-v2', 'other'])
            await caches.open(name);
    });
    await page.reload();
    await expectRetired(t, page, 'other');
    await button(page, '이어서 학습하기').click();
    await button(page, 'い 발음 듣기').waitFor();
});

void test('기존 앱 주소로 갱신된 워커가 전용 캐시만 지우고 입력 중인 탭을 그대로 둔다', async (t) => {
    const { page, update } = await openWithLegacyWorker(t, '/tools/discount-calculator');
    await field(page, 'price').fill('12345');
    await page.evaluate(async () => {
        await caches.open('sorsmea-public-previous');
        await caches.open('another-app');
    });
    await update();
    await expectRetired(t, page, 'another-app');
    assert.equal(await field(page, 'price').inputValue(), '12345');
    await page.reload();
    assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null);
});

void test('처음 연 홈은 워커나 개별 도구, 일본어 음성을 미리 받지 않는다', async (t) => {
    const page = await open(t);
    await page.waitForLoadState('networkidle');
    const assets = await page.evaluate(() =>
        performance.getEntriesByType('resource').map((entry) => new URL(entry.name).pathname),
    );
    assert.deepEqual(
        assets.filter((path) => /sw\.js|\/kana\/|JapaneseKana-|ApartmentMatch-/.test(path)),
        [],
    );
    assert.deepEqual(await page.evaluate(() => caches.keys()), []);
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
});
