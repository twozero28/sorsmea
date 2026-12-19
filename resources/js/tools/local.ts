import { useEffect, useState } from 'react';

// 저장이 차단돼도 앱 안에서 이동할 때는 현재 값을 유지한다.
const fallback = new Map<string, string>();

export function readLocal<T>(key: string, initial: T, valid: (data: unknown) => data is T): T {
    try {
        const raw = fallback.get(key) ?? localStorage.getItem(key);
        const value: unknown = raw && JSON.parse(raw);
        return valid(value) ? value : initial;
    } catch {
        return initial;
    }
}

export function writeLocal(key: string, value: unknown) {
    const json = JSON.stringify(value);
    try {
        localStorage.setItem(key, json);
        fallback.delete(key);
        return true;
    } catch {
        fallback.set(key, json);
        return false;
    }
}

// 같은 키의 조회와 저장을 한 번에 처리해 여러 탭의 변경을 순서대로 반영한다.
export async function withLocalLock<T>(key: string, work: () => T): Promise<T> {
    if (!navigator.locks) return work();
    try {
        return await navigator.locks.request(key, work);
    } catch (error) {
        if (!(error instanceof DOMException && error.name === 'SecurityError')) throw error;
        return work();
    }
}

export function useLocalList<T>(key: string, valid: (entry: unknown) => entry is T) {
    const [list, setList] = useState<T[]>([]);
    const [temporary, setTemporary] = useState(false);
    const [clearFailed, setClearFailed] = useState(false);
    useEffect(() => {
        function sync() {
            const entries = readLocal<unknown[]>(key, [], Array.isArray);
            setList(entries.filter(valid));
            setTemporary(fallback.has(key));
        }
        sync();
        window.addEventListener('storage', sync);
        return () => window.removeEventListener('storage', sync);
    }, [key, valid]);

    function update(change: (entries: T[]) => T[] | null) {
        return withLocalLock(key, () => {
            const latest = readLocal<unknown[]>(key, [], Array.isArray).filter(valid);
            const next = change(latest);
            setList(next ?? latest);
            if (!next) return false;
            setTemporary(!writeLocal(key, next));
            return true;
        });
    }

    function clear() {
        try {
            localStorage.removeItem(key);
            fallback.delete(key);
            setList([]);
            setClearFailed(false);
            setTemporary(false);
        } catch {
            setClearFailed(true);
        }
    }
    return { list, update, temporary, clear, clearFailed };
}
