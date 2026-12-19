import { createHash } from 'node:crypto';
import { glob, readFile, readdir, writeFile } from 'node:fs/promises';

// 글꼴 전체 대신 화면에 쓰이는 문자와 겹치는 유니코드 범위만 미리 받는다.
async function interfaceFonts(styles, catalog) {
    const fonts = new Set();
    let source = catalog;
    for await (const file of glob('resources/js/**/*.{ts,tsx}')) source += await readFile(file, 'utf8');
    const points = new Set([...source].map((char) => char.codePointAt(0)));
    for (const file of styles) {
        const css = await readFile('public/build/' + file, 'utf8');
        for (const [face] of css.matchAll(/@font-face\s*\{[^}]+\}/g)) {
            const path = face.match(/\/build\/assets\/[\w.-]+\.woff2/)?.[0];
            if (!path) continue;
            const ranges = [...face.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi)];
            if (
                !ranges.length ||
                ranges.some(([, start, end = start]) => {
                    const low = parseInt(start, 16),
                        high = parseInt(end, 16);
                    return points.values().some((code) => code >= low && code <= high);
                })
            )
                fonts.add(path);
        }
    }
    return [...fonts];
}

const manifest = JSON.parse(await readFile('public/build/manifest.json', 'utf8'));
const entry = manifest['resources/js/app.tsx'];
const files = (await readdir('public/build/assets')).filter((name) => /\.(?:js|css|webp)$/.test(name));
const catalog = await readFile('src/tools.rs', 'utf8');
const icons = [
    '/icon-192.png',
    '/icon-512.png',
    '/site.webmanifest',
    '/favicon.ico',
    '/favicon.svg',
    '/apple-touch-icon.png',
];
const template = await readFile('resources/views/app.html', 'utf8');
const theme = template.match(/<script id="initial-theme">[\s\S]*?<\/script>/)?.[0];
if (!theme) throw new Error('초기 화면 테마를 찾지 못했어요.');
const config = {
    theme,
    script: '/build/' + entry.file,
    styles: entry.css.map((file) => '/build/' + file),
    components: entry.dynamicImports.map((path) => manifest[path].name),
    assets: [...files.map((name) => '/build/assets/' + name), ...(await interfaceFonts(entry.css, catalog)), ...icons],
};
const worker = await readFile('resources/offline.js', 'utf8');
const hash = createHash('sha256').update(JSON.stringify(config)).update(worker).update(catalog);
for (const file of icons) hash.update(await readFile('public' + file));
const version = hash.digest('hex').slice(0, 16);
await writeFile('public/sw.js', 'self.build = ' + JSON.stringify({ ...config, version }) + ';\n' + worker);
