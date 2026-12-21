import { ArrowRight, Check, ChevronLeft, ChevronRight, Layers, Pause, Play, Shuffle, Volume2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, ToggleButton } from 'react-aria-components';
import { beats, course, guide, items, label, type Lesson } from './catalog';
import { answer, shuffled, score, switchToReading, type Session } from './practice';
import type { Voice } from './audio';
import s from './Kana.module.css';

interface SoundProps {
    voice: Voice;
    silent: boolean;
}

function Sound({ glyph, voice, silent }: SoundProps & { glyph: string }) {
    return silent ? null : (
        <Button aria-label={glyph + ' 발음 듣기'} onPress={() => void voice.play(glyph)}>
            <Volume2 />
            발음 듣기
        </Button>
    );
}

function Rhythm({ glyph }: { glyph: string }) {
    const [pick, setPick] = useState<number>();
    const target = beats[glyph];
    const stop = items[glyph].stage === '촉음';
    return (
        <div>
            <p>{stop ? '한 박자 멈추는 곳' : '앞 소리를 길게 늘이는 곳'}을 눌러 보세요.</p>
            <div className={s.options}>
                {Array.from(glyph, (c, i) => (
                    <Button
                        key={i}
                        aria-label={String(i + 1) + '번째 박자 ' + c}
                        className={pick !== undefined && target.includes(i) ? s.beat : undefined}
                        onPress={() => setPick(i)}
                    >
                        <span lang="ja">{c}</span>
                    </Button>
                ))}
            </div>
            <span role="status">
                {pick !== undefined &&
                    (target.includes(pick) ? '맞아요. ' : '다시 짚어 보세요. ') +
                        target.map((i) => String(i + 1) + '번째').join('와 ') +
                        ' 박자예요.'}
            </span>
        </div>
    );
}

interface StudyProps extends SoundProps {
    session: Session;
    update: (next: Session) => void;
    flash: (keys: string[]) => void;
}

export function Study({ session, voice, silent, update, flash }: StudyProps) {
    const { steps, index } = session;
    const step = steps[index];
    const item = items[step.key];
    const [ko, setKo] = useState(true);
    const [roman, setRoman] = useState(true);
    const compare = step.kind === 'compare';
    const [shown, setShown] = useState(-1);
    const total = steps.filter((s) => s.kind === 'quiz' && !s.extra).length;
    const number = steps.slice(0, index + 1).filter((s) => s.kind === 'quiz' && !s.extra).length;
    const last = index === steps.length - 1;
    const lesson = course(item.script).find((l) => l.id === session.lesson);
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
        heading.current?.focus({ preventScroll: true });
        heading.current?.scrollIntoView({ block: 'nearest' });
    }, [index]);
    function next() {
        voice.stop();
        update({ ...session, index: index + 1 });
    }
    return (
        <section className={s.study}>
            <h2 ref={heading} tabIndex={-1}>
                {lesson ? lesson.script + ' · ' + lesson.title : '자유 학습'}{' '}
                <small>
                    {step.kind === 'quiz'
                        ? step.extra
                            ? '재도전'
                            : '문제 ' + number + ' / ' + total
                        : compare
                          ? '스스로 확인'
                          : '새 글자 ' + step.range.length + ' / ' + session.keys.length}
                </small>
            </h2>
            <div className={s.track}>
                <div style={{ width: (100 * (index + 1)) / steps.length + '%' }} />
            </div>
            {step.kind === 'quiz' ? (
                <Question
                    key={index}
                    session={session}
                    silent={silent}
                    voice={voice}
                    update={update}
                    next={next}
                    last={last}
                />
            ) : (
                <>
                    <div className={s.center}>
                        <div className={s.glyph} data-long={item.glyph.length > 2 || undefined} lang="ja">
                            {item.glyph}
                        </div>
                        {compare && shown !== index ? (
                            <Button onPress={() => setShown(index)}>읽기 확인</Button>
                        ) : (
                            <>
                                <div className={s.reading}>
                                    {ko && item.korean} {roman && <span lang="en">{item.roman}</span>}
                                </div>
                                <Sound glyph={item.glyph} voice={voice} silent={silent} />
                            </>
                        )}
                        {!compare && beats[item.glyph] && <Rhythm key={item.glyph} glyph={item.glyph} />}
                        {!compare && (
                            <div className={s.options}>
                                <ToggleButton isSelected={ko} onChange={setKo}>
                                    한글 힌트
                                </ToggleButton>
                                <ToggleButton isSelected={roman} onChange={setRoman}>
                                    로마자
                                </ToggleButton>
                            </div>
                        )}
                    </div>
                    <p className={s.tip}>
                        {item.stage === '기본 문자' && !['を', 'ん', 'ヲ', 'ン'].includes(item.glyph)
                            ? '발음을 듣고 따라 읽어 보세요. 익숙해지면 힌트를 끄고 읽어 보세요.'
                            : guide[item.stage]}
                    </p>
                    <div className={s.buttons}>
                        <Button onPress={() => flash(step.range)}>
                            <Layers />
                            깜빡이
                        </Button>
                        <Button className={s.primary} onPress={next}>
                            {last ? '결과 보기' : steps[index + 1].kind === 'learn' ? '다음 글자' : '퀴즈 시작'}
                            <ArrowRight />
                        </Button>
                    </div>
                </>
            )}
        </section>
    );
}

interface QuestionProps extends Omit<StudyProps, 'flash'> {
    next: () => void;
    last: boolean;
}
function Question({ session, voice, silent, update, next, last }: QuestionProps) {
    const step = session.steps[session.index];
    const { key, mode, choices, answer: chosen } = step;
    const [heard, setHeard] = useState(false);
    const [broken, setBroken] = useState(false);
    const [playing, setPlaying] = useState(false);
    const listening = mode === '듣기';
    const answered = chosen !== undefined;
    const button = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (answered) button.current?.focus();
    }, [answered]);
    function listen() {
        setHeard(false);
        setPlaying(true);
        setBroken(false);
        void voice
            .play(
                key,
                () => {
                    setBroken(true);
                    if (session.direction !== '듣기') update(switchToReading(session));
                },
                () => {
                    setHeard(true);
                },
            )
            .finally(() => setPlaying(false));
    }
    function respond(value: string) {
        voice.stop();
        update(answer(session, value));
    }
    return (
        <>
            <div className={s.center}>
                <p>
                    {listening
                        ? '발음을 듣고 글자를 고르세요.'
                        : mode === '읽기'
                          ? '어떻게 읽을까요?'
                          : '어떤 글자일까요?'}
                </p>
                {listening ? (
                    <Button onPress={listen} isDisabled={playing || answered}>
                        <Volume2 />
                        {heard ? '다시 듣기' : '문제 듣기'}
                    </Button>
                ) : mode === '읽기' ? (
                    <div className={s.glyph} data-long={key.length > 2 || undefined} lang="ja">
                        {key}
                    </div>
                ) : (
                    <div className={s.reading}>{label(key)}</div>
                )}
                {listening && broken && (
                    <Button onPress={() => update(switchToReading(session, true))}>문자 연습으로 전환</Button>
                )}
            </div>
            <div className={s.choices}>
                {choices.map((k) => (
                    <Button
                        key={k}
                        isDisabled={answered || (listening && !heard)}
                        onPress={() => respond(k)}
                        className={answered && k === key ? s.right : k === chosen ? s.wrong : undefined}
                    >
                        {answered && k === key && <Check aria-label="정답" />}
                        {mode === '읽기' ? label(k) : <span lang="ja">{k}</span>}
                    </Button>
                ))}
            </div>
            {!answered ? (
                <Button className={s.skip} isDisabled={listening && !heard} onPress={() => respond('')}>
                    모르겠어요
                </Button>
            ) : (
                <div className={s.feedback}>
                    <strong role="status">{chosen === key ? '정답이에요!' : '다시 확인해 보세요.'}</strong>
                    {[key, ...(chosen && chosen !== key ? [chosen] : [])].map((k) => (
                        <div key={k} className={s.pairs}>
                            <b>{k === key ? '정답' : '내 선택'}</b>
                            <span lang="ja">{k}</span>
                            {label(k)}
                            <Sound glyph={k} silent={silent} voice={voice} />
                        </div>
                    ))}
                    <Button ref={button} className={s.primary} onPress={next}>
                        {last ? '결과 보기' : '계속하기'} <ArrowRight />
                    </Button>
                </div>
            )}
        </>
    );
}

interface ResultProps {
    session: Session;
    begin: (lesson: Lesson) => void;
    practice: (keys: string[], mode: Session['direction'], pool?: string[]) => void;
    review: (keys: string[]) => void;
    exit: () => void;
}
export function Result({ session, begin, practice, review, exit }: ResultProps) {
    const { correct, total, missed, recovered } = score(session);
    const rows = course(items[session.keys[0]].script);
    const index = rows.findIndex((l) => l.id === session.lesson);
    const lesson = rows[index];
    const next = lesson && rows[index + 1];
    const heading = useRef<HTMLHeadingElement>(null);
    useEffect(() => heading.current?.focus(), []);
    return (
        <section className={s.study}>
            <h2 tabIndex={-1} ref={heading}>
                {lesson ? lesson.title : '자유 학습'} 결과
            </h2>
            <div className={s.center}>
                <strong className={s.reading}>{total ? '정답 ' + correct + ' / ' + total : '카드 확인 완료'}</strong>
                {!!recovered.length && (
                    <p>
                        다시 맞힌 글자　<span lang="ja">{recovered.join(' · ')}</span>
                    </p>
                )}
                {!!missed.length && (
                    <p>
                        복습할 글자　<span lang="ja">{missed.join(' · ')}</span>
                    </p>
                )}
            </div>
            <div className={s.buttons}>
                {!!missed.length && <Button onPress={() => review(missed)}>틀린 글자 복습</Button>}
                <Button
                    onPress={() =>
                        lesson ? begin(lesson) : practice(session.keys, session.direction, session.steps[0].range)
                    }
                >
                    다시 하기
                </Button>
                {next && (
                    <Button className={s.primary} onPress={() => begin(next)}>
                        다음 · {next.title}
                        <ArrowRight />
                    </Button>
                )}
                {!!session.rest.length && (
                    <Button
                        className={s.primary}
                        onPress={() => practice(session.rest, session.direction, session.steps[0].range)}
                    >
                        다음 {Math.min(10, session.rest.length)}개<ArrowRight />
                    </Button>
                )}
                {!next && !session.rest.length && (
                    <Button className={s.primary} onPress={exit}>
                        학습 홈으로
                    </Button>
                )}
            </div>
        </section>
    );
}

export function Flash({ keys, voice, silent, exit }: SoundProps & { keys: string[]; exit: () => void }) {
    const [deck, setDeck] = useState(keys);
    const [index, setIndex] = useState(0);
    const [revealed, setRevealed] = useState(false);
    const [running, setRunning] = useState(false);
    const [loading, setLoading] = useState(false);
    const [seconds, setSeconds] = useState(2);
    const [mute, setMute] = useState(silent);
    const key = deck[index];
    const { play, stop } = voice;
    function reveal() {
        setRevealed(true);
        if (mute || silent) return;
        setLoading(true);
        void play(key).finally(() => setLoading(false));
    }
    function move(offset: number) {
        stop();
        setRevealed(false);
        setIndex((i) => (i + offset + deck.length) % deck.length);
    }
    useEffect(() => {
        function hide() {
            if (document.hidden) setRunning(false);
        }
        document.addEventListener('visibilitychange', hide);
        return () => document.removeEventListener('visibilitychange', hide);
    }, []);
    useEffect(() => {
        if (!running || loading) return;
        const timer = window.setTimeout(
            () => {
                if (revealed) move(1);
                else reveal();
            },
            (revealed ? 2 : seconds) * 1000,
        );
        return () => clearTimeout(timer);
    }, [running, revealed, seconds, key, mute, silent, loading, index]);
    return (
        <section className={s.study}>
            <h2>
                깜빡이{' '}
                <small>
                    {index + 1} / {deck.length}
                </small>
            </h2>
            <div className={s.center}>
                <div lang="ja" className={s.glyph} data-long={key.length > 2 || undefined}>
                    {key}
                </div>
                {revealed ? <div className={s.reading}>{label(key)}</div> : <Button onPress={reveal}>읽기 확인</Button>}
            </div>
            <div className={s.transport}>
                <Button onPress={() => move(-1)}>
                    <ChevronLeft />
                    이전
                </Button>
                <Button
                    className={s.primary}
                    onPress={() => {
                        stop();
                        setRunning(!running);
                    }}
                >
                    {running ? (
                        <>
                            <Pause />
                            일시 정지
                        </>
                    ) : (
                        <>
                            <Play />
                            자동 재생
                        </>
                    )}
                </Button>
                <Button onPress={() => move(1)}>
                    다음
                    <ChevronRight />
                </Button>
            </div>
            <div className={s.options}>
                <label>
                    대기 시간{' '}
                    <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                        {[1, 2, 3, 5].map((n) => (
                            <option key={n} value={n}>
                                {n}초
                            </option>
                        ))}
                    </select>
                </label>
                <Button
                    onPress={() => {
                        stop();
                        setDeck((shuffle) => shuffled(shuffle));
                        setIndex(0);
                        setRevealed(false);
                    }}
                >
                    <Shuffle />
                    섞기
                </Button>
                {!silent && (
                    <ToggleButton
                        isSelected={mute}
                        onChange={(v) => {
                            stop();
                            setMute(v);
                        }}
                    >
                        음소거
                    </ToggleButton>
                )}
                <Button onPress={exit}>깜빡이 종료</Button>
            </div>
        </section>
    );
}
