const build = self.build;
const prefix = 'sorsmea-public-';
const bundle = prefix + build.version;
const index = '/offline-directory';
const assets = new Set(build.assets);

self.addEventListener('install', (event) => event.waitUntil(install()));

async function install() {
    try {
        await prepare();
    } catch (error) {
        await caches.delete(bundle);
        throw error;
    }
    // 대기 버전 교체 시 현재 탭이 쓰는 버전과 새 버전만 남긴다.
    self.registration.active?.postMessage({ type: 'prepared', bundle });
}

async function prune(keep) {
    for (const key of await caches.keys()) {
        if (key.startsWith(prefix) && key !== bundle && key !== keep) await caches.delete(key);
    }
}

async function prepare() {
    // 서버에서 받은 세션, 헤더, HTML은 버리고 공개 도구 목록만 보관한다.
    const response = await fetch('/', { credentials: 'omit', cache: 'no-store' });
    const html = await response.text();
    const match = html.match(/<script data-page="app" type="application\/json">([\s\S]+?)<\/script>/);
    if (!response.ok || !match || !html.includes(build.script)) throw new Error('앱 버전을 확인할 수 없어요.');
    const { props, version } = JSON.parse(match[1]);
    const tools = props.tools;
    if (!tools?.length || tools.some((tool) => !build.components.includes(tool.component)))
        throw new Error('도구 목록과 빌드가 일치하지 않아요.');
    const cache = await caches.open(bundle);
    await cache.addAll(build.assets);
    await cache.put(index, Response.json({ tools, version }));
}

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            await prune();
            await self.clients.claim();
        })(),
    );
});

self.addEventListener('message', (event) => {
    if (event.data?.type === 'prepared' && event.source instanceof ServiceWorker) {
        event.waitUntil(prune(event.data.bundle));
        return;
    }
    if (event.data?.type !== 'check') return;
    if (event.data.script !== build.script) {
        event.ports[0].postMessage('mismatch');
        return;
    }
    event.waitUntil(
        (async () => {
            const cache = await caches.open(bundle);
            const saved = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
            if (!saved.has(index) || build.assets.some((path) => !saved.has(path))) await prepare();
            event.ports[0].postMessage('ready');
        })().catch(() => event.ports[0].postMessage('error')),
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (assets.has(url.pathname) && !url.search) {
        event.respondWith(caches.match(request, { cacheName: bundle }).then((hit) => hit || fetch(request)));
    } else if (
        (request.mode === 'navigate' || request.headers.has('X-Inertia')) &&
        (url.pathname === '/' || /^\/tools\/[a-z0-9-]+$/.test(url.pathname))
    ) {
        event.respondWith(navigate(request, url));
    }
});

async function navigate(request, url) {
    let response;
    try {
        response = await fetch(request);
        if (![502, 503, 504].includes(response.status)) return response;
    } catch {
        // 연결이 끊긴 경우와 일시적인 서버 중단은 같은 공개 화면으로 복구한다.
    }
    return offlinePage(url, request.headers.has('X-Inertia'), response);
}

async function offlinePage(url, inertia, response) {
    const data = await caches.match(index, { cacheName: bundle });
    if (!data) return response ?? Response.error();
    const { tools, version } = await data.json();
    const tool = tools.find((item) => '/tools/' + item.slug === url.pathname);
    if (!tool && url.pathname !== '/') return new Response('도구를 찾지 못했어요.', { status: 404 });
    const title = (tool?.name ?? '생활 계산기와 일상 도구') + ' · Sorsmea';
    const props = { errors: {}, name: 'Sorsmea', head: ['<title data-inertia="title">' + title + '</title>'] };
    if (tool) {
        props.tool = tool;
        props.today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
    } else props.tools = tools;
    const page = { component: tool?.component ?? 'Welcome', props, url: url.pathname + url.search, version };
    if (inertia) return Response.json(page, { headers: { 'X-Inertia': 'true' } });
    const initial = JSON.stringify(page).replaceAll('<', '\\u003c');
    const styles = build.styles.map((file) => '<link rel="stylesheet" href="' + file + '">').join('');
    return new Response(
        `<!doctype html><html lang="ko"><head><meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        ${build.theme}<link rel="manifest" href="/site.webmanifest">${props.head[0]}${styles}<script type="module" src="${build.script}"></script></head>
        <body><script data-page="app" type="application/json">${initial}</script><div id="app"></div></body></html>`,
        { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    );
}
