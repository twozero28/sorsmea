import { ArrowLeft, Download, Settings, Trash2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button, ToggleButton } from 'react-aria-components';
import ToolLayout from '../layouts/ToolLayout';
import type { ToolProps } from '../types/tools';
import { readLocal, writeLocal, withLocalLock } from '../tools/local';
import { items, type Lesson, type Script } from '../kana/catalog';
import {
    fresh,
    startLesson,
    startQuiz,
    switchToReading,
    updateProgress,
    restore,
    type Direction,
    type Session,
} from '../kana/practice';
import { useDownload, useVoice } from '../kana/audio';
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
    const [progress, setProgress] = useState(fresh);
    const [temporary, setTemporary] = useState(false);
    const [browse, setBrowse] = useState<BrowserView>();
    const [session, setSession] = useState<Session>();
    const [deck, setDeck] = useState<string[]>();
    const [silent, setSilent] = useState(false);
    const [confirm, setConfirm] = useState(false);
    const panel = useRef<HTMLDivElement>(null);
    const download = useDownload();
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
    function focus() {
        voice.stop();
        setConfirm(false);
        requestAnimationFrame(() => {
            panel.current?.focus({ preventScroll: true });
            panel.current?.scrollIntoView({ block: 'start' });
        });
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
    function practice(keys: string[], mode: Direction, pool?: string[]) {
        setSession(startQuiz(keys, mode, silent, pool));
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
    const ready = download.count === download.total;
    return (
        <ToolLayout tool={tool}>
            <div className={s.panel} ref={panel} tabIndex={-1}>
                {(browse || session || deck) && (
                    <Button className={s.back} onPress={back}>
                        <ArrowLeft />
                        {deck ? '깜빡이 닫기' : session && browse ? '선택으로 돌아가기' : '학습 홈'}
                    </Button>
                )}
                {temporary && <p role="status">이 기기에 저장할 수 없어 지금 화면에서만 기록이 유지돼요.</p>}
                {voice.failed && <p role="status">소리를 재생할 수 없어요. 연결을 확인하거나 문자로 연습하세요.</p>}
                {browse && (
                    <div hidden={!!session || !!deck}>
                        <Directory key={browse.initial.join()} {...actions} {...browse} {...sound} />
                    </div>
                )}
                {deck ? (
                    <Flash keys={deck} {...sound} exit={back} />
                ) : session ? (
                    session.index === session.steps.length ? (
                        <Result {...actions} review={review} session={session} exit={home} />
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
                                소리 없이 연습
                            </ToggleButton>
                            <span>한글은 발음에 가까운 힌트예요.</span>
                        </div>
                        <details className={s.settings}>
                            <summary>
                                <Settings size={20} /> 발음 저장과 학습 기록
                            </summary>
                            <p>
                                {download.updating
                                    ? '인터넷에 연결되면 저장한 발음을 새 음성으로 업데이트해요. 약 1.3 MB예요.'
                                    : '인터넷 없이 발음을 들으려면 음성을 따로 받아 주세요. 약 1.3 MB예요.'}
                            </p>
                            <div className={s.buttons}>
                                {!ready && (
                                    <Button isDisabled={download.busy} onPress={() => void download.sync('download')}>
                                        <Download />
                                        {download.busy
                                            ? '저장 중'
                                            : download.count
                                              ? '이어서 받기'
                                              : '오프라인 발음 받기'}
                                    </Button>
                                )}
                                {(download.count > 0 || download.updating) && (
                                    <Button isDisabled={download.busy} onPress={() => void download.sync('remove')}>
                                        저장한 발음 삭제
                                    </Button>
                                )}
                                <span role="status">
                                    {download.error ||
                                        (ready
                                            ? '발음 저장 완료'
                                            : download.count + ' / ' + download.total + '개 저장')}
                                </span>
                            </div>
                            <p>학습 기록은 이 브라우저에만 저장돼요. 최근 사용 목록과는 별개예요.</p>
                            {confirm ? (
                                <div className={s.buttons}>
                                    <strong>두 문자의 진도와 복습 기록을 모두 지울까요?</strong>
                                    <Button onPress={() => setConfirm(false)}>취소</Button>
                                    <Button
                                        onPress={() => {
                                            save();
                                            home();
                                        }}
                                    >
                                        모두 지우기
                                    </Button>
                                </div>
                            ) : (
                                <Button onPress={() => setConfirm(true)}>
                                    <Trash2 />
                                    학습 기록 초기화
                                </Button>
                            )}
                            <p>
                                <small>
                                    일본어 합성 음성 · <a href="/kana/NOTICE.txt">VOICEVOX Nemo</a> 여성 1 ·{' '}
                                    <a href="https://voicevox.hiroshiba.jp/nemo/term/">음성 이용 약관</a>
                                </small>
                            </p>
                        </details>
                    </>
                )}
            </div>
        </ToolLayout>
    );
}
