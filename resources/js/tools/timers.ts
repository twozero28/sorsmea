import { useEffect, useState } from 'react';
import { remaining } from './clock.ts';
import { readLocal, writeLocal, withLocalLock } from './local.ts';

export interface TimerEntry {
    id: string;
    title: string;
    sound: boolean;
    deadline: number | null;
    left: number;
}
const key = 'sorsmea.timers';
const eventName = 'sorsmea-timers';
let soundContext: AudioContext | undefined;

export function timeLeft(item: TimerEntry, now: number) {
    return item.deadline === null ? item.left : remaining(item.deadline, now);
}

function isTimer(value: unknown): value is TimerEntry {
    if (!value || typeof value !== 'object') return false;
    const item = value as Partial<TimerEntry>;
    return (
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.sound === 'boolean' &&
        (item.deadline === null || Number.isFinite(item.deadline)) &&
        typeof item.left === 'number' &&
        item.left >= 0
    );
}

function load() {
    return readLocal<unknown[]>(key, [], Array.isArray).filter(isTimer);
}
function persist(items: TimerEntry[]) {
    const saved = writeLocal(key, items);
    window.dispatchEvent(new Event(eventName));
    return saved;
}

export function changeTimers(update: (previous: TimerEntry[]) => TimerEntry[]) {
    return withLocalLock(key, () => persist(update(load())));
}

const soundEvent = 'sorsmea-sound';
const grace = 3000;
function soundReady() {
    return soundContext?.state === 'running';
}

export function useSoundReady() {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        function sync() {
            setReady(soundReady());
        }
        sync();
        window.addEventListener(soundEvent, sync);
        return () => window.removeEventListener(soundEvent, sync);
    }, []);
    return ready;
}

export function useTimers() {
    const [timers, setTimers] = useState<TimerEntry[]>([]);
    const [now, setNow] = useState(0);
    useEffect(() => {
        function sync() {
            setNow(Date.now());
            setTimers(load());
        }
        sync();
        window.addEventListener('storage', sync);
        window.addEventListener(eventName, sync);
        return () => {
            window.removeEventListener('storage', sync);
            window.removeEventListener(eventName, sync);
        };
    }, []);
    useEffect(() => {
        if (!timers.some((item) => item.deadline !== null)) return;
        function tick() {
            const time = Date.now();
            setNow(time);
            if (timers.some((item) => canFinish(item, time))) {
                finishTimers();
            }
        }
        const handle = window.setInterval(tick, 250);
        document.addEventListener('visibilitychange', tick);
        tick();
        return () => {
            window.clearInterval(handle);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [timers]);
    return { timers, now };
}

// 소리를 낼 수 없는 탭은 다른 탭의 알림 기한이 끝날 때까지 완료 표시만 한다.
function canFinish(item: TimerEntry, now: number) {
    if (item.deadline === null || item.deadline > now) return false;
    return !item.sound || soundReady() || now - item.deadline >= grace;
}

function finishTimers() {
    void withLocalLock(key, () => {
        const now = Date.now();
        const items = load();
        const expired = items.filter((item) => canFinish(item, now));
        if (!expired.length) return;
        persist(items.map((item) => (canFinish(item, now) ? { ...item, deadline: null, left: 0 } : item)));
        if (
            soundContext?.state === 'running' &&
            expired.some((item) => item.sound && item.deadline !== null && now - item.deadline < grace)
        )
            ring(soundContext);
    });
}

function notifySoundChange() {
    window.dispatchEvent(new Event(soundEvent));
}
export async function enableSound() {
    if (!soundContext || soundContext.state === 'closed') {
        soundContext = new AudioContext();
        soundContext.addEventListener('statechange', notifySoundChange);
    }
    await soundContext.resume();
    notifySoundChange();
}
function ring(audio: AudioContext) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.connect(gain).connect(audio.destination);
    const start = audio.currentTime;
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0, start);
    for (const delay of [0, 0.45, 0.9]) {
        gain.gain.linearRampToValueAtTime(0.16, start + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.4);
    }
    tone.start(start);
    tone.stop(start + 1.4);
}
