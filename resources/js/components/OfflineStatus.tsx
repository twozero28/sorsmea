import { useEffect, useState } from 'react';
import { Button } from 'react-aria-components';
import styles from '../layouts/SiteLayout.module.css';

const messages = {
    loading: '오프라인 준비 중',
    ready: '오프라인 준비 완료',
    waiting: '새 버전을 준비했어요. 모든 Sorsmea 탭을 닫고 다시 열어 주세요.',
    error: '오프라인 준비 실패',
};
type State = keyof typeof messages;

function check(worker: ServiceWorker, script: string) {
    return new Promise<'ready' | 'mismatch' | 'error'>((resolve) => {
        const channel = new MessageChannel();
        function finish(result: 'ready' | 'mismatch' | 'error') {
            window.clearTimeout(timeout);
            channel.port1.close();
            resolve(result);
        }
        const timeout = window.setTimeout(() => finish('error'), 30000);
        channel.port1.onmessage = ({ data }) => finish(data);
        worker.postMessage({ type: 'check', script }, [channel.port2]);
    });
}

async function prepare(): Promise<State> {
    const script = Array.from(document.scripts).find(
        (el) => el.type === 'module' && /\/build\/assets\/app-/.test(el.src),
    );
    if (!script) return 'error';
    const path = new URL(script.src).pathname;
    // CDN에서도 현재 앱과 같은 빌드의 서비스 워커를 받도록 캐시 주소를 구분한다.
    const workerUrl = '/sw.js?app=' + encodeURIComponent(path);
    const registration = await navigator.serviceWorker.register(workerUrl, { updateViaCache: 'none' });
    if (registration.active) {
        const status = await check(registration.active, path);
        if (status !== 'mismatch') return status;

        // register()는 기존 워커를 즉시 반환할 수 있어 새 화면과 버전이 다르면 업데이트를 기다린다.
        if (registration.waiting && (await check(registration.waiting, path)) === 'ready') return 'waiting';
        if (!registration.installing) await registration.update();
    }
    const worker = registration.installing;
    if (worker) {
        await new Promise<void>((resolve) => {
            function changed() {
                if (
                    worker?.state === 'redundant' ||
                    worker?.state === 'activated' ||
                    (worker?.state === 'installed' && registration.active)
                ) {
                    worker.removeEventListener('statechange', changed);
                    resolve();
                }
            }
            worker.addEventListener('statechange', changed);
            changed();
        });
    }
    const active = registration.active;
    if (!active) return 'error';
    const status = await check(active, path);
    if (status !== 'mismatch') return status;

    // 열려 있는 구버전 탭의 캐시로 새 화면의 준비 상태를 판정하지 않는다.
    const waiting = registration.waiting;
    if (waiting && (await check(waiting, path)) === 'ready') return 'waiting';
    return 'error';
}

let pending: Promise<State> | undefined;
export default function OfflineStatus() {
    const [state, setState] = useState<State>();
    function start() {
        if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
        setState('loading');
        pending ??= prepare().catch(() => 'error' as const);
        void pending.then((result) => {
            if (result !== 'ready') pending = undefined;
            setState(result);
        });
    }
    useEffect(() => {
        start();
    }, []);
    if (!state) return null;
    return (
        <footer className={styles.offline}>
            <span role="status">{messages[state]}</span>
            {state === 'error' && <Button onPress={start}>다시 시도</Button>}
        </footer>
    );
}
