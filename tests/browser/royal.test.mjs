import assert from 'node:assert/strict';
import { test, before, after } from 'node:test';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';

import paths from '../fixtures/dwtd/endings.json' with { type: 'json' };
import { Game } from '../../resources/js/games/dwtd/core/game.ts';
import { emptyBook } from '../../resources/js/games/dwtd/core/storage.ts';
import { scene, say, reaction } from '../../resources/js/games/dwtd/story.ts';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
const game = '/tools/dont-write-that-down';
let browser;
before(async () => {
    browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
});
after(async () => browser?.close());
async function open(t, path, width = 390) {
    const context = await browser.newContext({ baseURL, locale: 'ko-KR', viewport: { width, height: 820 } });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    t.after(async () => {
        await page.context().close();
        assert.deepEqual(errors, []);
    });
    await page.goto(path);
    await page.waitForSelector('html[data-text-size]');
    return page;
}
const click = (page, name) => page.getByRole('button', { name, exact: true }).click();
const language = (page) => page.locator('header select').last();
const next = (page) => page.getByRole('button', { name: /계속/ }).click();
async function enter(page) {
    await click(page, '게임 열기');
    await page.locator('main section[lang]').waitFor();
}

void test('입력값과 URL을 유지하고 자동 이동 없이 사이트 언어를 전환한다', async (t) => {
    const page = await open(t, '/en/tools/split-bill', 320);
    await page.locator('main summary').click();
    await page.getByRole('combobox', { name: 'Country', exact: true }).selectOption('US');
    await page.locator('[name=total]').fill('10.00');
    await page.locator('[name=people]').fill('3');
    await language(page).selectOption('es');
    await page.waitForURL('/es/tools/split-bill');
    assert.equal(await page.locator('[name=total]').inputValue(), '10.00');
    await click(page, 'Dividir cuenta');
    await page.getByText(/3,34/).first().waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    await language(page).selectOption('ko');
    await page.waitForURL('/tools/split-bill');
    assert.equal(await page.locator('[name=people]').inputValue(), '3');
});

void test('게임 언어를 별도로 선택하고 즉시 새로고침해도 마지막 왕명을 복원한다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await click(page, '시작하기');
    await page.locator('main canvas').waitFor();
    const select = page.locator('main select');
    await select.selectOption('en');
    await page.locator('main section[lang=en]').waitFor();
    assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
    await select.selectOption('');
    await page.locator('main section[lang=ko]').waitFor();
    for (let i = 0; i < 8; i++) await next(page);
    await page.getByRole('button', { name: /목수부터/ }).click();
    await page.reload();
    await enter(page);
    await click(page, '이어하기');
    await page
        .getByText(/단이 경첩을 뽑는다/)
        .first()
        .waitFor();
    await next(page);
    await page.getByText(/발 조심하십시오/).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
});

void test('백업을 교체하기 전에 검증하고 엔딩 공개 여부를 공유 이미지에 반영한다', async (t) => {
    const page = await open(t, game, 1440);
    await enter(page);
    await click(page, '시작하기');
    await page.getByText('설정', { exact: true }).click();
    const downloaded = page.waitForEvent('download');
    await click(page, '백업 저장');
    const file = await downloaded;
    const data = JSON.parse(await readFile(await file.path(), 'utf8'));
    const upload = (raw) =>
        page.locator('input[type=file]').setInputFiles({
            name: 'sorsmea.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(raw)),
        });
    await upload({ ...data, format: 'bad' });
    await page.getByRole('alert').waitFor();
    assert.equal(await page.getByRole('button', { name: /계속/ }).count(), 1);
    data.current = { seed: 1, choices: ['P01-1', 'P02-1', 'P05-1', 'P06-4', 'P09-1', 'P10-1'] };
    page.once('dialog', (dialog) => dialog.accept());
    await upload(data);
    await click(page, '이어하기');
    await page
        .locator('main [aria-live] p')
        .getByText(/잃어버리면 목숨/)
        .waitFor();
    await next(page);
    await page.getByText('공유', { exact: true }).first().click();
    const canvas = page.locator('details canvas[aria-label]');
    assert.doesNotMatch(await canvas.getAttribute('aria-label'), /잠이 짧았던 왕/);
    await page.getByText(/결말 공개/).click();
    assert.match(await canvas.getAttribute('aria-label'), /잠이 짧았던 왕/);
    const image = page.waitForEvent('download');
    await click(page, '이미지 저장');
    assert.equal((await image).suggestedFilename(), 'sorsmea.png');
});
void test('이전 탭에서 최신 저장을 덮어쓰지 못한다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    const second = await page.context().newPage();
    await second.goto(game);
    await enter(second);
    await click(page, '시작하기');
    await next(page);
    await click(second, '시작하기');
    await second.getByText(/다른 탭에서 저장/).waitFor({ timeout: 8000 });
});
void test('타이머가 실행 중인 상태에서 다섯 언어를 순회해도 종료 시각이 유지된다', async (t) => {
    const page = await open(t, '/tools/timer');
    await page.locator('input[name=title]').fill('Pasta');
    await click(page, '시작');
    await page.locator('main article').waitFor();
    for (const locale of ['en', 'ja', 'zh-Hans', 'es', 'ko']) {
        await language(page).selectOption(locale);
        await page.waitForSelector('html[lang="' + locale + '"]');
        assert.equal(await page.locator('main article').count(), 1);
        assert.equal(await page.locator('main article strong').innerText(), 'Pasta');
        assert.equal(await page.locator('input[name=title]').inputValue(), 'Pasta');
    }
});

void test('5개 언어로 결말을 공개했다가 숨기면 원래의 공유 이미지로 돌아간다', async (t) => {
    const page = await open(t, game, 390);
    await enter(page);
    await click(page, '시작하기');
    await page.getByText('설정', { exact: true }).click();
    const download = page.waitForEvent('download');
    await click(page, '백업 저장');
    const data = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    data.current = { seed: 1, choices: ['P01-1', 'P02-1', 'P05-1', 'P06-4', 'P09-1', 'P10-1'] };
    data.line = 1;
    page.once('dialog', (dialog) => dialog.accept());
    await page
        .locator('input[type=file]')
        .setInputFiles({ name: 'book.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    await click(page, '이어하기');
    // 외부 앱으로 보내지 않고 브라우저가 받은 파일과 주소를 검사한다.
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'canShare', { value: () => true });
        Object.defineProperty(navigator, 'share', {
            value: async ({ files, url, title }) => {
                const [file] = files;
                const bitmap = await createImageBitmap(file);
                const preview = document.querySelector('details canvas[aria-label]');
                const decoded = document.createElement('canvas');
                decoded.width = bitmap.width;
                decoded.height = bitmap.height;
                const context = decoded.getContext('2d');
                context.drawImage(bitmap, 0, 0);
                const expected = preview.getContext('2d').getImageData(0, 0, 1200, 630).data;
                const actual = context.getImageData(0, 0, 1200, 630).data;
                window.card = {
                    count: files.length,
                    file: file.name,
                    type: file.type,
                    url,
                    title,
                    width: bitmap.width,
                    height: bitmap.height,
                    same: actual.every((v, i) => v === expected[i]),
                };
                bitmap.close();
            },
        });
    });
    const recipient = await browser.newContext({ locale: 'ko-KR' });
    t.after(() => recipient.close());
    const intro = await recipient.newPage();
    for (const lang of ['ko', 'en', 'ja', 'zh-Hans', 'es']) {
        await page.locator('main select').selectOption(lang);
        const section = page.locator('main section[lang="' + lang + '"]');
        await section.waitFor();
        const tab = section.locator('details').first();
        await tab.locator('summary').click();
        const canvas = tab.locator('canvas[aria-label]');
        const pixels = () => canvas.evaluate((e) => e.toDataURL());
        const initial = await pixels();
        const url = new URL((lang === 'ko' ? '' : '/' + lang.split('-')[0]) + game, baseURL).href;
        const send = async () => {
            await page.evaluate(() => {
                window.card = null;
            });
            await tab.getByRole('button').nth(1).click();
            await page.waitForFunction(() => window.card);
            const { title, ...received } = await page.evaluate(() => window.card);
            assert.ok(title);
            assert.deepEqual(received, {
                count: 1,
                file: 'sorsmea.png',
                type: 'image/png',
                url,
                width: 1200,
                height: 630,
                same: true,
            });
            return title;
        };
        const neutralTitle = await send();
        await intro.goto(url);
        await intro.waitForSelector('html[lang="' + lang + '"]');
        assert.equal(await intro.locator('main section[lang]').count(), 0);
        const toggle = tab.locator('label');
        await toggle.click();
        await page.waitForFunction(() => {
            const card = document.querySelector('details canvas[aria-label]');
            if (!card) return false;
            const ctx = card.getContext('2d');
            const block = ctx.getImageData(680, 200, 410, 220);
            const colors = new Set();
            for (let i = 0; i < block.data.length; i += 44) colors.add(block.data[i]);
            return colors.size > 8;
        });
        assert.ok((await pixels()) !== initial, lang);
        assert.equal(await send(), neutralTitle);
        await toggle.click();
        assert.ok((await pixels()) === initial, lang);
        assert.equal(await send(), neutralTitle);
        await tab.locator('summary').click();
    }
});

void test('선택한 시간대의 날짜가 바뀌어도 직접 입력한 생일은 유지한다', async (t) => {
    const page = await open(t, '/tools/age-calculator', 390);
    await page.clock.install({ time: new Date('2026-03-08T07:59:45Z') });
    await page.locator('main summary').click();
    await page.getByRole('combobox', { name: '국가' }).selectOption('US');
    await page.getByRole('combobox', { name: '지역' }).selectOption('US-CA');
    const zone = page.getByRole('combobox', { name: '시간대' });
    assert.equal(await zone.inputValue(), 'America/Los_Angeles');
    const reference = page.locator('input[name=reference]');
    const birth = page.locator('input[name=birth]');
    await birth.fill('2000-03-08');
    assert.equal(await reference.inputValue(), '2026-03-07');
    await page.clock.fastForward(20000);
    await page.waitForFunction(() => document.querySelector('[name=reference]').value === '2026-03-08');
    await page.clock.fastForward(23 * 60 * 60 * 1000);
    await page.waitForFunction(() => document.querySelector('[name=reference]').value === '2026-03-09');
    await zone.selectOption('Asia/Seoul');
    assert.equal(await birth.inputValue(), '2000-03-08');
});

async function decree(page, words) {
    const button = page.getByRole('button', { name: words });
    for (let i = 0; i < 12 && !(await button.isVisible()); i++) await next(page);
    await button.click();
}

void test('서면 접수와 긴급 접수는 서로 다른 반응과 사건으로 이어진다', async (t) => {
    for (const [choice, result, title] of [
        [/서면으로 받겠다/, /탄원서가 발등을/, /대필인의 삯/],
        [/제일 급한 한 사람/, /어머니부터 부른다/, /시종장의 어머니/],
    ]) {
        const page = await open(t, game);
        await enter(page);
        await click(page, '시작하기');
        await decree(page, choice);
        const speech = page.locator('main [aria-live]');
        await speech.getByText(result).waitFor();
        await next(page);
        await speech.getByText(title).waitFor();
    }
});

void test('직접 내린 여섯 왕명이 엔딩과 역사서 한 권으로 이어지고 다음 회차는 읽은 서막을 넘길 수 있다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await click(page, '시작하기');
    for (const words of [
        /목수부터/,
        /앞사람도 다시/,
        /스스로 눈뜰/,
        /훈련에서 빼면/,
        /잃어버리면 목숨/,
        /옥새가 침실에/,
    ]) {
        await decree(page, words);
    }
    const speech = page.locator('main [aria-live]');
    await speech.getByText(/빈 도장집이/).waitFor();
    await next(page);
    await speech.getByText(/잃어버리면 목숨/).waitFor();
    await next(page);
    await speech.getByText(/잠이 짧았던 왕/).waitFor();
    await click(page, '새 일생');
    await click(page, '읽은 대사 넘기기');
    await page.getByRole('button', { name: /목수부터/ }).waitFor();
    await page.getByRole('button', { name: /역사서 · 1/ }).waitFor();
    await page.getByRole('button', { name: /목수부터/ }).click();
    await page
        .locator('main [aria-live]')
        .getByText(/단이 경첩을 뽑는다/)
        .waitFor();
});

void test('휴대폰 폭에서 광장으로 나온 직후 가로로 돌려도 대사와 선택을 유지한다', async (t) => {
    const page = await open(t, game, 320);
    await enter(page);
    await click(page, '시작하기');
    for (const words of [/목수부터/, /앞사람도 다시/, /스스로 눈뜰/, /깨우지 않고도/]) await decree(page, words);
    await next(page);
    const square = page.locator('main [aria-live]').getByText(/광장 한가운데/);
    await square.waitFor();
    await page.setViewportSize({ width: 820, height: 390 });
    await square.waitFor();
    await decree(page, /먼저 단의 손을/);
    await page
        .locator('main [aria-live]')
        .getByText(/부상자를 옮기는 데/)
        .waitFor();
});

void test('저장 한도가 찬 탭을 새로 열어도 마지막 발화를 백업하고 공간 확보 후 이어간다', async (t) => {
    const context = await browser.newContext({ locale: 'ko-KR', viewport: { width: 390, height: 820 } });
    const page = await context.newPage();
    t.after(() => context.close());
    page.setDefaultTimeout(8000);
    const origin = new URL(baseURL).origin;
    const client = await page.context().newCDPSession(page);
    await page.goto(origin + game);
    await client.send('Storage.overrideQuotaForOrigin', { origin, quotaSize: 1 });
    const usage = await client.send('Storage.getUsageAndQuota', { origin });
    assert.equal(usage.quota, 1);
    await enter(page);
    await click(page, '시작하기');
    await next(page);
    await next(page);
    const sentence = await page.locator('main [aria-live] p').innerText();
    await page
        .getByRole('alert')
        .filter({ hasText: /저장하지 못했습니다/ })
        .waitFor();
    await page.reload();
    await enter(page);
    await click(page, '이어하기');
    assert.equal(await page.locator('main [aria-live] p').innerText(), sentence);
    await page.getByText('설정', { exact: true }).click();
    const download = page.waitForEvent('download');
    await click(page, '백업 저장');
    const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    assert.equal(backup.line, 2);
    await client.send('Storage.overrideQuotaForOrigin', { origin });
    await next(page);
    await page.getByRole('alert').waitFor({ state: 'hidden' });
    const normal = await page.context().newPage();
    await normal.goto(origin + game);
    await enter(normal);
    await click(normal, '이어하기');
    assert.equal(
        await normal.locator('main [aria-live] p').innerText(),
        await page.locator('main [aria-live] p').innerText(),
    );
});

void test('진행 중인 탭을 닫아도 다른 탭에서 왕명을 다시 실행하지 않는다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await click(page, '시작하기');
    await decree(page, /서면으로 받겠다/);
    const speech = page.locator('main [aria-live] p');
    await speech.getByText(/탄원서가 발등을/).waitFor();
    const sentence = await speech.innerText();
    const second = await page.context().newPage();
    await page.close({ runBeforeUnload: false });
    await second.goto(game);
    await enter(second);
    await click(second, '이어하기');
    assert.equal(await second.locator('main [aria-live] p').innerText(), sentence);
    await second
        .locator('summary')
        .filter({ hasText: /연표 · 1/ })
        .waitFor();
});

function chunk(file) {
    return new RegExp('/' + file + String.raw`(?:-[\w-]+\.js|\.tsx|\.json)(?:\?.*)?$`);
}

void test('게임 파일이나 원고를 못 받은 경우 새로고침으로 복귀한다', async (t) => {
    for (const file of ['Royal', 'ko']) {
        const page = await open(t, game);
        const pattern = chunk(file);
        await page.route(pattern, (route) => route.abort());
        await click(page, '게임 열기');
        await page.getByText(/게임 파일을 불러오지 못했어요/).waitFor();
        await page.unroute(pattern);
        await Promise.all([page.waitForEvent('load'), click(page, '새로고침')]);
        await enter(page);
        await click(page, '시작하기');
        await page.locator('main [aria-live] p').waitFor();
    }
});

void test('3D 코드 또는 모델이 누락돼도 대사와 왕명을 진행한다', async (t) => {
    for (const pattern of [chunk('Stage'), '**/*.glb']) {
        const page = await open(t, game);
        await page.route(pattern, (route) => route.abort());
        await enter(page);
        await click(page, '시작하기');
        await page.getByText(/3D를 불러올 수 없어/).waitFor();
        await decree(page, /목수부터/);
        await page
            .locator('main [aria-live]')
            .getByText(/단이 경첩을/)
            .waitFor();
        await page.unroute(pattern);
        await page.reload();
        await enter(page);
        await click(page, '이어하기');
        await page.locator('main canvas').waitFor();
        await page
            .locator('main [aria-live]')
            .getByText(/단이 경첩을/)
            .waitFor();
    }
});

// 첫 장면의 난수만 고정한다. 엔딩에 도달할 때까지 모든 선택은 실제 버튼으로 진행한다.
for (const [locale, width] of [
    ['ko', 390],
    ['en', 1440],
    ['ja', 320],
    ['zh-Hans', 390],
    ['es', 320],
]) {
    void test(locale + ' 첫날부터 마지막 탄원까지 발화와 화면 선택을 따라간다', async (t) => {
        const page = await open(t, game, width);
        const script = JSON.parse(
            await readFile(new URL('../../resources/data/dwtd/' + locale + '.json', import.meta.url), 'utf8'),
        );
        const { seed, choices } = paths.find((path) => path.ending === 'E200');
        const data = { ...emptyBook(), volume: 0, language: locale, current: { seed, choices: [] } };
        await enter(page);
        await page.getByText('설정', { exact: true }).click();
        page.once('dialog', (dialog) => dialog.accept());
        await page.locator('input[type=file]').setInputFiles({
            name: 'game.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(data)),
        });
        await click(page, script.continue);

        const run = new Game(seed);
        const speech = page.locator('main [aria-live] p');
        async function verify(line, advance) {
            assert.ok((await speech.textContent()).includes(line), run.k + ' ' + line);
            assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), run.k);
            if (advance) await page.getByRole('button', { name: script.next }).click();
        }
        for (const id of [...choices, null]) {
            const beats = scene(run, locale, script);
            for (const [index, [, line]] of beats.entries()) await verify(line, index + 1 < beats.length);
            if (!id) break;
            await page
                .getByRole('button')
                .filter({ hasText: say(script, id) })
                .click();
            run.choose(id);
            const response = reaction(script, id);
            if (response) await verify(response, true);
        }
        assert.equal(run.k, 'E200');
        await page.locator('blockquote').getByText(script['E200.margin']).waitFor();
    });
}

void test('손상된 저장본을 열었던 탭도 다른 탭에서 복구한 최신 기록을 덮어쓸 수 없다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await page.evaluate(async () => {
        const db = await new Promise((resolve, reject) => {
            const request = indexedDB.open('sorsmea.royal');
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
        await new Promise((resolve, reject) => {
            const transaction = db.transaction('books', 'readwrite');
            transaction.objectStore('books').put({ revision: 3, raw: '{' }, 'current');
            transaction.oncomplete = resolve;
            transaction.onabort = () => reject(transaction.error);
        });
        db.close();
    });
    await page.reload();
    const second = await page.context().newPage();
    await second.goto(game);
    for (const tab of [page, second]) {
        await enter(tab);
        await tab.getByText(/임시로 진행/).waitFor();
        await tab.getByText('설정', { exact: true }).click();
    }
    async function importBackup(tab, line) {
        const data = { ...emptyBook(), current: { seed: 1, choices: [] }, line };
        tab.once('dialog', (dialog) => dialog.accept());
        await tab.locator('input[type=file]').setInputFiles({
            name: 'game.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(data)),
        });
    }
    await importBackup(page, 1);
    await click(page, '이어하기');
    const sentence = await page.locator('main [aria-live] p').innerText();
    await importBackup(second, 2);
    await second.getByText(/다른 탭에서 저장/).waitFor({ timeout: 5000 });
    await page.reload();
    await enter(page);
    await click(page, '이어하기');
    assert.equal(await page.locator('main [aria-live] p').innerText(), sentence);
});

void test('다른 언어 원고가 없어도 지금 읽던 대사와 저장 언어를 유지한다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await click(page, '시작하기');
    await next(page);
    const speech = page.locator('main [aria-live] p');
    const sentence = await speech.innerText();
    await page.route(chunk('en'), (route) => route.abort());
    await page.locator('main select').selectOption('en');
    await page.getByRole('alert').waitFor();
    assert.equal(await page.locator('main select').inputValue(), '');
    assert.equal(await speech.innerText(), sentence);
    await next(page);
    const following = await speech.innerText();
    await page.reload();
    await enter(page);
    await click(page, '이어하기');
    assert.equal(await speech.innerText(), following);
});

void test('저장된 언어의 원고가 누락돼도 백업을 내보내고 사이트 언어로 복귀한다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await click(page, '시작하기');
    await next(page);
    const speech = page.locator('main [aria-live] p');
    const sentence = await speech.innerText();
    await page.locator('main select').selectOption('en');
    await page.locator('main section[lang=en]').waitFor();
    await page.route(chunk('en'), (route) => route.abort());
    await page.reload();
    await click(page, '게임 열기');
    await page.getByRole('alert').waitFor();
    const download = page.waitForEvent('download');
    await click(page, '백업 저장');
    const backup = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    assert.equal(backup.language, 'en');
    assert.equal(backup.line, 1);
    await page.locator('main select').selectOption('');
    await click(page, '이어하기');
    assert.equal(await speech.innerText(), sentence);
});

void test('3D를 불러올 수 없을 때 글로 진행한다는 안내를 보조 기술에 알린다', async (t) => {
    const page = await open(t, game);
    await page.route('**/*.glb', (route) => route.abort());
    await enter(page);
    await click(page, '시작하기');
    await page
        .getByRole('status')
        .filter({ hasText: /3D를 불러올 수 없어/ })
        .waitFor();
    await next(page);
    await page
        .locator('main [aria-live]')
        .getByText(/무슨 소리냐/)
        .waitFor();
});

void test('3D가 중단되면 글로 진행하고 복구 직후 같은 대사에서 장면을 다시 그린다', async (t) => {
    const page = await open(t, game);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await enter(page);
    await click(page, '시작하기');
    const canvas = page.locator('main canvas[aria-hidden=true]');
    await canvas.waitFor();
    await canvas.evaluate((node) => {
        const gl = node.getContext('webgl2');
        window.contextControl = gl.getExtension('WEBGL_lose_context');
        window.contextControl.loseContext();
    });
    const notice = page.getByRole('status').filter({ hasText: /3D를 불러올 수 없어/ });
    await notice.waitFor();
    await next(page);
    const line = page.locator('main [aria-live] p');
    const sentence = await line.innerText();
    await canvas.evaluate((node) => {
        const gl = node.getContext('webgl2');
        for (const method of ['drawArrays', 'drawElements']) {
            const draw = gl[method];
            gl[method] = function (...args) {
                draw.apply(this, args);
                if (!this.isContextLost()) window.redrawn = true;
            };
        }
        window.contextControl.restoreContext();
    });
    await notice.waitFor({ state: 'hidden' });
    await page.waitForFunction(() => window.redrawn);
    assert.equal(await line.innerText(), sentence);
});

void test('공유를 취소하면 파일을 받지 않고, 지원 확인이나 전송에 실패하면 PNG로 저장한다', async (t) => {
    const page = await open(t, game);
    await enter(page);
    await page.getByText('설정', { exact: true }).click();
    const current = { seed: 1, choices: ['P01-1', 'P02-1', 'P05-1', 'P06-4', 'P09-1', 'P10-1'] };
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('input[type=file]').setInputFiles({
        name: 'game.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({ ...emptyBook(), current, line: 1 })),
    });
    await click(page, '이어하기');
    await page.getByText('공유', { exact: true }).first().click();
    const card = page.locator('main section details').first();
    await page.evaluate(() => {
        Object.defineProperty(navigator, 'canShare', {
            value: () => {
                if (window.mode === 'check') throw new TypeError();
                return window.mode !== 'unsupported';
            },
        });
        Object.defineProperty(navigator, 'share', {
            value: async () => {
                window.sent = window.mode;
                throw new DOMException('', window.mode);
            },
        });
        Object.defineProperty(navigator, 'clipboard', { value: undefined });
    });
    const downloads = [];
    page.on('download', (item) => downloads.push(item.suggestedFilename()));
    await click(page, '게임 링크 복사');
    assert.equal(await card.locator('output').textContent(), new URL(game, baseURL).href);
    const share = card.getByRole('button', { name: '공유', exact: true });
    await page.evaluate(() => {
        window.mode = 'AbortError';
    });
    await share.click();
    await page.waitForFunction(() => window.sent === 'AbortError');
    assert.equal(await card.locator('output').textContent(), '');
    for (const mode of ['check', 'unsupported', 'NotAllowedError']) {
        await page.evaluate((mode) => {
            window.mode = mode;
        }, mode);
        const download = page.waitForEvent('download');
        await share.click();
        await download;
    }
    assert.deepEqual(downloads, ['sorsmea.png', 'sorsmea.png', 'sorsmea.png']);
});
