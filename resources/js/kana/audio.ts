import { useEffect, useRef, useState } from 'react';
import { items } from './catalog.ts';

const cacheName = 'sorsmea-kana-v1';
const url = (key: string) => '/kana/v1/' + items[key].sound + '.mp3';
const files = [...new Set(Object.keys(items).map(url))];

async function load(path: string, signal?: AbortSignal) {
    const response = await fetch(path, {
        credentials: 'omit',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    });
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) throw new Error('음성 파일 오류');
    return response;
}

export function useDownload() {
    const [count, setCount] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    useEffect(() => {
        if (!window.caches) return;
        void caches
            .open(cacheName)
            .then((cache) => cache.keys())
            .then((keys) => {
                const paths = new Set(keys.map((entry) => new URL(entry.url).pathname));
                setCount(files.filter((path) => paths.has(path)).length);
            })
            .catch(() => setError('이 브라우저에서는 음성을 저장할 수 없어요.'));
    }, []);
    async function change(remove: boolean) {
        setBusy(true);
        setError('');
        try {
            if (remove) {
                await caches.delete(cacheName);
                setCount(0);
                return;
            }
            const cache = await caches.open(cacheName);
            setCount(0);
            for (let i = 0; i < files.length; i += 5) {
                const batch = await Promise.allSettled(
                    files.slice(i, i + 5).map(async (path) => {
                        if (!(await cache.match(path))) await cache.put(path, await load(path));
                    }),
                );
                setCount((n) => n + batch.filter((r) => r.status === 'fulfilled').length);
                if (batch.some((r) => r.status === 'rejected')) throw new Error('일부 파일 누락');
            }
        } catch {
            setError(remove ? '음성을 삭제하지 못했어요.' : '저장 공간과 연결을 확인하고 다시 받아 주세요.');
        } finally {
            setBusy(false);
        }
    }
    return { busy, count, total: files.length, error, change };
}

export function useVoice() {
    const active = useRef<{ audio: HTMLAudioElement; controller: AbortController; source?: string } | null>(null);
    const [failed, setFailed] = useState(false);
    function stop() {
        const entry = active.current;
        active.current = null;
        if (!entry) return;
        entry.controller.abort();
        entry.audio.pause();
        if (entry.source) URL.revokeObjectURL(entry.source);
    }
    useEffect(() => {
        function onHide() {
            if (document.hidden) stop();
        }
        document.addEventListener('visibilitychange', onHide);
        return () => {
            stop();
            document.removeEventListener('visibilitychange', onHide);
        };
    }, []);
    async function play(key: string, onFailure?: () => void, onReady?: () => void) {
        stop();
        setFailed(false);
        const audio = new Audio();
        const controller = new AbortController();
        active.current = { audio, controller };
        try {
            const path = url(key);
            const cached = await window.caches?.match(path, { cacheName }).catch(() => undefined);
            const data = await (cached ?? (await load(path, controller.signal))).blob();
            if (active.current?.audio !== audio) return;
            active.current.source = URL.createObjectURL(data);
            audio.src = active.current.source;
            await audio.play();
            if (active.current?.audio === audio) onReady?.();
        } catch {
            if (active.current?.audio !== audio) return;
            setFailed(true);
            onFailure?.();
        }
    }
    return { play, stop, failed };
}
export type Voice = ReturnType<typeof useVoice>;
