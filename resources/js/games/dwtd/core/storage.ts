import { beatCount } from '../story.ts';
import { Dexie, type Table } from 'dexie';
import { isLanguage, type Language } from '../../../i18n/languages.ts';
import { book, replay, summarize } from './game.ts';

export type Run = { seed: number; choices: string[] };
export interface RecordBook {
    format: 'sorsmea/royal/1';
    past: Run[];
    current: Run | null;
    line: number;
    reaction: boolean;
    favorites: string[];
    language: Language | null;
    music: boolean;
    sound: boolean;
    volume: number;
    caption: boolean;
    savedAt: number;
    motion: boolean;
}
export function emptyBook(): RecordBook {
    return {
        format: 'sorsmea/royal/1',
        past: [],
        current: null,
        line: 0,
        reaction: false,
        favorites: [],
        language: null,
        music: true,
        sound: true,
        volume: 50,
        caption: false,
        savedAt: 0,
        motion: true,
    };
}

function play(run: Run, library: ReturnType<typeof book>) {
    if (
        !Number.isInteger(run.seed) ||
        run.seed < 0 ||
        run.seed > 0xffffffff ||
        !Array.isArray(run.choices) ||
        run.choices.length > 1024
    )
        throw Error('run');
    return replay(run.seed, run.choices, library);
}
export function history(past: Run[]) {
    let library = book();
    const books = past.map((run) => {
        const game = play(run, library);
        if (!game.done) throw Error('unfinished');
        library = summarize(library, game);
        return game;
    });
    return { library, books };
}

// 파일과 브라우저에서 같은 검증을 거친 뒤에만 진행 상태를 교체한다.
export function restore(raw: string): RecordBook {
    const data: RecordBook = JSON.parse(raw);
    const initial = emptyBook();
    if (
        data.format !== initial.format ||
        Object.keys(data).some((k) => !Object.hasOwn(initial, k)) ||
        !Array.isArray(data.past) ||
        !Array.isArray(data.favorites) ||
        !(data.language === null || isLanguage(data.language)) ||
        !Number.isInteger(data.line) ||
        data.line < 0 ||
        data.line > 30 ||
        !Number.isInteger(data.volume) ||
        data.volume < 0 ||
        data.volume > 100 ||
        !Number.isSafeInteger(data.savedAt) ||
        data.savedAt < 0 ||
        data.savedAt > 8640000000000000 ||
        [data.reaction, data.sound, data.music, data.motion, data.caption].some((v) => typeof v !== 'boolean')
    )
        throw Error('format');
    const { library } = history(data.past);
    const game = data.current === null ? null : play(data.current, library);
    if (
        (data.reaction && (!game?.log.length || data.line !== 0)) ||
        (!game && data.line !== 0) ||
        (game && data.line >= beatCount(game)) ||
        new Set(data.favorites).size !== data.favorites.length ||
        data.favorites.some((id) => !library.ends.includes(id) && !(game?.done && game.k === id))
    )
        throw Error('state');
    for (const run of data.current ? [...data.past, data.current] : data.past) {
        if (Object.keys(run).some((k) => k !== 'seed' && k !== 'choices')) throw Error('fields');
    }
    return data;
}

const db = new Dexie('sorsmea.royal');
db.version(1).stores({ books: '' });
const table: Table<{ revision: number; raw: string }, string> = db.table('books');
export class Conflict extends Error {}
const recoveryKey = 'sorsmea.royal.pending';
// 페이지를 닫는 순간 아직 IndexedDB가 쓰지 못한 다음 한 건을 같은 탭에서 이어 쓴다.
export function stage(data: RecordBook, revision: number) {
    try {
        sessionStorage.setItem(recoveryKey, JSON.stringify({ revision, data }));
    } catch {
        return;
    }
}
function pendingBook(revision: number) {
    let raw;
    try {
        raw = sessionStorage.getItem(recoveryKey);
    } catch {
        return;
    }
    if (!raw) return;
    try {
        const pending = JSON.parse(raw);
        if (pending.revision === revision) return restore(JSON.stringify(pending.data));
    } catch {
        // 탭의 임시 데이터가 잘못된 경우에도 마지막 정상 기록을 열 수 있다.
        return;
    }
}
export class DamagedBook extends Error {
    readonly revision: number;
    constructor(revision: number) {
        super('damaged');
        this.revision = revision;
    }
}
function readCurrent(row: { revision: number; raw: string } | undefined) {
    if (!row) return { data: emptyBook(), revision: 0, unsaved: false };
    try {
        return { data: restore(row.raw), revision: row.revision, unsaved: false };
    } catch {
        // 복구 시에도 처음 확인한 손상본만 교체하도록 차수를 보존한다.
        throw new DamagedBook(row.revision);
    }
}
export async function loadBook(previous = false) {
    const row = await table.get('current');
    const revision = row?.revision ?? 0;
    if (previous) {
        const selected = await table.get('previous');
        if (!selected) throw Error('empty');
        return { data: restore(selected.raw), revision, unsaved: false };
    }

    const pending = pendingBook(revision);
    if (pending) {
        try {
            const saved = await commit(pending, revision);
            return { data: pending, revision: saved, unsaved: false };
        } catch (error) {
            if (!(error instanceof Conflict)) return { data: pending, revision, unsaved: true };
            const latest = await table.get('current');
            if (!latest) throw error;
            return readCurrent(latest);
        }
    }
    return readCurrent(row);
}
export async function commit(data: RecordBook, revision: number, replace = false) {
    return db.transaction('rw', table, async () => {
        const row = await table.get('current');
        if ((row?.revision ?? 0) !== revision) throw new Conflict();
        if (row) {
            let destination = 'previous';
            if (replace) {
                try {
                    restore(row.raw);
                } catch {
                    destination = 'damaged';
                }
            }
            await table.put(row, destination);
        }
        await table.put({ revision: revision + 1, raw: JSON.stringify(data) }, 'current');
        return revision + 1;
    });
}
