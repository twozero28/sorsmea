import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { beats, course, items, lessons, scripts, soundGroup, stages } from '../resources/js/kana/catalog.ts';
import {
    answer,
    continueQuiz,
    fresh,
    restore,
    score,
    startLesson,
    startQuiz,
    stateOf,
    switchToReading,
    updateProgress,
    type Session,
} from '../resources/js/kana/practice.ts';

void test('문자표의 단계별 수량과 읽기 자료 및 발음 파일이 일치한다', () => {
    for (const script of scripts) {
        const rows = course(script);
        const counts = stages.map((stage) => rows.filter((l) => l.stage === stage).flatMap((l) => l.keys).length);
        assert.deepEqual(counts, [46, 20, 5, 33, 3, script === '히라가나' ? 4 : 3, script === '히라가나' ? 0 : 33]);
    }
    assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
    assert.equal(lessons.flatMap((l) => l.keys).length, Object.keys(items).length);
    const files = new Set<string>();
    for (const item of Object.values(items)) {
        assert.ok(item.korean && item.roman);
        if (item.stage === '장음' || item.stage === '촉음') assert.ok(beats[item.glyph].every((n) => item.glyph[n]));
        files.add(item.sound + '.mp3');
    }
    assert.deepEqual(new Set(readdirSync('public/kana/v2')), files);
    for (const file of files) assert.ok(statSync('public/kana/v2/' + file).size > 1000);
});

void test('각 행은 소개한 범위에서만 출제하고 모든 문제에 정답이 하나씩 있다', () => {
    for (const lesson of lessons) {
        const learned: string[] = [];
        const session = startLesson(lesson);
        for (const s of session.steps) {
            if (s.kind === 'learn') {
                learned.push(s.key);
                continue;
            }
            assert.equal(s.kind, 'quiz');
            assert.ok(s.choices.includes(s.key));
            assert.ok(s.choices.every((k) => learned.includes(k)));
            assert.equal(s.choices.length, new Set(s.choices.map(soundGroup)).size);
            assert.ok(s.choices.length >= 2 && s.choices.length <= 4);
        }
        assert.deepEqual(learned, lesson.keys);
        assert.equal(session.steps.length - learned.length, (learned.length * (learned.length + 1)) / 2 - 1);
    }
    for (const selection of [['じ', 'ぢ'], ['ず', 'づ'], ['お', 'を'], ['あ']]) {
        assert.ok(startQuiz(selection, '듣기').steps.every((s) => s.kind === 'compare'));
    }
});

const first = () => startLesson(lessons[0]);
void test('계속 틀려도 재도전은 글자마다 한 번이며 오답 사이에는 다른 문제가 있다', () => {
    let run = first();
    const retried = new Set<string>();
    let previous = '';
    for (; run.index < run.steps.length; run.index++) {
        const s = run.steps[run.index];
        if (s.kind !== 'quiz') continue;
        if (s.retry) {
            assert.notEqual(previous, s.key);
            assert.ok(!retried.has(s.key));
            retried.add(s.key);
        }
        previous = s.key;
        run = answer(run, '');
        assert.equal(answer(run, s.key), run);
    }
    assert.ok(retried.size >= 4);
    assert.equal(score(run).total, 14);
    assert.equal(score(run).missed.length, 5);
});

void test('마지막 오답은 원점수와 함께 남으며 첫 오답은 다음 기본 문제로 재도전한다', () => {
    let run = first();
    const initial = run.steps[2].key;
    for (; run.index < run.steps.length; run.index++) {
        const step = run.steps[run.index];
        if (step.kind === 'quiz') run = answer(run, run.index === 2 ? '' : step.key);
    }
    assert.deepEqual(score(run), { correct: 13, total: 14, missed: [], recovered: [initial] });
    run = first();
    run.index = run.steps.length - 1;
    const end = answer(run, '');
    assert.equal(end.steps.length, run.steps.length);
    assert.deepEqual(score(end).missed, [run.steps.at(-1)!.key]);
});

void test('두 연습의 첫 정답만 익힘으로 세며 진도와 복습은 별도로 유지한다', () => {
    const run = first();
    let record = updateProgress(fresh(), run);
    const quiz = startQuiz(['シ', 'ツ'], '읽기');
    const key = quiz.steps[0].key;
    record = updateProgress(record, answer(quiz, key));
    assert.equal(stateOf(record, key), '연습 중');
    const repeat = startQuiz([key], '읽기', false, ['シ', 'ツ']);
    record = updateProgress(record, answer(repeat, key));
    assert.equal(stateOf(record, key), '익힘');
    record = updateProgress(record, answer(repeat, ''));
    assert.equal(stateOf(record, key), '복습 필요');
    assert.deepEqual(record.misses, [key]);
    assert.deepEqual(record.resume, run);
    assert.equal(stateOf(record, 'ア'), '처음');
    assert.equal(stateOf(record, 'あ'), '연습 중');
    const stored = JSON.parse(JSON.stringify(record)) as typeof record;
    assert.deepEqual(restore(stored), record);
    stored.resume!.steps[0].range = [];
    assert.equal(restore(stored).resume, undefined);
    assert.deepEqual(restore(stored).levels, record.levels);
});

void test('자유 학습에서 다시 풀어도 나머지 글자와 처음 선택한 보기 범위를 유지한다', () => {
    const selection = course('히라가나')
        .flatMap((lesson) => lesson.keys)
        .slice(0, 21);
    const first = startQuiz(selection, '읽기');
    const repeated = continueQuiz(answer(first, ''), 'repeat');
    assert.deepEqual(new Set(repeated.steps.map((step) => step.key)), new Set(first.keys));
    assert.equal(score(repeated).total, 0);
    assert.deepEqual(repeated.rest, first.rest);
    const second = continueQuiz(repeated, 'next');
    const last = continueQuiz(continueQuiz(second, 'repeat'), 'next');
    assert.deepEqual([second.keys.length, last.keys.length, last.rest.length], [10, 1, 0]);
    assert.deepEqual(new Set([...first.keys, ...second.keys, ...last.keys]), new Set(selection));
    assert.equal(last.steps[0].kind, 'quiz');
    assert.equal(last.steps[0].mode, '읽기');
    assert.deepEqual(last.steps[0].range, selection);
});

void test('읽기 전환은 재생에 실패한 문제를 채점하지 않고 선택 범위를 지킨다', () => {
    const selection = lessons[0].keys.concat(lessons[2].keys, ['さ']);
    const quiz = startQuiz(selection, '듣기');
    const changed = switchToReading(quiz, true);
    assert.equal(score(changed).total, 0);
    assert.ok(changed.steps.every((s) => s.mode === '읽기'));
    const last: Session = startQuiz(quiz.rest, '읽기', false, quiz.steps[0].range);
    assert.equal(last.steps[0].kind, 'quiz');
    assert.ok(last.steps[0].choices.every((k) => selection.includes(k)));
    assert.deepEqual(new Set([...quiz.keys, ...last.keys]), new Set(selection));
    const example = startQuiz(['きって', 'きっぷ'], '읽기');
    const record = updateProgress(fresh(), answer(example, ''));
    assert.deepEqual(record.misses, [example.steps[0].key]);
});
