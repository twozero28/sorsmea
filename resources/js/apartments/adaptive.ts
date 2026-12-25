import { questions, type Question } from './questions.ts';

export interface Answer {
    id: number;
    value: 1 | -1;
}
export interface Preference {
    target: number;
    weight: number;
    tolerance: number;
}
export interface Step {
    question: Question;
    reverse: boolean;
}
export const model = 1;
export const limit = 20;

type Evidence = { count: number; sum: number };
function evidence(answers: Answer[]) {
    const traits = Array.from({ length: 6 }, () => ({ count: 0, sum: 0 }));
    for (const { id, value } of answers) {
        const trait = traits[questions[id].axis];
        trait.count++;
        trait.sum += value;
    }
    return traits;
}

// 관찰이 적으면 중간값 쪽으로 당긴다. 가중치는 연구 결과에서 가져온 확률이 아니다.
function estimate(traits: Evidence[]): Preference[] {
    const [nature, motion, social, novelty, activity, sensitivity] = traits.map((t) => t.sum / (1 + t.count));
    const priorities = [
        0.85 * nature + 0.15 * activity,
        0.8 * motion + 0.2 * novelty,
        0.65 * social + 0.25 * novelty - 0.1 * sensitivity,
        0.75 * novelty + 0.25 * social,
        0.75 * activity + 0.25 * novelty,
        0.85 * sensitivity - 0.15 * social,
    ];
    return priorities.map((p, i) => {
        const t = traits[i];
        const clarity = Math.abs(t.sum) / (t.count + 1);
        const target = (i === 2 ? 50 : 65) + p * 43;
        const importance = i === 2 ? Math.abs(p) : Math.max(0, p);
        return {
            target: Math.round(Math.min(100, target)),
            weight: Math.round(12 + 20 * clarity + 67 * importance),
            tolerance: Math.round(15 - 12 * clarity),
        };
    });
}

export function profile(answers: Answer[]) {
    return estimate(evidence(answers));
}

function movement(before: Preference[], after: Preference[]) {
    return after.reduce(
        (sum, p, i) =>
            sum +
            ((Math.abs(p.target - before[i].target) + Math.abs(p.weight - before[i].weight) * 0.2) *
                Math.max(p.weight, before[i].weight)) /
                100,
        0,
    );
}

// 한 번의 응답으로 바뀔 수 있는 폭과, 응답이 엇갈린 축의 추가 변동 가능성을 함께 본다.
function uncertainty(traits: Evidence[], axis: number, base: Preference[]) {
    const { count, sum } = traits[axis];
    const outcomes = [-1, 1].map((value) => {
        const next = traits.slice();
        next[axis] = { count: count + 1, sum: sum + value };
        return movement(base, estimate(next));
    });
    const conflict = 1 - Math.abs(sum) / Math.max(1, count);
    return ((outcomes[0] + outcomes[1]) / 2) * (1 + conflict * 0.8);
}

export function nextStep(answers: Answer[], seed: number): Step | null {
    if (answers.length >= limit) return null;
    const traits = evidence(answers);
    const base = estimate(traits);
    const minimum = Math.min(...traits.map((t) => t.count));
    const priority = traits.map((t, i) => (minimum < 2 && t.count !== minimum ? -1 : uncertainty(traits, i, base)));
    const max = Math.max(...priority);
    if (answers.length >= 12 && max < 6.8) return null;
    const used = new Set(answers.map((a) => a.id));
    // 같은 여정에서 뒤로 가면 질문과 보기 순서도 복원한다.
    let draw = (seed + (answers.length + 1) * 0x9e3779b9) >>> 0;
    draw = Math.imul(draw ^ (draw >>> 16), 0x21f0aaad);
    draw = Math.imul(draw ^ (draw >>> 15), 0x735a2d97);
    draw = (draw ^ (draw >>> 15)) >>> 0;
    const axis = answers.length === 0 ? (draw >>> 1) % traits.length : priority.indexOf(max);
    const candidates = questions.filter((q) => q.axis === axis && !used.has(q.id));
    if (!candidates.length) return null;
    const pick = answers.length === 0 ? 0 : (draw >>> 1) % candidates.length;
    return { question: candidates[pick], reverse: (draw & 1) === 1 };
}
