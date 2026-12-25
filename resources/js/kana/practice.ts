import { items, lessons, soundGroup, type Lesson } from './catalog.ts';

export type Mode = '읽기' | '글자 찾기' | '듣기';
export type Direction = Mode | '섞어서';
export interface Step {
    kind: 'learn' | 'quiz' | 'compare';
    key: string;
    range: string[];
    choices: string[];
    mode: Mode;
    retry?: boolean;
    extra?: boolean;
    answer?: string;
}
export interface Session {
    lesson?: string;
    keys: string[];
    rest: string[];
    direction: Direction;
    steps: Step[];
    index: number;
}
export interface Progress {
    levels: Record<string, number>;
    misses: string[];
    done: string[];
    resume?: Session;
}
export function fresh(): Progress {
    return { levels: {}, done: [], misses: [] };
}
export function shuffled<T>(values: T[]) {
    const result = values.slice();
    for (let i = result.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
}

function question(key: string, range: string[], mode: Mode): Step {
    const candidates = [key];
    const groups = new Set([soundGroup(key)]);
    for (const other of shuffled(range)) {
        if (groups.has(soundGroup(other))) continue;
        groups.add(soundGroup(other));
        candidates.push(other);
        if (candidates.length === 4) break;
    }
    return { key, range, mode, kind: candidates.length === 1 ? 'compare' : 'quiz', choices: shuffled(candidates) };
}

function buildSession(
    keys: string[],
    direction: Direction,
    silent: boolean,
    lesson?: string,
    rest: string[] = [],
    pool: string[] = [...keys, ...rest],
): Session {
    const steps: Step[] = [];
    const modes: Mode[] = silent ? ['읽기', '글자 찾기'] : ['읽기', '글자 찾기', '듣기'];
    let turn = 0;
    const last = new Map<string, Mode>();
    function round(range: string[], targets: string[]) {
        for (const key of shuffled(targets)) {
            let mode: Mode;
            if (direction !== '섞어서') mode = direction;
            else {
                mode = modes[turn++ % modes.length];
                if (last.get(key) === mode) mode = modes[turn++ % modes.length];
            }
            last.set(key, mode);
            steps.push(question(key, range, mode));
        }
    }
    if (lesson) {
        for (let i = 0; i < keys.length; i++) {
            const range = keys.slice(0, i + 1);
            steps.push({ key: keys[i], kind: 'learn', mode: '읽기', range, choices: [] });
            if (i > 0) round(range, range);
        }
    } else round(pool, keys);
    return { lesson, keys, rest, direction, steps, index: 0 };
}

export function startLesson(lesson: Lesson, silent = false) {
    return buildSession(lesson.keys, '섞어서', silent, lesson.id);
}
export function startQuiz(selection: string[], direction: Direction, silent = false, pool = selection) {
    const keys = shuffled([...new Set(selection)]);
    return buildSession(keys.slice(0, 10), direction, silent, undefined, keys.slice(10), pool);
}

export function continueQuiz(session: Session, action: 'repeat' | 'next', silent = false) {
    const { keys, direction, rest, steps } = session;
    const pool = steps[0].range;
    if (action === 'next') return startQuiz(rest, direction, silent, pool);
    return buildSession(keys, direction, silent, undefined, rest, pool);
}

export function switchToReading(session: Session, remaining = false): Session {
    return {
        ...session,
        direction: remaining ? '읽기' : session.direction,
        steps: session.steps.map((step, i) =>
            (i === session.index || (remaining && i > session.index)) &&
            step.mode === '듣기' &&
            step.answer === undefined
                ? { ...step, mode: '읽기' }
                : step,
        ),
    };
}

export function answer(session: Session, value: string): Session {
    const { steps, index } = session;
    const step = steps[index];
    if (!step || step.kind !== 'quiz' || step.answer !== undefined || (value !== '' && !step.choices.includes(value)))
        return session;
    const result = steps.slice();
    result[index] = { ...step, answer: value };
    if (session.lesson && value !== step.key && !steps.some((s) => s.key === step.key && s.retry)) {
        scheduleRetry(result, index);
    }
    return { ...session, steps: result };
}

function scheduleRetry(steps: Step[], index: number) {
    const current = steps[index];
    const next = steps.findIndex((s, i) => i > index && s.kind === 'quiz' && s.key === current.key);
    const gap = steps.findIndex((s, i) => i > index && s.kind === 'quiz' && s.key !== current.key);
    if (gap === -1) return;
    if (next !== -1) {
        const retry = { ...steps[next], retry: true };
        // 앞 묶음에서 끝난 글자가 바로 다시 나올 때는 같은 범위 안에서만 순서를 바꾼다.
        if (next < gap && steps[gap].range.length === retry.range.length) {
            steps[next] = steps[gap];
            steps[gap] = retry;
        } else if (next > gap) steps[next] = retry;
    } else {
        const mode = current.mode === '읽기' ? '글자 찾기' : '읽기';
        steps.push({ ...question(current.key, current.range, mode), retry: true, extra: true });
    }
}

export function score(session: Session) {
    const answered = session.steps.filter((s) => s.answer !== undefined);
    const basic = answered.filter((s) => !s.extra);
    const missed = new Set<string>();
    const recovered = new Set<string>();
    for (const step of answered) {
        if (step.answer !== step.key) {
            missed.add(step.key);
            recovered.delete(step.key);
        } else if (step.retry) {
            recovered.add(step.key);
            missed.delete(step.key);
        }
    }
    return {
        total: basic.length,
        correct: basic.filter((s) => s.answer === s.key).length,
        missed: [...missed],
        recovered: [...recovered],
    };
}

export function updateProgress(progress: Progress, session: Session): Progress {
    const levels = { ...progress.levels };
    const misses = new Set(progress.misses);
    const current = session.steps[session.index];
    if (current) {
        const skill = items[current.key].skill;
        const previous = levels[skill] ?? 0;
        if (current.answer !== undefined) {
            const first = !session.steps
                .slice(0, session.index)
                .some((s) => s.answer !== undefined && items[s.key].skill === skill);
            if (current.answer !== current.key) misses.add(current.key);
            else if (first || current.retry) misses.delete(current.key);
            if (current.answer !== current.key) levels[skill] = -1;
            else if (first) levels[skill] = Math.min(2, Math.max(0, previous) + 1);
            else if (previous === -1 && current.retry) levels[skill] = 0;
        } else if (current.kind === 'learn') levels[skill] = previous;
    }
    const record = { ...progress, levels, misses: [...misses] };
    if (!session.lesson) return record;
    if (current) return { ...record, resume: session };
    return { ...record, resume: undefined, done: [...new Set([...progress.done, session.lesson])] };
}

export function stateOf(progress: Progress, key: string) {
    const level = progress.levels[items[key].skill];
    return level === undefined ? '처음' : level === -1 ? '복습 필요' : level === 2 ? '익힘' : '연습 중';
}

function validKeys(value: unknown): value is string[] {
    return Array.isArray(value) && value.every((k) => typeof k === 'string' && Object.hasOwn(items, k));
}
export function restore(value: unknown): Progress {
    if (!validRecord(value)) return fresh();
    return {
        ...value,
        misses: value.misses.filter((k) => Object.hasOwn(items, k)),
        resume: validSession(value.resume) ? value.resume : undefined,
    };
}
function validRecord(value: unknown): value is Progress {
    if (!value || typeof value !== 'object') return false;
    const { levels, done, misses } = value as Progress;
    if (
        !levels ||
        typeof levels !== 'object' ||
        Array.isArray(levels) ||
        !Object.values(levels).every((n) => [-1, 0, 1, 2].includes(n)) ||
        !Array.isArray(misses) ||
        !misses.every((k) => typeof k === 'string') ||
        !Array.isArray(done) ||
        !done.every((id) => typeof id === 'string')
    )
        return false;
    return true;
}
function validSession(resume: Session | undefined) {
    if (!resume) return false;
    const lesson = lessons.find((l) => l.id === resume?.lesson);
    return (
        !!lesson &&
        validKeys(resume.keys) &&
        lesson.keys.join('/') === resume.keys.join('/') &&
        validKeys(resume.rest) &&
        Number.isInteger(resume.index) &&
        resume.index >= 0 &&
        Array.isArray(resume.steps) &&
        resume.index < resume.steps.length &&
        resume.steps.every(
            (s) =>
                s &&
                ['learn', 'quiz', 'compare'].includes(s.kind) &&
                lesson.keys.includes(s.key) &&
                validKeys(s.range) &&
                s.range.includes(s.key) &&
                s.range.every((k) => lesson.keys.includes(k)) &&
                validKeys(s.choices) &&
                (s.kind !== 'quiz' || (s.choices.length >= 2 && s.choices.includes(s.key))) &&
                ['읽기', '글자 찾기', '듣기'].includes(s.mode) &&
                (s.answer === undefined || s.answer === '' || s.choices.includes(s.answer)),
        )
    );
}
