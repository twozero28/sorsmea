import '../css/app.css';
import { createInertiaApp, router } from '@inertiajs/react';

void createInertiaApp({
    serverHead: true,
    progress: {
        color: '#B33816',
    },
});

if (import.meta.env.DEV && typeof document !== 'undefined') {
    document.addEventListener('laravel:restarted', (event) => {
        event.preventDefault();
        router.reload();
    });
}

// 워커가 이미 해제됐거나 이전 탭이 음성 캐시를 다시 만든 경우도 재방문 시 정리한다.
async function retireOfflineStorage() {
    if ('serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration('/');
        const url = registration?.active?.scriptURL;
        if (registration && url && new URL(url).pathname === '/sw.js') await registration.unregister();
    }
    if (!('caches' in window)) return;
    for (const name of await caches.keys()) {
        if (name.startsWith('sorsmea-public-') || name === 'sorsmea-kana-v1' || name === 'sorsmea-kana-v2') {
            await caches.delete(name);
        }
    }
}
if (typeof window !== 'undefined') {
    void retireOfflineStorage().catch(() => {
        // 저장소 접근이 차단된 경우에도 도구는 계속 사용할 수 있다.
    });
}
