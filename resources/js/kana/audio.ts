import { useCallback, useEffect, useRef, useState } from 'react';
import { withLocalLock } from '../tools/local';
import { items } from './catalog.ts';

const previousCache = 'sorsmea-kana-v1';
const cacheName = 'sorsmea-kana-v2';
const url = (key: string) => '/kana/v2/' + items[key].sound + '.mp3';
const files = [...new Set(Object.keys(items).map(url))];

async function load(path: string, signal?: AbortSignal) {
    const response = await fetch(path, {
        credentials: 'omit',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    });
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) throw new Error('음성 파일 오류');
    return response;
}

async function hasPreviousAudio() {
    // 이전 버전은 학습 화면을 열기만 해도 빈 캐시를 만들었다.
    if (!(await caches.has(previousCache))) return false;
    const cache = await caches.open(previousCache);
    return (await cache.keys()).length > 0;
}

export function useDownload() {
    const [count, setCount] = useState(0);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [updating, setUpdating] = useState(false);

    const sync = useCallback(async (mode: 'check' | 'download' | 'remove') => {
        if (!window.caches) {
            setError('이 브라우저에서는 음성을 저장할 수 없어요.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            await withLocalLock(cacheName, async () => {
                if (mode === 'remove') {
                    await caches.delete(previousCache);
                    await caches.delete(cacheName);
                    setUpdating(false);
                    setCount(0);
                    return;
                }

                const cache = await caches.open(cacheName);
                const saved = new Set((await cache.keys()).map((entry) => new URL(entry.url).pathname));
                const missing = files.filter((path) => !saved.has(path));
                setCount(files.length - missing.length);

                const previous = await hasPreviousAudio();
                setUpdating(previous);
                if (mode === 'check' && (!previous || !navigator.onLine)) return;

                for (let i = 0; i < missing.length; i += 5) {
                    const batch = await Promise.allSettled(
                        missing.slice(i, i + 5).map(async (path) => cache.put(path, await load(path))),
                    );
                    setCount((n) => n + batch.filter((r) => r.status === 'fulfilled').length);
                    if (batch.some((r) => r.status === 'rejected')) throw new Error('일부 파일 누락');
                }

                if (previous) await caches.delete(previousCache);
                setUpdating(false);
            });
        } catch {
            setError(mode === 'remove' ? '음성을 삭제하지 못했어요.' : '저장 공간과 연결을 확인하고 다시 받아 주세요.');
        } finally {
            setBusy(false);
        }
    }, []);

    useEffect(() => {
        const check = () => void sync('check');
        check();
        window.addEventListener('online', check);
        return () => window.removeEventListener('online', check);
    }, [sync]);

    return { busy, count, total: files.length, error, updating, sync };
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
