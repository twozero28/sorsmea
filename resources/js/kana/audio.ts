import { useEffect, useRef, useState } from 'react';
import { items } from './catalog.ts';

const url = (key: string) => '/kana/v2/' + items[key].sound + '.mp3';
async function load(path: string, signal?: AbortSignal) {
    const response = await fetch(path, {
        credentials: 'omit',
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000),
    });
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) throw new Error('음성 파일 오류');
    return response;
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
            const data = await (await load(path, controller.signal)).blob();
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
