import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

import catalogText from '../resources/locales/catalog.json' with { type: 'json' };

const home = {
    slug: 'home',
    name: '생활 계산기와 일상 도구',
    category: 'sorsmea.com',
    description: '회원가입 없이 바로 쓰는 계산기, 생활 도구와 뽑기',
};

const pictures = { 계산기: 'market', '생활 도구': 'desk', 재미: 'festival', '언어 공부': 'desk' };

async function catalog() {
    const response = await fetch(process.argv[2] ?? 'http://localhost:8000/');
    const html = await response.text();
    const match = html.match(/<script data-page="app" type="application\/json">([\s\S]+?)<\/script>/);
    if (!response.ok || !match) throw new Error('실행 중인 Sorsmea 홈 주소를 확인하세요.');
    const { component, props } = JSON.parse(match[1]);
    if (component !== 'Welcome' || !props.tools?.length) throw new Error('도구 목록을 찾지 못했어요.');
    return [home, ...props.tools];
}

async function cards(page, tools, lang) {
    const directory = lang === 'ko' ? 'public/share' : 'public/share/' + lang;
    await mkdir(directory, { recursive: true });
    await page.goto(new URL('./share.html', import.meta.url).href);
    for (const tool of tools) {
        if (!/^[a-z0-9-]+$/.test(tool.slug)) throw new Error('도구 주소를 확인하세요.');
        const picture = ['home', 'date-calculator'].includes(tool.slug) ? 'valley' : pictures[tool.category];
        await page.evaluate(
            async ({ tool, picture, lang, translation }) => {
                document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : lang;
                if (translation) {
                    [tool.name, tool.description] = translation;
                    tool.category = 'sorsmea.com/' + lang;
                }
                document.querySelector('span').textContent = tool.category;
                document.querySelector('h1').textContent = tool.name;
                document.querySelector('p').textContent = tool.description;
                const image = document.querySelector('img');
                image.src = '../resources/images/' + picture + '.webp';
                await image.decode();
                const title = document.querySelector('h1');
                const description = document.querySelector('p');
                for (const { node, size } of [
                    { node: title, size: 88 },
                    { node: description, size: 36 },
                ]) {
                    node.style.fontSize = size + 'px';
                    await document.fonts.ready;
                    for (let scale = size; node.clientHeight > size * 1.5 && scale > 20; scale -= 2)
                        node.style.fontSize = scale + 'px';
                }
                if (document.body.scrollWidth > innerWidth || image.getBoundingClientRect().bottom > innerHeight) {
                    throw new Error(tool.name + ' 공유 이미지에 글자가 넘칩니다.');
                }
            },
            { tool, picture, lang, translation: catalogText[tool.slug]?.[lang] },
        );
        await page.screenshot({ path: directory + '/' + tool.slug + '.jpg', quality: 91 });
    }
}

// ICO 디렉터리의 각 항목은 같은 파일에 들어 있는 PNG의 크기와 시작 위치를 가리킨다.
function ico(images) {
    const header = Buffer.alloc(6 + 16 * images.length);
    header.writeUInt16LE(1, 2);
    header.writeUInt16LE(images.length, 4);
    let offset = header.length;
    for (const [i, image] of images.entries()) {
        const entry = 6 + 16 * i;
        const size = image.readUInt32BE(16);
        header[entry] = header[entry + 1] = size;
        header.writeUInt16LE(1, entry + 4);
        header.writeUInt16LE(32, entry + 6);
        header.writeUInt32LE(image.length, entry + 8);
        header.writeUInt32LE(offset, entry + 12);
        offset += image.length;
    }
    return Buffer.concat([header, ...images]);
}

async function icons(page) {
    const source = new URL('../public/favicon.svg', import.meta.url).href;
    await page.goto(source);
    const small = [];
    for (const size of [16, 32, 48, 96, 180, 192, 512]) {
        await page.setViewportSize({ width: size, height: size });
        const image = await page.screenshot({ omitBackground: true });
        if (size <= 48) small.push(image);
        else {
            const file = { 96: 'favicon-96x96', 180: 'apple-touch-icon' }[size] ?? 'icon-' + size;
            await writeFile('public/' + file + '.png', image);
        }
    }
    await writeFile('public/favicon.ico', ico(small));
}

const tools = await catalog();
const browser = await chromium.launch({ channel: 'chrome' });
try {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, locale: 'ko-KR' });
    for (const lang of ['ko', 'en', 'ja', 'zh', 'es']) await cards(page, tools, lang);
    await icons(page);
    console.log('공유 이미지 ' + tools.length * 5 + '개와 아이콘을 생성했습니다.');
} finally {
    await browser.close();
}
