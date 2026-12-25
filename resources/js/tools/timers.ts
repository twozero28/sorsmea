import { useEffect, useState } from 'react';
import { remaining } from './clock.ts';
import { changeTimers, observeTimers, type TimerEntry } from './timerStore.ts';

let soundContext: AudioContext | undefined;

export function timeLeft(item: TimerEntry, now: number) {
    return item.deadline === null ? item.left : remaining(item.deadline, now);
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
    const [temporary, setTemporary] = useState(false);
    useEffect(
        () =>
            observeTimers((items, inMemory) => {
                setNow(Date.now());
                setTimers(items);
                setTemporary(inMemory);
            }),
        [],
    );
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
    return { timers, now, temporary };
}

// 소리를 낼 수 없는 탭은 다른 탭의 알림 기한이 끝날 때까지 완료 표시만 한다.
function canFinish(item: TimerEntry, now: number) {
    if (item.deadline === null || item.deadline > now) return false;
    return !item.sound || soundReady() || now - item.deadline >= grace;
}

function finishTimers() {
    let audible = false;
    void changeTimers((items) => {
        const now = Date.now();
        if (!items.some((item) => canFinish(item, now))) return null;
        return items.map((item) => {
            if (!canFinish(item, now)) return item;
            if (item.sound && item.deadline !== null && now - item.deadline < grace) audible = true;
            return { ...item, deadline: null, left: 0 };
        });
    }).then((changed) => {
        // 완료 처리를 실제로 저장한 탭만 알린다.
        if (changed && audible && soundContext?.state === 'running') ring(soundContext);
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
