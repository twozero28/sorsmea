import { readLocal } from './local.ts';

export interface TimerEntry {
    id: string;
    title: string;
    sound: boolean;
    deadline: number | null;
    left: number;
}

type Update = (items: TimerEntry[]) => TimerEntry[] | null;
type Listener = (items: TimerEntry[], temporary: boolean) => void;

const key = 'sorsmea.timers';
const signal = key + '.changed';
const listeners = new Set<Listener>();
let channel: BroadcastChannel | undefined;
let current: TimerEntry[] = [];
let temporary = false;
let pending = Promise.resolve(false);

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

function openDatabase() {
    return new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(key, 1);
        let migrated = false;
        request.onupgradeneeded = () => {
            // 최초 생성 트랜잭션에서만 이전 목록을 옮겨 삭제한 타이머가 다시 생기지 않게 한다.
            const items = readLocal<unknown[]>(key, [], Array.isArray).filter(isTimer);
            request.result.createObjectStore('timers').put(items, 'list');
            migrated = items.length > 0;
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
            if (migrated) {
                try {
                    localStorage.removeItem(key);
                } catch {
                    // 이전 사본을 지우지 못해도 다음에 다시 가져오지 않는다.
                }
            }
            resolve(request.result);
        };
    });
}

async function transact(update?: Update) {
    const db = await openDatabase();
    try {
        return await new Promise<{ items: TimerEntry[]; changed: boolean }>((resolve, reject) => {
            // 탭별 localStorage 캐시는 잠금을 얻어도 이전 값일 수 있다. 읽기부터 저장까지 한 트랜잭션에서 처리한다.
            const tx = db.transaction('timers', update ? 'readwrite' : 'readonly');
            const store = tx.objectStore('timers');
            const request = store.get('list');
            let items: TimerEntry[] = [];
            let changed = false;
            request.onsuccess = () => {
                items = Array.isArray(request.result) ? request.result.filter(isTimer) : [];
                const next = update?.(items);
                if (next) {
                    store.put(next, 'list');
                    items = next;
                    changed = true;
                }
            };
            tx.oncomplete = () => resolve({ items, changed });
            tx.onabort = () => reject(tx.error);
        });
    } finally {
        db.close();
    }
}

async function applyUpdate(update?: Update) {
    if (!temporary) {
        try {
            const result = await transact(update);
            current = result.items;
            return result.changed;
        } catch {
            // 저장소에 접근할 수 없으면 이 탭의 마지막 목록으로 계속 진행한다.
            temporary = true;
        }
    }
    const next = update?.(current);
    if (!next) return false;
    current = next;
    return true;
}

function run(update?: Update) {
    // 같은 탭의 화면 갱신도 요청한 순서대로 반영한다.
    pending = pending.then(async () => {
        const changed = await applyUpdate(update);
        if (changed && !temporary) notifyTabs();
        for (const listener of listeners) listener(current, temporary);
        return changed;
    });
    return pending;
}

export function changeTimers(update: Update) {
    return run(update);
}

function refresh() {
    void run();
}

// 변경 사실만 보내고, 수신한 탭은 항상 DB에서 최신 목록을 읽는다.
function notifyTabs() {
    if (channel) {
        channel.postMessage(null);
        return;
    }
    try {
        localStorage.setItem(signal, crypto.randomUUID());
    } catch {
        // 탭 간 통신도 차단된 경우에는 다시 화면을 열 때 갱신한다.
    }
}

function onStorage(event: StorageEvent) {
    if (event.key === signal) refresh();
}

export function observeTimers(listener: Listener) {
    listeners.add(listener);
    if (listeners.size === 1) {
        try {
            channel = new BroadcastChannel(key);
            channel.onmessage = refresh;
        } catch {
            window.addEventListener('storage', onStorage);
        }
        window.addEventListener('pageshow', refresh);
        document.addEventListener('visibilitychange', refresh);
    }
    refresh();
    return () => {
        listeners.delete(listener);
        if (listeners.size) return;
        channel?.close();
        channel = undefined;
        window.removeEventListener('storage', onStorage);
        window.removeEventListener('pageshow', refresh);
        document.removeEventListener('visibilitychange', refresh);
    };
}
