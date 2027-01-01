import { useLocale } from '../i18n/useLocale';
import { ArrowRight, BookOpen, Check, ChevronRight, Headphones, Layers, ListChecks, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { Button, ToggleButton } from 'react-aria-components';
import { course, guide, items, pairs, scripts, stages, type Script, type Stage, type Lesson } from './catalog';
import { stateOf, type Direction, type Progress } from './practice';
import type { Voice } from './audio';
import s from './Kana.module.css';

interface Actions {
    progress: Progress;
    begin: (lesson: Lesson) => void;
    resume: () => void;
    open: (script: Script, free: boolean, initial?: string[]) => void;
    practice: (keys: string[], mode: Direction) => void;
    flash: (keys: string[]) => void;
}

export function Home({ progress, begin, resume, open, review }: Actions & { review: (keys: string[]) => void }) {
    const { t } = useLocale();

    const pending = progress.resume;
    const current = pending && course(items[pending.keys[0]].script).find((l) => l.id === pending.lesson);
    const missed = progress.misses;
    return (
        <>
            {current && (
                <div className={s.resume}>
                    <strong>
                        {t(current.script)} · {t(current.title)}
                    </strong>
                    <Button className={s.primary} onPress={resume}>
                        {t('이어서 학습하기')} <ArrowRight />
                    </Button>
                </div>
            )}
            <h2>{t('어떤 문자를 배울까요?')}</h2>
            <div className={s.courses}>
                {scripts.map((script) => {
                    const rows = course(script);
                    const basic = rows.filter((l) => l.stage === '기본 문자').flatMap((l) => l.keys);
                    const count = basic.filter((key) => stateOf(progress, key) === '익힘').length;
                    const next = rows.find((l) => !progress.done.includes(l.id)) ?? rows[0];
                    const continuing = current?.script === script;
                    return (
                        <section key={script} className={s.course}>
                            <div className={s.identity}>
                                <span className={s.stamp} lang="ja" aria-hidden>
                                    {basic[0]}
                                </span>
                                <div>
                                    <h3>{t(script)}</h3>
                                    <p>
                                        {t('기본 문자')} {count} {t('/ 46자 익힘')}
                                    </p>
                                </div>
                            </div>
                            <div className={s.track}>
                                <div style={{ width: (count / 46) * 100 + '%' }} />
                            </div>
                            <div className={s.buttons}>
                                <Button
                                    className={s.primary}
                                    onPress={() => (continuing ? resume() : begin(next))}
                                    aria-label={
                                        t(script) + ' ' + (continuing ? t('이어하기') : t(next.title) + ' ' + t('시작'))
                                    }
                                >
                                    {continuing ? t('이어하기') : t(next.title) + ' ' + t('시작')} <ArrowRight />
                                </Button>
                                <Button
                                    onPress={() => open(script, false)}
                                    aria-label={t(script) + ' ' + t('전체 과정')}
                                >
                                    {t('전체 과정')}
                                </Button>
                            </div>
                        </section>
                    );
                })}
            </div>
            <h2>{t('자유 학습')}</h2>
            <div className={s.launch}>
                <Button onPress={() => open('히라가나', true)}>
                    <BookOpen />
                    {t('문자표 · 깜빡이')}
                    <ChevronRight />
                </Button>
                <Button onPress={() => open('가타카나', true, pairs[0])}>
                    <Layers />
                    {t('헷갈리는 글자')}
                    <ChevronRight />
                </Button>
                <Button
                    onPress={() =>
                        open(
                            '히라가나',
                            true,
                            course('히라가나')
                                .filter((l) => l.stage === '기본 문자')
                                .flatMap((l) => l.keys),
                        )
                    }
                >
                    <ListChecks />
                    {t('실력 확인')}
                    <ChevronRight />
                </Button>
            </div>
            {missed.length > 0 && (
                <div className={s.resume}>
                    <strong>
                        {t('복습할 글자 ·')} {missed.length}
                        {t('개')}
                    </strong>
                    <Button onPress={() => review(missed)}>{t('오답 복습하기')}</Button>
                </div>
            )}
        </>
    );
}

interface BrowseProps extends Actions {
    script: Script;
    free: boolean;
    silent: boolean;
    voice: Voice;
    initial: string[];
}

export function Directory({
    progress,
    script,
    free,
    initial,
    silent,
    voice,
    open,
    begin,
    practice,
    flash,
}: BrowseProps) {
    const { t } = useLocale();

    const [stage, setStage] = useState<Stage>(initial.length ? items[initial[0]].stage : '기본 문자');
    const [selection, setSelection] = useState(initial);
    const preview = selection[selection.length - 1];
    const [direction, setDirection] = useState<Direction>('섞어서');
    const rows = course(script);
    const group = rows.filter((l) => l.stage === stage);
    const keys = group.flatMap((l) => l.keys);
    function toggle(set: string[]) {
        setSelection((old) =>
            set.every((k) => old.includes(k)) ? old.filter((k) => !set.includes(k)) : [...new Set([...old, ...set])],
        );
    }
    function choose(letters: string[]) {
        if (items[letters[0]].script !== script) open(items[letters[0]].script, true, letters);
        setStage('기본 문자');
        setSelection(letters);
    }
    return (
        <>
            <h2>{free ? t('자유 학습') : t('전체 과정')}</h2>
            <div className={s.buttons}>
                {scripts.map((name) => (
                    <ToggleButton
                        key={t(name)}
                        isSelected={script === name}
                        onPress={() => {
                            setStage('기본 문자');
                            setSelection([]);
                            open(name, free);
                        }}
                    >
                        {t(name)}
                    </ToggleButton>
                ))}
                <Button onPress={() => open(script, !free, initial)}>
                    {free ? t('과정으로') : t('자유 학습으로')} <ArrowRight />
                </Button>
            </div>
            {free && (
                <div className={s.pairs}>
                    <strong>{t('헷갈리는 글자')}</strong>
                    {pairs.map((pair) => (
                        <ToggleButton
                            key={pair[0]}
                            isSelected={selection.length === 2 && pair.every((key) => selection.includes(key))}
                            onPress={() => choose(pair)}
                        >
                            <span lang="ja">{pair.join(' · ')}</span>
                        </ToggleButton>
                    ))}
                </div>
            )}
            <div className={s.tabs}>
                {stages
                    .filter((name) => rows.some((l) => l.stage === name))
                    .map((name) => (
                        <ToggleButton
                            key={t(name)}
                            isSelected={stage === name}
                            onPress={() => {
                                setStage(name);
                                setSelection([]);
                            }}
                        >
                            {t(name)}
                        </ToggleButton>
                    ))}
            </div>
            <p className={s.tip}>
                {free && stage === '기본 문자'
                    ? t('행을 고르거나 글자를 하나씩 선택하세요. 여러 행을 함께 연습할 수 있어요.')
                    : t(guide[stage])}
            </p>
            {free && (
                <div className={s.pairs}>
                    <Button onPress={() => toggle(keys)}>
                        {selection.length === keys.length ? t('전체 해제') : t('전체 선택')}
                    </Button>
                    <span>
                        {selection.length === 1
                            ? t('글자를 하나 더 고르면 퀴즈를 풀 수 있어요.')
                            : t('행이나 글자를 골라 보세요.')}
                    </span>
                </div>
            )}
            {group.map((row) => (
                <div key={row.id} className={s.row}>
                    {free ? (
                        <ToggleButton
                            isSelected={row.keys.every((k) => selection.includes(k))}
                            onPress={() => toggle(row.keys)}
                        >
                            {t(row.title)}
                        </ToggleButton>
                    ) : (
                        <strong>{t(row.title)}</strong>
                    )}
                    <div className={s.letters}>
                        {row.keys.map((key) => {
                            const state = stateOf(progress, key);
                            return free ? (
                                <ToggleButton
                                    key={key}
                                    isSelected={selection.includes(key)}
                                    aria-label={key + ' ' + state}
                                    onPress={() => toggle([key])}
                                >
                                    <span lang="ja">{key}</span>
                                    {selection.includes(key) && <Check size={14} />}
                                </ToggleButton>
                            ) : (
                                <div key={key}>
                                    <span lang="ja">{key}</span>
                                    <small>{state}</small>
                                </div>
                            );
                        })}
                    </div>
                    {!free && (
                        <Button
                            onPress={() => begin(row)}
                            aria-label={row.title + (progress.done.includes(row.id) ? ' 다시 배우기' : ' 배우기')}
                        >
                            {progress.done.includes(row.id) ? t('다시 배우기') : t('배우기')} <ChevronRight />
                        </Button>
                    )}
                </div>
            ))}
            {free && (
                <div className={s.tray} data-active={selection.length > 0 || undefined}>
                    <div className={s.buttons}>
                        <strong aria-live="polite">
                            {selection.length}
                            {t('개 선택')}
                        </strong>
                        <Button isDisabled={!selection.length} onPress={() => flash(selection)}>
                            <Layers />
                            {t('깜빡이')}
                        </Button>
                        {!silent && (
                            <Button isDisabled={!preview} onPress={() => void voice.play(preview)}>
                                <Volume2 />
                                {preview && <span lang="ja">{preview}</span>} {t('듣기')}
                            </Button>
                        )}
                        <label>
                            {t('유형')}{' '}
                            <select
                                value={silent && direction === '듣기' ? '읽기' : direction}
                                onChange={(e) => setDirection(e.target.value as Direction)}
                            >
                                {['섞어서', '읽기', '글자 찾기', ...(silent ? [] : ['듣기'])].map((d) => (
                                    <option key={d}>{d}</option>
                                ))}
                            </select>
                        </label>
                        <Button
                            className={s.primary}
                            isDisabled={!selection.length}
                            onPress={() => practice(selection, silent && direction === '듣기' ? '읽기' : direction)}
                        >
                            {direction === '듣기' && !silent ? <Headphones /> : <ListChecks />}
                            {selection.length === 1 ? t('카드 확인') : t('퀴즈 시작')}
                        </Button>
                    </div>
                </div>
            )}
        </>
    );
}
