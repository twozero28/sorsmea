import graph from '../../../../data/dwtd/events.json' with { type: 'json' };
import rules from '../../../../data/dwtd/rules.json' with { type: 'json' };

interface Choice {
    id: string;
    to: string;
    requires?: string[];
    otherwise?: string;
    set?: string;
    thread?: string;
}
interface Scene {
    kind: string;
    time: string;
    story?: string;
    choices: Choice[];
    blockedBy?: string[];
    echoes?: string[];
    stageEchoes?: string[];
    onEnter?: string;
    target?: string;
}
interface Hub {
    theme: string;
    weights: number[];
    ages: number[];
}
interface Candidate {
    id: string;
    weight: number;
    theme: string;
    legacy: number;
}
interface Origin {
    quote: string;
    start: number;
    due: number;
    no: string;
}
interface Pending extends Origin {
    key: string;
    ready: number;
}
interface Decision {
    k: string;
    id: string;
    day: number;
    dest: string;
    from?: string;
}
export interface Library {
    last: string[];
    previous: string[];
    counts: Record<string, number>;
    ends: string[];
    runs: number;
}

const nodes: Record<string, Scene> = graph.nodes;
// 단서 장면은 사건 번호 뒤에 단계 번호가 붙으므로 명시된 사건을 우선한다.
export function storyNumber(key: string) {
    return nodes[key].story ?? key.slice(-3);
}

const hubs = graph.nodes.HALL.eligible;
const requires: Record<string, string[]> = graph.requires;
const Y = rules.daysPerYear;
const cfg: Omit<typeof rules, 'health'> & {
    health: typeof rules.health & { wearChoices: Record<string, number> };
    hubs: Record<string, Hub>;
    threadAges: Record<string, number[]>;
    firstClues: Record<string, string[]>;
    fixedAge: Record<string, number>;
    floorAge: Record<string, number>;
    delayYears: Record<string, number>;
    lastMinYears: Record<string, number>;
} = rules;

const openDates = [0, 0, 0, 0, 0, 1, 180, 140, 719, 719, 720, 720, 720, 720, 720, 720, 720, 720];
function rng(seed: number) {
    let x = seed >>> 0;
    return () => {
        x = (x + 0x6d2b79f5) >>> 0;
        let t = Math.imul(x ^ (x >>> 15), 1 | x);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
const integer = (stream: () => number, range: number[]) => range[0] + Math.floor(stream() * (range[1] - range[0] + 1));
const inRange = (a: number, r: number[]) => !r || (r[0] <= a && a <= r[1]);
const clamp = (x: number, mi: number, ma: number) => Math.max(mi, Math.min(ma, x));
const isHeavy = (t: string | undefined) => t === '법정' || t === '전쟁';
export const book = (): Library => ({ last: [], previous: [], counts: {}, ends: [], runs: 0 });
export function summarize(lib: Library, g: Game): Library {
    const counts = { ...lib.counts };
    for (const k of g.seen) if (k[0] === 'D' || k[0] === 'M') counts[k] = (counts[k] || 0) + 1;
    return {
        counts,
        last: g.draws.map((x) => x.id),
        previous: lib.last,
        runs: lib.runs + 1,
        ends: [...new Set([...lib.ends, g.k])],
    };
}
const exists = (s: string[] | undefined, flags: Set<string>) =>
    !s || s.every((x) => (x[0] === '!' ? !flags.has(x.slice(1)) : flags.has(x)));
export class Game {
    seed: number;
    lib: Library;
    memory: boolean;
    deal: () => number;
    time: () => number;
    body: () => number;
    flags: Set<string>;
    seen: Set<string>;
    said: Set<string>;
    log: Decision[];
    draws: (Candidate & { day: number; reason: string; possible: number; prob: number; at: number })[];
    pending: Pending[];
    archive: (Pending & { reason: string })[];
    maxLive: number;
    wear: number;
    level: number;
    restTo: number;
    dying: boolean;
    day: number;
    birthday: number;
    nextHub: number;
    clueSeen: boolean;
    firstClue: { at: number; scene: string } | null;
    clueEarly: boolean;
    counts: Record<string, number>;
    k!: string;
    from!: Origin | null;
    options!: Choice[];
    echo!: string[];
    constructor(seed: number, lib = book(), memory = true) {
        this.seed = seed >>> 0;
        this.lib = lib;
        this.memory = memory;
        this.deal = rng(seed);
        this.time = rng(seed ^ 0xa17d2499);
        this.body = rng(seed ^ 0x097bd205);
        this.flags = new Set();
        this.seen = new Set();
        this.said = new Set();
        this.log = [];
        this.draws = [];
        this.pending = [];
        this.archive = [];
        this.maxLive = 0;
        this.wear = 0;
        this.level = 0;
        this.restTo = 0;
        this.dying = false;
        this.day = cfg.startAge * Y;
        this.birthday = cfg.health.from * Y;
        this.nextHub = cfg.openingAge * Y + 1;
        this.clueSeen = false;
        this.firstClue = null;
        this.clueEarly = this.deal() < cfg.firstPriority;
        this.counts = { scheduled: 0, answered: 0, held: 0, miss: 0, expired: 0, echo: 0, unavailable: 0 };
        this.enter('P01');
    }
    get age() {
        return Math.floor(this.day / Y);
    }
    get done() {
        return this.k[0] === 'E';
    }
    denied(k: string) {
        const list = nodes[k].blockedBy;
        return !!list && list.some((x) => this.flags.has(x));
    }
    canStart(k: string, age = this.age) {
        if (this.seen.has(k) || this.denied(k)) return false;
        if (k[0] !== 'M') return true;
        if (!inRange(age, cfg.threadAges[k.slice(1)])) return false;
        if (this.pending.some((t) => t.key === 'LM009' && k === 'M067')) return false;
        return exists(requires[k.slice(1)], this.flags);
    }
    resolve(c: Choice) {
        if (!exists(c.requires, this.flags)) return c.otherwise;
        const k = c.to;
        if (k === 'HALL') return k;
        if (!this.canStart(k)) return c.otherwise;
        if (nodes[k].kind === '연결 사건') {
            const when = Math.max(this.age, cfg.floorAge[k] || 0);
            if (!this.canStart(nodes[k].target!, when)) return c.otherwise;
        }
        return k;
    }
    allowed(k: string): Choice[] {
        const out = [];
        for (const c of nodes[k].choices) {
            const d = this.resolve(c);
            if (d) out.push(d === c.to ? c : { ...c, to: d });
        }
        return out;
    }
    // 이미 들어간 사건의 증인과 앞으로 필요한 증인을 구별한다.
    stamp(flag: string | undefined, source: string) {
        if (!flag || this.flags.has(flag)) return;
        this.flags.add(flag);
        if (!['queen_lost', 'bern_gone', 'no_command', 'no_war'].includes(flag)) return;
        this.pending = this.pending.filter((t) => {
            const m = t.key === 'LM009' ? 'M067' : 'M' + t.no;
            if (m === source || !this.denied(m)) return true;
            this.archive.push({ ...t, reason: flag });
            this.counts.unavailable++;
            return false;
        });
    }
    enter(k: string, from: Origin | null = null) {
        if (this.seen.has(k)) throw Error('repetition ' + k);
        this.k = k;
        this.from = from;
        if (k[0] === 'P') this.day = cfg.startAge * Y + openDates[Number(k.slice(1))];
        const v = nodes[k];
        this.seen.add(k);
        this.stamp(v.onEnter, k);
        if (!this.clueSeen && ((k[0] === 'D' && this.isClue(k)) || (k[0] === 'M' && requires[k.slice(1)].length))) {
            this.clueSeen = true;
            this.firstClue = { at: this.draws.length, scene: k };
        }
        this.options = this.allowed(k);
        // 연출용 회상은 사건 후보의 추첨 가중치를 바꾸지 않는다.
        this.echo = [...(v.echoes ?? []), ...(v.stageEchoes ?? [])].filter((e) => this.said.has(e));
        this.counts.echo += this.echo.length;
        if (this.done) {
            this.counts.held = this.pending.length;
            for (const t of this.pending) this.archive.push({ ...t, reason: '생이 끝나 미완' });
            this.pending = [];
            return;
        }
        if (this.options.length < 2 || this.options.length > 3)
            throw Error('options ' + k + ' ' + this.options.length + ' age ' + this.age + ' seed ' + this.seed);
    }
    extra(k: string, choices: Choice[]) {
        this.seen.add(k);
        this.k = k;
        this.from = null;
        this.echo = [];
        this.options = choices;
        if (choices.length < 2 || choices.length > 3) throw Error('dynamic options ' + k);
    }
    isClue(k: string) {
        return cfg.firstClues[k]?.some((f) => this.flags.has(f)) || false;
    }
    candidates() {
        const xs = [],
            age = this.age,
            b = age < 36 ? 0 : age < 55 ? 1 : age < 70 ? 2 : 3;
        const last = this.draws.at(-1)?.theme,
            prior = this.draws.at(-2)?.theme;
        const seekLegacy =
            age >= cfg.legacyStart &&
            !this.pending.some((t) => t.due === Infinity && t.ready <= Math.max(77 * Y, this.day));
        for (const k of hubs) {
            const h = cfg.hubs[k],
                theme = h.theme;
            if (!inRange(age, h.ages) || this.seen.has(k) || this.denied(k)) continue;
            const options = this.allowed(k);
            if (options.length < 2) continue;
            let w = h.weights[b],
                legacy = 0;
            if (w <= 0) continue;
            if (this.memory) {
                if (!this.lib.counts[k]) w *= cfg.newHub;
                else if (this.lib.last.includes(k)) w *= cfg.repeatLast;
                else if (this.lib.previous.includes(k)) w *= cfg.repeatPrevious;
                if (options.some((o) => !this.lib.counts[o.to])) w *= cfg.newThread;
            }
            if (seekLegacy) {
                const eligible = options.filter(
                    (c) =>
                        nodes['F' + c.thread!].time === '임종' &&
                        (cfg.lastMinYears[c.thread!] || 0) <= Math.max(0, 77 - age),
                );
                legacy = eligible.length;
                w *= (age < cfg.noLegacyAfter ? cfg.legacyBoosts : cfg.elderBoosts)[Math.min(2, eligible.length)];
            }
            if (theme === last) w *= theme === prior ? cfg.twiceTheme : cfg.sameTheme;
            if (isHeavy(last)) {
                if (isHeavy(theme)) w *= cfg.heavyAfterHeavy;
                if (theme === '희극' || theme === '가족') w *= cfg.coolAfterHeavy;
            }
            if ([k, ...options.map((c) => c.to)].some((x) => nodes[x].echoes?.some((e) => this.said.has(e))))
                w *= cfg.echoBoost;
            xs.push({ id: k, weight: w, theme, legacy });
        }
        return xs;
    }
    pool(): [Candidate[], string] {
        const xs = this.candidates(),
            i = this.draws.length;
        if (!this.clueSeen && i < 2) {
            const clues = xs.filter((x) => this.isClue(x.id));
            const urgent = clues.filter((x) => cfg.firstUrgent.includes(x.id));
            if (urgent.length) return [urgent, '화재의 여파'];
            if (clues.length && (i === 1 || this.clueEarly)) return [clues, '첫날의 기록'];
            const early = xs.filter((x) => cfg.earlyPool.includes(x.id) && !this.isClue(x.id));
            if (early.length) return [early, '첫 알현'];
        }
        // 몸이 보내는 첫 징후 뒤에는 마지막으로 돌아올 기회가 있는 안건을 한 번 우선한다.
        if (this.level > 0 && !this.draws.some((d) => d.reason === '마지막 약속')) {
            const overdue = xs.filter((h) => h.legacy > 0);
            if (overdue.length) return [overdue, '마지막 약속'];
        }
        return [xs, '일반 알현'];
    }
    draw() {
        const [pool, reason] = this.pool();
        if (!pool.length) return false;
        const total = pool.reduce((a, x) => a + x.weight, 0);
        let r = this.deal() * total;
        const h = pool.find((x) => (r -= x.weight) < 0) || pool.at(-1)!;
        this.draws.push({
            ...h,
            day: this.day,
            reason,
            possible: pool.length,
            prob: h.weight / total,
            at: this.log.length,
        });

        const afterGap =
            this.draws.length === 1
                ? integer(this.time, cfg.gapFirst)
                : integer(this.time, this.age < cfg.elderGapAt ? cfg.gapLater : cfg.gapElder) * Y;
        this.nextHub = this.day + afterGap;
        this.enter(h.id);
        return true;
    }
    delay(k: string) {
        const day = this.day,
            t = nodes[k].time;
        if (k === 'LAST') return day;
        if (t === '임종') return Infinity;
        if (cfg.fixedAge[k]) return cfg.fixedAge[k] * Y;
        if (cfg.delayYears[k]) return Math.max(day + cfg.delayYears[k] * Y, (cfg.floorAge[k] || 0) * Y);
        if (k === 'F200') return day + 1;
        if (k === 'X2003') return Math.max(cfg.retireAge * Y, day + Y);
        if (t === '노년') return Math.max((cfg.floorAge[k] || cfg.elderAge) * Y, day + integer(this.time, [2, 5]) * Y);
        if (cfg.floorAge[k]) return Math.max(day, cfg.floorAge[k] * Y);
        if (t === '며칠 뒤') return day + (k === 'F026' ? 3 : integer(this.time, cfg.daysSoon));
        if (t === '한 철 뒤') return day + integer(this.time, cfg.season);
        if (t === '몇 해 뒤') return day + integer(this.time, cfg.years) * Y;
        return day;
    }
    schedule(k: string, c: Choice, due: number) {
        const no = storyNumber(k);
        const t = { key: k, no, due, start: this.day, quote: c.id, ready: this.day + (cfg.lastMinYears[no] || 0) * Y };
        this.pending.push(t);
        this.counts.scheduled++;
        this.maxLive = Math.max(this.maxLive, this.pending.length);
        if (this.maxLive > cfg.maxPending) throw Error('too many promises');
    }
    call(t: Pending) {
        this.pending.splice(this.pending.indexOf(t), 1);
        this.counts.answered++;
        if (this.day < t.due && Number.isFinite(t.due)) throw Error('early ' + t.key);
        if (this.day > t.due) this.counts.miss++;
        this.enter(t.key, t);
    }
    // 매 생일의 노화만 새로 판정한다. 이미 고른 대답의 결과는 재추첨하지 않는다.
    ageCheck() {
        const h = cfg.health,
            a = this.age;
        this.birthday += Y;
        if (a < this.restTo) return false;
        const p = Math.min(h.cap, h.initial + (a - h.from) * h.slope) + this.wear * h.perWear;
        if (a < h.latestSignal && this.body() >= Math.max(0.02, p)) return false;
        this.level++;
        if (this.level === 1) {
            this.extra(
                'H1',
                [1, 2].map((n) => ({ id: 'H1-' + n, to: 'HALL' })),
            );
        } else if (this.level === 2) {
            this.extra(
                'H2',
                [1, 2].map((n) => ({ id: 'H2-' + n, to: 'HALL' })),
            );
        } else {
            this.dying = true;
            return false;
        }
        return true;
    }
    deathbed() {
        const due = this.pending.filter((t) => !Number.isFinite(t.due) && t.ready <= this.day);
        if (!due.length) {
            this.enter('LAST');
            return;
        }
        if (due.length === 1) {
            this.call(due[0]);
            return;
        }
        this.extra(
            'VISIT',
            due.map((t) => ({ id: 'VISIT-' + t.key, to: t.key })),
        );
    }
    stepClock() {
        for (let guard = 0; guard < 200; guard++) {
            this.pending.sort((a, b) => a.due - b.due);
            const first = this.pending[0],
                due = first?.due ?? Infinity;
            if (due <= this.day) {
                this.call(first);
                return;
            }
            if (this.dying) {
                if (due <= this.day + 6) {
                    this.day = due;
                    this.call(first);
                    return;
                }
                this.deathbed();
                return;
            }
            const full = this.pending.length >= cfg.maxPending;
            let audience = Math.max(this.day, this.nextHub);
            if (due <= audience + 14 || (full && due <= audience + Y)) audience = Infinity;
            const date = Math.min(this.birthday, due, audience);
            if (!Number.isFinite(date)) throw Error('no future scene');
            this.day = Math.max(this.day, date);
            // 같은 날인 경우 예고한 위기와 100세 생일이 먼저다.
            if (due <= this.day) {
                this.call(first);
                return;
            }
            if (this.birthday <= this.day) {
                if (this.ageCheck()) return;
                continue;
            }
            if (full) {
                this.extra(
                    'HAND',
                    this.pending.map((t) => ({ id: 'HAND-' + t.key, to: 'HALL' })),
                );
                return;
            }
            if (this.draw()) return;
            this.nextHub = Infinity;
        }
        throw Error('clock stalled');
    }
    choose(id: string) {
        const c = this.options.find((x) => x.id === id);
        if (!c || this.done) throw Error('invalid ' + id + ' at ' + this.k + ' seed ' + this.seed);
        const k = this.k,
            d = c.to;
        this.log.push({ k, id, day: this.day, dest: d, from: this.from?.quote });
        this.said.add(id);
        this.stamp(c.set, k);
        this.wear = clamp(this.wear + (cfg.health.wearChoices[id] || 0), -2, 3);
        if (k === 'VISIT') {
            this.call(this.pending.find((t) => t.key === d)!);
            return;
        }
        if (k === 'HAND') {
            const ix = this.pending.findIndex((t) => 'HAND-' + t.key === id);
            this.archive.push({ ...this.pending.splice(ix, 1)[0], reason: '대신에게 맡김' });
            this.counts.expired++;
        }
        if (k === 'H1' || k === 'H2') {
            const rests = id.endsWith('-1');
            this.wear = clamp(this.wear + (rests ? -1 : 1), -2, 3);
            if (rests) this.restTo = this.age + (k === 'H1' ? 4 : 3);
        }
        if (d === 'HALL') {
            this.stepClock();
            return;
        }
        const due = this.delay(d);
        if (due > this.day) {
            this.schedule(d, c, due);
            this.stepClock();
            return;
        }
        this.enter(d, d[0] === 'F' ? { quote: c.id, start: this.day, due: this.day, no: d.slice(1) } : null);
    }
}

export function replay(seed: number, choices: readonly string[], library = book()) {
    const game = new Game(seed, library);
    for (const id of choices) game.choose(id);
    return game;
}
