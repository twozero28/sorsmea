import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const base = new URL('/', process.argv[2] ?? 'http://localhost:8000/').href;
// 목록과 사이트맵에서 같은 주소가 함께 빠진 경우도 검출한다.
const locales = [
    { prefix: '', lang: 'ko', og: 'ko_KR' },
    { prefix: '/en', lang: 'en', og: 'en_US' },
    { prefix: '/ja', lang: 'ja', og: 'ja_JP' },
    { prefix: '/zh', lang: 'zh-Hans', og: 'zh_CN' },
    { prefix: '/es', lang: 'es', og: 'es_ES' },
];
const slugs = [
    'date-calculator',
    'character-counter',
    'apartment-match',
    'random-picker',
    'discount-calculator',
    'percent-calculator',
    'timer',
    'split-bill',
    'unit-converter',
    'team-generator',
    'unit-price',
    'average-calculator',
    'stopwatch',
    'number-picker',
    'time-calculator',
    'd-day',
    'age-calculator',
    'lunar-calendar',
    'ladder',
    'qr-code',
    'photo-resizer',
    'korean-amount',
    'japanese-kana',
    'dont-write-that-down',
];
const address = (prefix, slug) => new URL(prefix + (slug ? '/tools/' + slug : '') || '/', base).href;
const browser = await chromium.launch({ channel: 'chrome' });

try {
    const page = await browser.newPage({ locale: 'ko-KR' });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const urls = await sitemap(page);
    const pages = locales.flatMap((locale) =>
        ['', ...slugs].map((slug) => ({ ...locale, slug, url: address(locale.prefix, slug) })),
    );
    assert.deepEqual(urls.sort(), pages.map(({ url }) => url).sort());
    const images = new Set();
    const titles = new Set();
    for (const { url, lang, og, prefix, slug } of pages) {
        const response = await page.goto(url);
        const home = !slug;
        assert.equal(response.status(), 200, url);
        assert.equal(page.url(), url);
        assert.doesNotMatch(response.headers()['x-robots-tag'] ?? '', /noindex|none/i);
        await page.waitForFunction(() => document.documentElement.dataset.textSize);
        const initial = await page.evaluate(metadata, await response.text());
        const current = await page.evaluate(metadata);
        assert.deepEqual(current, initial, url);
        assert.equal(current.url, url);
        assert.equal(current.h1, 1, url);
        assert.equal(current.lang, lang, url);
        assert.equal(current.og, og, url);
        assert.deepEqual(
            current.alternates,
            locales.map((other) => other.lang + ' ' + address(other.prefix, slug)).sort(),
            url,
        );
        if (home) {
            assert.deepEqual(current.tools, slugs.map((tool) => address(prefix, tool)).sort(), url);
        }
        assert.equal(current.image, new URL('share' + prefix + '/' + (slug || 'home') + '.jpg', base).href);
        assert.deepEqual(current.schema, home ? ['WebSite'] : ['BreadcrumbList', 'WebApplication']);
        images.add(current.image);
        titles.add(current.title);
        const size = await page.evaluate(async (src) => {
            const image = new Image();
            image.src = src;
            await image.decode();
            return [image.naturalWidth, image.naturalHeight];
        }, current.image);
        assert.deepEqual(size, [1200, 630], current.image);
    }
    assert.equal(images.size, urls.length);
    assert.equal(titles.size, urls.length);

    // Inertia로 이동할 때 이전 페이지의 구조화 데이터가 남지 않는지도 검사한다.
    for (const { prefix, lang } of locales) {
        const home = address(prefix);
        await page.goto(home);
        await page.waitForFunction(() => document.documentElement.dataset.textSize);
        if (!prefix) await checkIcons(page);
        const tool = address(prefix, 'date-calculator');
        await page.locator('main li a#date-calculator').click();
        await page.waitForURL(tool);
        await page.waitForFunction(() => document.querySelector('link[rel=canonical]')?.href === location.href);
        const current = await page.evaluate(metadata);
        assert.equal(current.lang, lang);
        assert.deepEqual(current.schema, ['BreadcrumbList', 'WebApplication']);
        assert.equal(await page.locator('meta[name$="-site-verification"]').count(), 0);
        await page
            .locator('header a[href="' + (prefix || '/') + '"]')
            .first()
            .click();
        await page.waitForURL(home);
        await page.waitForFunction(() => document.querySelector('link[rel=canonical]')?.href === location.href);
        assert.deepEqual((await page.evaluate(metadata)).schema, ['WebSite']);
    }
    assert.deepEqual(errors, []);
    console.log('검색 페이지 ' + urls.length + '개, 공유 이미지 ' + images.size + '개, SSR과 Inertia 이동 검증 완료');
} finally {
    await browser.close();
}

async function checkIcons(page) {
    const icons = await page
        .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
        .evaluateAll((links) => links.map((link) => link.href));
    const manifest = await page.locator('link[rel="manifest"]').getAttribute('href');
    const response = await page.request.get(new URL(manifest, base).href);
    assert.equal(response.status(), 200);
    assert.match(response.headers()['content-type'], /^application\/manifest\+json/);
    for (const icon of (await response.json()).icons) icons.push(new URL(icon.src, base).href);
    for (const file of [
        'favicon.svg',
        'favicon.ico',
        'favicon-96x96.png',
        'apple-touch-icon.png',
        'icon-192.png',
        'icon-512.png',
    ]) {
        const url = base + file;
        assert.ok(icons.includes(url), file);
        const image = await page.request.get(url);
        assert.equal(image.status(), 200, file);
        assert.match(image.headers()['content-type'], /^image\//, file);
    }
}

async function sitemap(page) {
    const robots = await page.request.get(base + 'robots.txt');
    assert.equal(robots.status(), 200);
    assert.match(robots.headers()['content-type'], /^text\/plain/);
    const rules = await robots.text();
    assert.match(rules, /^Allow: \/$/m);
    assert.doesNotMatch(rules, /^Disallow: \/$/m);
    assert.ok(rules.includes('Sitemap: ' + base + 'sitemap.xml'));
    const xml = await page.request.get(base + 'sitemap.xml');
    assert.equal(xml.status(), 200);
    assert.match(xml.headers()['content-type'], /^application\/xml/);
    const urls = await page.evaluate(
        (source) => {
            const doc = new DOMParser().parseFromString(source, 'application/xml');
            if (
                doc.querySelector('parsererror') ||
                doc.documentElement.namespaceURI !== 'http://www.sitemaps.org/schemas/sitemap/0.9'
            )
                throw Error('사이트맵 XML을 확인하세요.');
            return Array.from(doc.querySelectorAll('url > loc'), (loc) => loc.textContent);
        },
        await xml.text(),
    );
    assert.ok(urls.includes(base) && urls.length > 1);
    assert.ok(urls.every((url) => new URL(url).origin === new URL(base).origin));
    return urls;
}

function metadata(source) {
    const doc = source ? new DOMParser().parseFromString(source, 'text/html') : document;
    const url = doc.querySelector('link[rel=canonical]')?.href;
    const image = doc.querySelector('meta[property="og:image"]')?.content;
    const description = doc.querySelector('meta[name=description]')?.content;
    if (
        !doc.title ||
        !description ||
        !url ||
        !image ||
        doc.querySelector('meta[name=robots]')?.content.match(/noindex|none/i)
    ) {
        throw Error('색인 상태와 대표 주소, 제목, 설명, 공유 이미지를 확인하세요.');
    }
    for (const [key, value] of Object.entries({
        'og:url': url,
        'og:title': doc.title,
        'og:description': description,
        'twitter:card': 'summary_large_image',
        'twitter:title': doc.title,
        'twitter:description': description,
        'twitter:image': image,
    })) {
        const tags = doc.querySelectorAll('meta[name="' + key + '"],meta[property="' + key + '"]');
        if (tags.length !== 1 || tags[0].content !== value) throw Error(url + ' ' + key);
    }
    const schema = Array.from(
        doc.querySelectorAll('script[type="application/ld+json"]'),
        (tag) => JSON.parse(tag.textContent)['@type'],
    ).sort((a, b) => a.localeCompare(b));
    const alternates = Array.from(
        doc.querySelectorAll('link[rel="alternate"][hreflang]'),
        (node) => node.hreflang + ' ' + node.href,
    ).sort();
    const tools = Array.from(doc.querySelectorAll('main li a[id]'), (node) => String(node.href)).sort();
    const lang = doc.documentElement.lang;
    const og = doc.querySelector('meta[property="og:locale"]')?.content;
    return {
        title: doc.title,
        description,
        url,
        image,
        h1: doc.querySelectorAll('h1').length,
        schema,
        alternates,
        tools,
        lang,
        og,
    };
}
