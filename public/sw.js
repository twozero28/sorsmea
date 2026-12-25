// 이전 버전에서 등록한 /sw.js?app=… 주소에도 이 파일을 제공한다.
self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const names = await caches.keys();
            for (const name of names) {
                if (name.startsWith('sorsmea-public-') || name === 'sorsmea-kana-v1' || name === 'sorsmea-kana-v2') {
                    await caches.delete(name);
                }
            }
            await self.registration.unregister();
        })(),
    );
});
