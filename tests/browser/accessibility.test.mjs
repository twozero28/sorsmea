import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { chromium } from 'playwright-core';

const baseURL = process.env.BROWSER_BASE_URL ?? 'http://localhost:8000';
const axe = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

void test('홈과 모든 도구의 두 테마에서 대비와 접근성, 큰 글씨의 화면 너비를 확인한다', async (t) => {
    const browser = await chromium.launch({ channel: 'chrome' });
    t.after(() => browser.close());
    const page = await browser.newPage({
        baseURL,
        locale: 'ko-KR',
        reducedMotion: 'reduce',
        viewport: { width: 320, height: 770 },
    });
    await page.goto('/');
    await page.waitForSelector('html[data-text-size]');
    const urls = await page.locator('main li a').evaluateAll((nodes) => nodes.map((node) => node.pathname));
    assert.equal(urls.length, 23);
    const failures = [];
    for (const path of ['/', ...urls]) {
        await page.goto(path);
        await page.waitForSelector('html[data-text-size]');
        await page.addScriptTag({ path: axe });
        for (const theme of ['light', 'dark']) {
            await page.getByLabel('화면 테마').selectOption(theme);
            await page.waitForSelector('html[data-theme="' + theme + '"]');
            for (const width of [320, 390, 720, 1440]) {
                await page.setViewportSize({ width, height: 770 });
                for (const level of [100, 115, 130]) {
                    const overflow = await page.evaluate((size) => {
                        const html = document.documentElement;
                        html.dataset.textSize = String(size);
                        html.style.fontSize = size + '%';
                        return html.scrollWidth > html.clientWidth;
                    }, level);
                    if (overflow) failures.push({ path, theme, width, level });

                    if (level !== 100 || (width !== 320 && width !== 1440)) continue;
                    const issues = await page.evaluate(async () => {
                        await document.fonts.ready;
                        const report = await window.axe.run({
                            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
                        });
                        return report.violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
                    });
                    if (issues.length) failures.push({ path, theme, width, issues });
                }
            }
        }
    }
    assert.deepEqual(failures, []);
});
