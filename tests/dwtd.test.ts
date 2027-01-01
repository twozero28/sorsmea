import assert from 'node:assert/strict';
import test from 'node:test';
import paths from './fixtures/dwtd/endings.json' with { type: 'json' };
import { Game, replay } from '../resources/js/games/dwtd/core/game.ts';
import { emptyBook, restore } from '../resources/js/games/dwtd/core/storage.ts';
import { beatCount, heading, say, scene, speakerKind, type Texts } from '../resources/js/games/dwtd/story.ts';
import { languages } from '../resources/js/i18n/languages.ts';
import { readFileSync } from 'node:fs';

void test('첫날의 대답에 따라 달라지는 서막 102경로를 재현한다', () => {
    let count = 0,
        early = 0;
    function explore(ids: string[]) {
        const game = replay(1, ids);
        if (!game.k.startsWith('P')) {
            count++;
            if (game.k === 'E098') early++;
            return;
        }
        for (const c of game.options) explore([...ids, c.id]);
    }
    explore([]);
    assert.deepEqual([count, early], [102, 6]);
});
void test('200개 결말을 재현하고 선택 직후 5,029곳에서 복원한다', () => {
    let n = 0;
    for (const row of paths) {
        const g = new Game(row.seed);
        for (const [i, id] of row.choices.entries()) {
            g.choose(id);
            const saved = restore(
                JSON.stringify({ ...emptyBook(), current: { seed: row.seed, choices: row.choices.slice(0, i + 1) } }),
            );
            const restored = replay(saved.current!.seed, saved.current!.choices);
            assert.deepEqual(
                [restored.k, restored.day, restored.options, restored.pending, restored.flags, restored.level],
                [g.k, g.day, g.options, g.pending, g.flags, g.level],
            );
            n++;
        }
        assert.deepEqual([g.k, g.age], [row.ending, row.age]);
    }
    assert.equal(new Set(paths.map((r) => r.ending)).size, 200);
    assert.equal(n, 5029);
});

void test('백업은 경로를 재현할 수 있을 때만 읽고 잘못된 형식과 선택을 거절한다', () => {
    const data = { ...emptyBook(), current: { seed: 2, choices: ['P01-1'] }, reaction: true };
    assert.deepEqual(restore(JSON.stringify(data)), data);
    for (const patch of [
        { current: { seed: 1, choices: ['P02-1'] } },
        { language: 'de' },
        { line: -1 },
        { past: [data.current] },
        { format: 'future' },
        { favorites: ['E999'] },
    ]) {
        assert.throws(() => restore(JSON.stringify({ ...data, ...patch })));
    }
});

for (const lang of languages) {
    void test(lang + ' 전체 결말 경로의 대사와 선택 문구가 비지 않는다', () => {
        const t: Texts = JSON.parse(
            readFileSync(new URL('../resources/data/dwtd/' + lang + '.json', import.meta.url), 'utf8'),
        );
        for (const row of paths) {
            const game = new Game(row.seed);
            for (const id of [...row.choices, null]) {
                assert.equal(scene(game, lang, t).length, beatCount(game), game.k);
                assert.ok(heading(t, game.k), game.k);
                for (const [, line] of scene(game, lang, t))
                    assert.ok(line && !line.includes('undefined'), game.k + ' ' + line);
                for (const option of game.options)
                    assert.ok(say(t, option.id) && !say(t, option.id).includes('undefined'), option.id);
                if (id) game.choose(id);
            }
            assert.equal(game.k, row.ending);
            assert.ok(t[game.k + '.margin']);
            assert.ok(t[game.k + '.hint']);
        }
    });
}
void test('같은 모델을 쓰는 주민과 베른의 어머니를 구별하고 사건 당사자에게 맞는 대사를 배정한다', () => {
    for (const lang of languages) {
        const t: Texts = JSON.parse(
            readFileSync(new URL('../resources/data/dwtd/' + lang + '.json', import.meta.url), 'utf8'),
        );
        function reply(id: string) {
            const game = new Game(1);
            game.k = id;
            return scene(game, lang, t).at(-1)![0];
        }
        const mother = reply('P04');
        assert.equal(reply('F031'), mother);
        for (const id of ['D17', 'D37', 'D62']) {
            assert.notEqual(reply(id), mother);
            assert.equal(speakerKind(lang, reply(id)), 'mother');
        }
        assert.equal(speakerKind(lang, reply('F078')), 'king');
        assert.equal(speakerKind(lang, reply('F164')), 'mir');
    }
});

void test('선택 장면과 엔딩 3,920개에서 발화와 조건부 문구의 참조를 모두 확인한다', () => {
    const read = (name: string) =>
        JSON.parse(readFileSync(new URL('../resources/data/dwtd/' + name + '.json', import.meta.url), 'utf8'));
    const scenes: Record<string, { choices: { id: string }[]; echoes?: string[] }> = read('events').nodes;
    const shots: Record<string, string[]> = read('shots');
    const keys = Object.keys(read('ko')).sort();
    let checked = 0;
    for (const lang of languages) {
        const t: Texts = read(lang);
        assert.deepEqual(Object.keys(t).sort(), keys);
        let n = 0;
        for (const [id, entry] of Object.entries(scenes)) {
            if (id === 'HALL') continue;
            assert.ok(shots[id] && t[id + '.title']?.trim() && t[id + '.body']?.trim(), id);
            if (/^F\d{3}$/.test(id)) {
                const original = t['M' + id.slice(1) + '.title'];
                assert.ok(t[id + '.title'].startsWith(original), lang + ' ' + id);
            }
            for (const c of entry.choices) {
                assert.ok(t[c.id + '.say']?.trim(), c.id);
                n++;
            }
            for (const e of entry.echoes ?? []) assert.ok(t[id + '.echo.' + e]?.trim(), id + ' ' + e);
            checked++;
        }
        assert.equal(n, 1233);
    }
    assert.equal(checked, 3920);
});

void test('모든 장면에서 인물, 무대와 소품을 불러올 수 있다', () => {
    function model(key: string) {
        const file = readFileSync(new URL('../resources/game-assets/dwtd/' + key + '.glb', import.meta.url));
        assert.equal(file.toString('ascii', 0, 4), 'glTF');
        assert.equal(file.readUInt32LE(8), file.length);
        return JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)));
    }
    const shots: Record<string, string[]> = JSON.parse(
        readFileSync(new URL('../resources/data/dwtd/shots.json', import.meta.url), 'utf8'),
    );
    const props = new Set(model('stage/props').nodes.map((node: { name: string }) => node.name));
    const cast = new Set(['king', 'night', 'citizen', 'veteran']);
    const rooms = new Set<string>();
    for (const [id, [room, visitor, ...items]] of Object.entries(shots)) {
        rooms.add(room);
        cast.add(visitor);
        for (const item of items) if (item) assert.ok(props.has(item), id + ' ' + item);
    }
    for (const name of cast)
        assert.ok(
            model('cast/' + name).animations.some((clip: { name: string }) => clip.name === 'Royal_Idle'),
            name,
        );
    for (const room of rooms) assert.ok(model('stage/' + room).scenes.length, room);
});

void test('실제로 선택 가능한 1,233개 왕명과 30개 회상을 모든 언어로 따라간다', () => {
    const read = (name: string): Texts =>
        JSON.parse(readFileSync(new URL('../resources/data/dwtd/' + name + '.json', import.meta.url), 'utf8'));
    const dictionaries = languages.map((lang) => ({ lang, t: read(lang) }));
    const speakers = read('speakers');
    const shots: Record<string, string[]> = JSON.parse(
        readFileSync(new URL('../resources/data/dwtd/shots.json', import.meta.url), 'utf8'),
    );
    const branches: [number, string][] = JSON.parse(
        readFileSync(new URL('./fixtures/dwtd/branches.json', import.meta.url), 'utf8'),
    );
    const scenes = new Set<string>();
    const choices = new Set<string>();
    const echoes = new Set<string>();
    const solo = new Set<string>();
    const restored = new Set<string>();
    const delegatedClues = new Set<string>();
    let assignments = 0;
    function inspect(g: Game) {
        if (!['VISIT', 'HAND', 'H1', 'H2'].includes(g.k)) scenes.add(g.k);
        for (const echo of g.echo) echoes.add(g.k + '/' + echo);
        const length = beatCount(g);
        if (length === 1) solo.add(g.k);
        const actor = speakers[g.k];
        if (actor && actor !== 'king') assert.equal(shots[g.k][1], actor, g.k);
        // 같은 장면이라도 회상·왕명 인용에 따라 발화 개수가 달라진다.
        const layout = g.k + '/' + length;
        if (!restored.has(layout)) {
            const current = { seed: g.seed, choices: g.log.map(({ id }) => id) };
            for (let line = 0; line < length; line++) {
                const saved = restore(JSON.stringify({ ...emptyBook(), current, line }));
                const loaded = replay(saved.current!.seed, saved.current!.choices);
                for (const { lang, t } of dictionaries) {
                    assert.deepEqual(scene(loaded, lang, t)[saved.line], scene(g, lang, t)[line], layout + ' ' + lang);
                }
            }
            restored.add(layout);
        }
        for (const { lang, t } of dictionaries) {
            const beats = scene(g, lang, t);
            assert.equal(beats.length, length, g.k);
            if (g.k === 'HAND' || g.k === 'VISIT') {
                for (const { id } of g.options) {
                    const pending = g.pending.find((task) => id === g.k + '-' + task.key);
                    assert.ok(pending, id);
                    const title = t['M' + pending.no + '.title'];
                    assert.ok(title && say(t, id).includes(title), lang + ' ' + id);
                    if (id === 'HAND-X2001') {
                        assert.equal(title, t['M200.title']);
                        delegatedClues.add(lang);
                    }
                }
            }
            if (actor) {
                const [name, reply] = beats.at(-1)!;
                assert.equal(
                    speakerKind(lang, name),
                    actor === 'bern' && g.flags.has('bern_gone') ? 'mir' : actor,
                    g.k,
                );
                assert.equal(reply, t[g.k + '.reply'], g.k);
            }
            for (const [name, line] of beats) {
                assert.equal(typeof name, 'string', g.k);
                assert.ok(line?.trim() && !/undefined|\{\d+\}/.test(line), g.k + ' ' + lang);
            }
            for (const id of g.echo) assert.ok(beats.some(([, line]) => line === t[g.k + '.echo.' + id]));
            if (g.from) assert.equal(beats[0][1], say(t, g.from.quote));
            if (g.done) assert.ok(t[g.k + '.margin'] && t[g.k + '.hint']);
        }
    }
    function press(g: Game, id: string) {
        inspect(g);
        const delegated = g.k === 'HAND';
        if (!['VISIT', 'HAND', 'H1', 'H2'].includes(g.k)) choices.add(id);
        const task = delegated ? g.pending.find((row) => 'HAND-' + row.key === id) : null;
        g.choose(id);
        if (delegated) {
            assignments++;
            assert.ok(task && !g.pending.includes(task));
            assert.ok(g.archive.some((row) => row.quote === task.quote && row.reason === '대신에게 맡김'));
        }
    }
    for (const row of paths) {
        const g = new Game(row.seed);
        for (const id of row.choices) press(g, id);
        inspect(g);
        if (g.k === 'E100') {
            const other = replay(row.seed, row.choices.slice(0, -1));
            assert.equal(other.age, 100);
            press(other, 'F100-2');
            assert.ok(!other.done);
            assert.throws(() => other.choose('F100-2'));
        }
    }
    // 숫자는 해당 시점에 화면에 표시된 선택지 순번이다.
    for (const [seed, sequence] of branches) {
        const g = new Game(seed);
        for (const index of sequence.split(' ')) press(g, g.options[Number(index) - 1].id);
        assert.ok(g.done);
        inspect(g);
    }
    assert.ok(assignments > 0);
    assert.equal(delegatedClues.size, languages.length);
    assert.deepEqual([scenes.size, choices.size, echoes.size], [784, 1233, 30]);
    assert.deepEqual([...solo], []);
});

void test('언어별 본문, 자리 표시자, 인용 부호가 온전하다', () => {
    const read = (lang: string): Texts =>
        JSON.parse(readFileSync(new URL('../resources/data/dwtd/' + lang + '.json', import.meta.url), 'utf8'));
    const source = read('ko');
    for (const lang of languages) {
        const entries = read(lang);
        for (const [key, line] of Object.entries(entries)) {
            const tag = lang + ' ' + key;
            assert.ok(line.trim(), tag);
            assert.doesNotMatch(line, /�|undefined/, tag);
            if (lang !== 'ko') assert.doesNotMatch(line, /[가-힣]/, tag);
            if (lang === 'es' || lang === 'en') assert.doesNotMatch(line, /[ぁ-ヿ一-龯]/, tag);
            assert.deepEqual(line.match(/\{\d+\}/g), source[key].match(/\{\d+\}/g), tag);
            for (const [left, right] of ['“”', '「」', '«»', '()'])
                assert.equal(line.split(left).length, line.split(right).length, tag);
        }
    }
});
