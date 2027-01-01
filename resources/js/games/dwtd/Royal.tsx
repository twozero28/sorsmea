import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { languages, names, type Language } from '../../i18n/languages';
import { download } from '../../tools/share';
import {
    stage,
    commit,
    Conflict,
    emptyBook,
    history,
    loadBook,
    DamagedBook,
    restore,
    type RecordBook,
} from './core/storage';
import { replay, type Game } from './core/game';
import { speakerKind, extra, heading, localize, reaction, say, scene, type Texts } from './story';
import GameLoadError from './GameLoadError';
import Share from './Share';
import LazyStage from './LazyStage';
import styles from './royal.module.css';

const dictionaries = import.meta.glob<Texts>('../../../data/dwtd/{ko,en,ja,zh-Hans,es}.json', { import: 'default' });
const audio = import.meta.glob<string>('../../../game-assets/dwtd/audio/*', {
    query: '?url',
    import: 'default',
    eager: true,
});
function sound(name: string) {
    return new Audio(audio['../../../game-assets/dwtd/audio/' + name]);
}

export default function Royal({ site }: { site: Language }) {
    const [data, setData] = useState(emptyBook);
    const [ready, setReady] = useState(false);
    const [status, message] = useState('');
    const [view, show] = useState<'menu' | 'play' | 'shelf'>('menu');
    const [text, setText] = useState<{ lang: Language; t: Texts }>();
    const [requested, setRequested] = useState<{ language: Language | null }>();
    const [failedLanguage, setFailedLanguage] = useState<Language>();
    const revision = useRef(-1);
    const damagedRevision = useRef(0);
    const queue = useRef(Promise.resolve());
    const latest = useRef<RecordBook | null>(null);
    const container = useRef<HTMLElement>(null);
    const background = useRef<HTMLAudioElement | null>(null);
    const target = (requested ? requested.language : data.language) ?? site;
    const lang = text?.lang ?? site;
    const { library, books } = useMemo(() => history(data.past), [data.past]);
    const game = useMemo(
        () => data.current && replay(data.current.seed, data.current.choices, library),
        [data.current, library],
    );
    const playing = view === 'play' && game;
    const track = playing
        ? playing.done
            ? 'winter'
            : playing.k === 'P12'
              ? 'danger'
              : playing.k.startsWith('P')
                ? 'feast'
                : 'court'
        : null;
    useEffect(() => {
        let active = true;
        loadBook()
            .then(
                (row) => {
                    if (!active) return;
                    revision.current = row.revision;
                    setData(row.data);
                    if (row.unsaved) message('fail');
                },
                (error) => {
                    if (!active) return;
                    if (error instanceof DamagedBook) damagedRevision.current = error.revision;
                    message('temporary');
                },
            )
            .finally(() => {
                if (active) setReady(true);
            });

        return () => {
            active = false;
        };
    }, []);
    // 원고가 도착한 시점의 진행 상태에 언어만 반영한다.
    const acceptLanguage = useEffectEvent((loaded: Language, entries: Texts) => {
        setText({ lang: loaded, t: { ...entries, ...localize(loaded, extra) } });
        setFailedLanguage(undefined);
        if (requested) {
            update({ language: requested.language });
            setRequested(undefined);
        }
    });
    useEffect(() => {
        if (!ready || (!requested && text?.lang === target)) return;
        let active = true;
        dictionaries['../../../data/dwtd/' + target + '.json']().then(
            (t) => {
                if (active) acceptLanguage(target, t);
            },
            () => {
                if (!active) return;
                setFailedLanguage(target);
                setRequested(undefined);
            },
        );
        return () => {
            active = false;
        };
    }, [ready, target, requested, text?.lang]);
    useEffect(() => {
        if (!track || !data.music) return;
        const music = sound(track + '.ogg');
        music.loop = true;
        background.current = music;
        music.volume = 0;
        void music.play().catch(() => {});
        return () => {
            music.pause();
            background.current = null;
        };
    }, [data.music, track]);
    useEffect(() => {
        if (background.current) background.current.volume = data.volume / 200;
    }, [data.volume, data.music, track]);
    const cue = playing
        ? data.reaction
            ? 'seal'
            : playing.k === 'P01' && data.line === 7
              ? 'creak'
              : playing.done
                ? 'bell'
                : data.line === 0
                  ? 'page'
                  : 'pen'
        : null;
    useEffect(() => {
        if (!cue || !data.sound) return;
        const effect = sound(cue + '.wav');
        effect.volume = data.volume / 100;
        void effect.play().catch(() => {});
        return () => effect.pause();
    }, [cue, data.sound, data.volume]);
    function update(changes: Partial<RecordBook>) {
        const next = { ...data, ...changes, savedAt: Date.now() };
        setData(next);
        if (revision.current < 0) return;
        latest.current = next;
        stage(next, revision.current);
        queue.current = queue.current.then(async () => {
            try {
                revision.current = await commit(next, revision.current);
                if (latest.current && latest.current !== next) stage(latest.current, revision.current);
                message('');
            } catch (error) {
                message(error instanceof Conflict ? 'stale' : 'fail');
            }
        });
    }
    async function replace(next: RecordBook) {
        const labels = text!.t;
        function info(entry: RecordBook) {
            const date = entry.savedAt ? new Date(entry.savedAt).toLocaleString(lang) : '—';
            const total = history(entry.past);
            const complete = entry.current && replay(entry.current.seed, entry.current.choices, total.library).done;
            return date + ' · ' + labels.shelf + ' ' + (entry.past.length + Number(complete));
        }
        if (
            !window.confirm(
                [labels.replace, labels.current + '  ' + info(data), labels.restore + '  ' + info(next)].join('\n'),
            )
        )
            return;
        await queue.current;
        const current = revision.current < 0 ? damagedRevision.current : revision.current;
        try {
            revision.current = await commit(next, current, true);
        } catch (error) {
            message(error instanceof Conflict ? 'stale' : 'fail');
            return;
        }
        setData(next);
        message('');
        show('menu');
    }
    function start() {
        if (game && !game.done && !window.confirm(text!.t.overwrite)) return;
        update({
            past: game?.done && data.current ? [...data.past, data.current] : data.past,
            current: { seed: crypto.getRandomValues(new Uint32Array(1))[0], choices: [] },
            reaction: false,
            line: 0,
        });
        show('play');
    }
    if (!ready || (!text && !failedLanguage)) return <div role="status">…</div>;
    const labels = text?.t ?? localize(site, extra);
    const languagePicker = (
        <select
            value={(requested ? requested.language : data.language) ?? ''}
            aria-label={labels.language ?? labels.site}
            aria-busy={!!requested}
            onChange={(e) => setRequested({ language: (e.target.value as Language) || null })}
        >
            <option value="">{labels.site}</option>
            {languages.map((l) => (
                <option value={l} key={l}>
                    {names[l]}
                </option>
            ))}
        </select>
    );
    const backup = (
        <Button
            onPress={() => download(new Blob([JSON.stringify(data)], { type: 'application/json' }), 'sorsmea.json')}
        >
            {labels.backup}
        </Button>
    );
    if (!text)
        return (
            <section className={styles.royal} lang={site}>
                <GameLoadError site={site} missing={failedLanguage !== site ? failedLanguage : undefined} />
                <div className={styles.bar}>
                    {languagePicker}
                    {backup}
                </div>
            </section>
        );
    const { t } = text;
    const volumes = game?.done && !data.reaction ? [...books, game] : books;
    function favorite(id: string) {
        const marked = data.favorites.includes(id);
        return (
            <Button
                onPress={() =>
                    update({ favorites: marked ? data.favorites.filter((k) => k !== id) : [...data.favorites, id] })
                }
            >
                {marked ? '★ ' + t.unmark : '☆ ' + t.mark}
            </Button>
        );
    }
    return (
        <section className={styles.royal} lang={lang} tabIndex={-1} ref={container} aria-label={t.title}>
            <div className={styles.bar}>
                {view !== 'menu' && <Button onPress={() => show('menu')}>{t.menu}</Button>}
                {view !== 'shelf' && (
                    <Button onPress={() => show('shelf')}>
                        {t.shelf} · {volumes.length}
                    </Button>
                )}
                {languagePicker}
            </div>
            {failedLanguage && <GameLoadError site={lang} missing={failedLanguage} />}
            {status && <p role="alert">{t[status]}</p>}
            {view === 'menu' && (
                <div className={styles.menu}>
                    <small>♛　{t.royal}</small>
                    <h2>{t.title}</h2>
                    <p>{t.intro}</p>
                    {game && <Button onPress={() => show('play')}>{t.continue}</Button>}
                    <Button onPress={start}>{game ? t.new : t.begin}</Button>
                    <p>{t.content}</p>
                </div>
            )}
            {playing && (
                <Audience
                    read={books.some((book) => book.seen.has(playing.k))}
                    game={playing}
                    data={data}
                    t={t}
                    lang={lang}
                    update={update}
                    cue={cue}
                >
                    {favorite(playing.k)}
                    <Button onPress={start}>{t.new}</Button>
                    <Share
                        count={new Set(volumes.map((g) => g.k)).size}
                        key={playing.k}
                        game={playing}
                        t={t}
                        lang={lang}
                    />
                </Audience>
            )}
            {view === 'shelf' && <Shelf lang={lang} books={volumes} data={data} t={t} favorite={favorite} />}
            <details>
                <summary>{t.settings}</summary>
                <div className={styles.bar}>
                    <label>
                        {t.master} {data.volume}%{' '}
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={data.volume}
                            onChange={(e) => update({ volume: Number(e.target.value) })}
                        />
                    </label>
                    {(['music', 'sound', 'caption', 'motion'] as const).map((k) => (
                        <Button
                            key={k}
                            aria-pressed={k === 'motion' ? !data[k] : data[k]}
                            onPress={() => update({ [k]: !data[k] })}
                        >
                            {t[k]} · {(k === 'motion' ? !data[k] : data[k]) ? t.on : t.off}
                        </Button>
                    ))}
                    {backup}
                    <Button
                        onPress={() =>
                            void loadBook(true)
                                .then((row) => replace(row.data))
                                .catch(() => message('broken'))
                        }
                    >
                        {t.recover}
                    </Button>
                    <label>
                        {t.restore}
                        <input
                            type="file"
                            accept=".json,application/json"
                            onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                if (file.size > 16000000) {
                                    message('broken');
                                    return;
                                }
                                void file
                                    .text()
                                    .then((raw) => replace(restore(raw)))
                                    .catch(() => message('broken'));
                            }}
                        />
                    </label>
                </div>
            </details>
        </section>
    );
}

interface Props {
    read: boolean;
    game: Game;
    data: RecordBook;
    t: Texts;
    lang: Language;
    children: React.ReactNode;
    cue: string | null;
    update: (v: Partial<RecordBook>) => void;
}
function Audience({ read, game, data, t, lang, children, update, cue }: Props) {
    const beats = scene(game, lang, t);
    const last = game.log.at(-1);
    const line = Math.min(data.line, beats.length - 1);
    const [speaker, body] = data.reaction ? [t.result, reaction(t, last!.id) || say(t, last!.id)] : beats[line];
    const key = data.reaction ? last!.k : game.k;
    const page = useRef<HTMLDivElement>(null);
    const more = data.reaction || line < beats.length - 1;
    // 서막의 고정 대사만 넘긴다. 선택 결과와 회상, 건강 경고는 매번 보여 준다.
    const canSkip = read && key.startsWith('P') && !data.reaction && line + 1 < beats.length - 1;
    useEffect(() => {
        page.current?.focus({ preventScroll: true });
        if (page.current && page.current.getBoundingClientRect().top < 0)
            page.current.scrollIntoView({ block: 'start' });
    }, [line, key, data.reaction]);
    return (
        <>
            <div ref={page} tabIndex={-1} className={styles.play}>
                <div className={styles.stage}>
                    <LazyStage
                        game={game}
                        speaker={speakerKind(lang, speaker)}
                        line={line}
                        reaction={data.reaction}
                        motion={data.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches}
                        message={t.no3d}
                    />
                </div>
                <div aria-live="polite" aria-atomic="true">
                    <small>
                        {t.age.replace('{0}', String(data.reaction ? Math.floor(last!.day / 360) : game.age))}　·　
                        {heading(t, key)}
                    </small>
                    <p>
                        {speaker && <strong>{speaker}　</strong>}
                        {body}
                    </p>
                </div>
                {data.caption && cue && <small>♪ {t[cue === 'seal' ? 'stamp' : cue]}</small>}
                <div className={styles.choices}>
                    {canSkip && <Button onPress={() => update({ line: beats.length - 1 })}>{t.skip}</Button>}
                    {more ? (
                        <Button onPress={() => update({ line: data.reaction ? 0 : line + 1, reaction: false })}>
                            {t.next}　→
                        </Button>
                    ) : game.done ? (
                        <>
                            <blockquote>{t[key + '.margin']}</blockquote>
                            {children}
                        </>
                    ) : (
                        game.options.map(({ id }, i) => (
                            <Button
                                key={id}
                                onPress={() =>
                                    update({
                                        current: { seed: game.seed, choices: [...data.current!.choices, id] },
                                        line: 0,
                                        reaction: !!reaction(t, id),
                                    })
                                }
                            >
                                <b>{i + 1}</b> {say(t, id)}
                            </Button>
                        ))
                    )}
                </div>
            </div>
            <Journal game={game} t={t} />
        </>
    );
}

function Journal({ game, t }: { game: Game; t: Texts }) {
    return (
        <details>
            <summary>
                {t.timeline} · {game.log.length}
            </summary>
            <ol>
                {game.log.map((row, i) => (
                    <li key={i}>
                        <strong>{heading(t, row.k)}</strong>　{say(t, row.id)}
                        <br />
                        {reaction(t, row.id)}
                    </li>
                ))}
            </ol>
            {[...game.pending, ...game.archive].map((row, i) => (
                <p key={i}>
                    {'reason' in row
                        ? row.reason === '대신에게 맡김'
                            ? t.hand
                            : row.reason === '생이 끝나 미완'
                              ? t.ended
                              : t.absent
                        : t.promises}{' '}
                    · {say(t, row.quote)}
                </p>
            ))}
        </details>
    );
}

function Shelf({
    lang,
    books,
    data,
    t,
    favorite,
}: {
    lang: Language;
    books: Game[];
    data: RecordBook;
    t: Texts;
    favorite: (id: string) => React.ReactNode;
}) {
    const [q, search] = useState('');
    const [star, filter] = useState(false);
    const found = new Set(books.map((g) => g.k));
    return (
        <>
            <h2>{t.shelf}</h2>
            <input
                type="search"
                aria-label={t.find}
                placeholder={t.find}
                value={q}
                onChange={(e) => search(e.target.value)}
            />
            <Button aria-pressed={star} onPress={() => filter(!star)}>
                {star ? '★' : '☆'} {t.star}
            </Button>
            {!books.length && <p>{t.empty}</p>}
            {books
                .map((game, i) => {
                    if (star && !data.favorites.includes(game.k)) return null;
                    if (
                        q &&
                        ![game.k, ...game.seen].some((k) =>
                            (heading(t, k) + ' ' + t[k + '.body']).toLowerCase().includes(q.toLowerCase()),
                        )
                    )
                        return null;
                    return (
                        <details key={i}>
                            <summary>
                                {t.volume.replace('{0}', String(i + 1))} · {heading(t, game.k)}
                            </summary>
                            <p>{t[game.k + '.body']}</p>
                            <blockquote>{t[game.k + '.margin']}</blockquote>
                            {favorite(game.k)}
                            <Share count={found.size} game={game} t={t} lang={lang} />
                            <Journal game={game} t={t} />
                        </details>
                    );
                })
                .reverse()}
            <h3>
                {t.index} · {found.size}/200
            </h3>
            {Array.from({ length: 200 }, (_, i) => {
                const k = 'E' + String(i + 1).padStart(3, '0');
                return (
                    <details key={k}>
                        <summary>
                            {i + 1} · {found.has(k) ? heading(t, k) : t.locked}
                        </summary>
                        <p>{found.has(k) ? t[k + '.body'] : t[k + '.hint']}</p>
                    </details>
                );
            })}
        </>
    );
}
