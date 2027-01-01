import { useLocale } from '../i18n/useLocale';
import { ArrowLeft, Settings, Trash2, VolumeX } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Button, ToggleButton } from 'react-aria-components';
import ToolLayout from '../layouts/ToolLayout';
import type { ToolProps } from '../types/tools';
import { readLocal, writeLocal, withLocalLock } from '../tools/local';
import { items, type Lesson, type Script } from '../kana/catalog';
import {
    continueQuiz,
    fresh,
    startLesson,
    startQuiz,
    switchToReading,
    updateProgress,
    restore,
    type Direction,
    type Session,
} from '../kana/practice';
import { useVoice } from '../kana/audio';
import { Home, Directory } from '../kana/Directory';
import { Study, Result, Flash } from '../kana/Study';
import s from '../kana/Kana.module.css';

const storage = 'sorsmea.kana.v1';
function readProgress() {
    return restore(readLocal<unknown>(storage, null, (value): value is unknown => value !== undefined));
}
interface BrowserView {
    script: Script;
    free: boolean;
    initial: string[];
}

export default function JapaneseKana({ tool }: ToolProps) {
    const { t } = useLocale();

    const [progress, setProgress] = useState(fresh);
    const [temporary, setTemporary] = useState(false);
    const [browse, setBrowse] = useState<BrowserView>();
    const [session, setSession] = useState<Session>();
    const [deck, setDeck] = useState<string[]>();
    const [silent, setSilent] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const panel = useRef<HTMLDivElement>(null);
    const voice = useVoice();
    useEffect(() => {
        setProgress(readProgress());
        function sync(event: StorageEvent) {
            if (event.key === storage || event.key === null) setProgress(readProgress());
        }
        window.addEventListener('storage', sync);
        setSilent(readLocal('sorsmea.kana.silent', false, (v): v is boolean => typeof v === 'boolean'));
        return () => window.removeEventListener('storage', sync);
    }, []);
    function save(session?: Session) {
        void withLocalLock(storage, () => {
            const next = session ? updateProgress(readProgress(), session) : fresh();
            setTemporary(!writeLocal(storage, next));
            setProgress(next);
        });
    }
    const focusRequested = useRef(false);
    useLayoutEffect(() => {
        if (!focusRequested.current) return;
        focusRequested.current = false;
        panel.current?.focus({ preventScroll: true });
        panel.current?.scrollIntoView({ block: 'start' });
    });
    function focus() {
        voice.stop();
        setConfirm(false);
        focusRequested.current = true;
    }
    function home() {
        setDeck(undefined);
        setSession(undefined);
        setBrowse(undefined);
        focus();
    }
    function update(next: Session) {
        setSession(next);
        save(next);
    }
    function begin(lesson: Lesson) {
        update(startLesson(lesson, silent));
        focus();
    }
    function practice(keys: string[], mode: Direction) {
        setSession(startQuiz(keys, mode, silent));
        focus();
    }
    function open(script: Script, free: boolean, initial: string[] = []) {
        setSession(undefined);
        setBrowse({ script, free, initial });
        focus();
    }
    function review(keys: string[]) {
        if (keys.length === 1) open(items[keys[0]].script, true, keys);
        else practice(keys, '섞어서');
    }
    function resume() {
        if (progress.resume) setSession(silent ? switchToReading(progress.resume, true) : progress.resume);
        focus();
    }
    function flash(keys: string[]) {
        setDeck(keys);
        focus();
    }
    function back() {
        if (deck) setDeck(undefined);
        else if (session) setSession(undefined);
        else setBrowse(undefined);
        focus();
    }
    const actions = { progress, begin, resume, open, practice, flash, review };
    const sound = { voice, silent };
    return (
        <ToolLayout tool={tool}>
            <div className={s.panel} ref={panel} tabIndex={-1}>
                {(browse || session || deck) && (
                    <Button className={s.back} onPress={back}>
                        <ArrowLeft />
                        {deck ? t('깜빡이 닫기') : session && browse ? t('선택으로 돌아가기') : t('학습 홈')}
                    </Button>
                )}
                {temporary && <p role="status">{t('이 기기에 저장할 수 없어 지금 화면에서만 기록이 유지돼요.')}</p>}
                {voice.failed && (
                    <p role="status">{t('소리를 재생할 수 없어요. 연결을 확인하거나 문자로 연습하세요.')}</p>
                )}
                {browse && (
                    <div hidden={!!session || !!deck}>
                        <Directory key={browse.initial.join()} {...actions} {...browse} {...sound} />
                    </div>
                )}
                {deck ? (
                    <Flash keys={deck} {...sound} exit={back} />
                ) : session ? (
                    session.index === session.steps.length ? (
                        <Result
                            begin={begin}
                            review={review}
                            session={session}
                            exit={home}
                            continueQuiz={(action) => {
                                setSession(continueQuiz(session, action, silent));
                                focus();
                            }}
                        />
                    ) : (
                        <Study session={session} {...sound} update={update} flash={flash} />
                    )
                ) : (
                    !browse && <Home {...actions} />
                )}
                {!session && !deck && (
                    <>
                        <div className={s.pairs}>
                            <ToggleButton
                                isSelected={silent}
                                onChange={(v) => {
                                    voice.stop();
                                    setSilent(v);
                                    writeLocal('sorsmea.kana.silent', v);
                                }}
                            >
                                <VolumeX />
                                {t('소리 없이 연습')}
                            </ToggleButton>
                            <span>{t('한글은 발음에 가까운 힌트예요.')}</span>
                        </div>
                        <details className={s.settings}>
                            <summary>
                                <Settings size={20} /> {t('학습 기록과 발음 정보')}
                            </summary>
                            <p>{t('학습 기록은 이 브라우저에만 저장돼요. 최근 사용 목록과는 별개예요.')}</p>
                            {confirm ? (
                                <div className={s.buttons}>
                                    <strong>{t('두 문자의 진도와 복습 기록을 모두 지울까요?')}</strong>
                                    <Button onPress={() => setConfirm(false)}>{t('취소')}</Button>
                                    <Button
                                        onPress={() => {
                                            save();
                                            home();
                                        }}
                                    >
                                        {t('모두 지우기')}
                                    </Button>
                                </div>
                            ) : (
                                <Button onPress={() => setConfirm(true)}>
                                    <Trash2 />
                                    {t('학습 기록 초기화')}
                                </Button>
                            )}
                            <p>
                                <small>
                                    {t('일본어 합성 음성 ·')} <a href="/kana/NOTICE.txt">VOICEVOX Nemo</a>{' '}
                                    {t('여성 1 ·')}{' '}
                                    <a href="https://voicevox.hiroshiba.jp/nemo/term/">{t('음성 이용 약관')}</a>
                                </small>
                            </p>
                        </details>
                    </>
                )}
            </div>
        </ToolLayout>
    );
}
