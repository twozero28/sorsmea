import { Pause, Play, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button, Form } from 'react-aria-components';
import { ErrorContext, Field, Guide, Option, showResult } from '../components/ToolPanel';
import ResultPanel from '../components/ResultPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { clock, duration, remaining } from '../tools/clock';
import { InputError } from '../tools/input';
import type { ToolProps } from '../types/tools';

const fields = ['hours', 'minutes', 'seconds'];
const labels = ['시간', '분', '초'];

function preview(inputs: string[]) {
    try {
        return duration(inputs);
    } catch {
        return 0;
    }
}

function ring(audio: AudioContext) {
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    tone.connect(gain).connect(audio.destination);
    const start = audio.currentTime;
    tone.frequency.value = 880;
    gain.gain.setValueAtTime(0, start);
    for (const delay of [0, 0.45, 0.9]) {
        gain.gain.linearRampToValueAtTime(0.16, start + delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + delay + 0.4);
    }
    tone.start(start);
    tone.stop(start + 1.4);
}

export default function Timer({ tool }: ToolProps) {
    const [inputs, setInputs] = useState(['0', '5', '0']);
    const [deadline, setDeadline] = useState<number | null>(null);
    const [left, setLeft] = useState<number | null>(null);
    const [error, setError] = useState<InputError | null>(null);
    const [sound, setSound] = useState(false);
    const [silent, setSilent] = useState(false);
    const panel = useRef<HTMLElement>(null);
    const audio = useRef<AudioContext | null>(null);
    const running = deadline !== null;
    const paused = !running && !!left;
    const status = running ? '작동 중' : paused ? '일시정지' : left === 0 ? '시간이 다 됐어요!' : '시작 대기';

    useEffect(
        () => () => {
            void audio.current?.close();
        },
        [],
    );
    useEffect(() => {
        if (deadline === null) return;
        const end = deadline;
        function tick() {
            const ms = remaining(end, Date.now());
            setLeft(ms);
            if (!ms) {
                window.clearInterval(timer);
                document.removeEventListener('visibilitychange', tick);
                setDeadline(null);
                if (sound && audio.current?.state === 'running') ring(audio.current);
            }
        }
        const timer = window.setInterval(tick, 100);
        document.addEventListener('visibilitychange', tick);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', tick);
        };
    }, [deadline, sound]);

    function reset() {
        setDeadline(null);
        setLeft(null);
        setError(null);
    }

    function edit(values: string[]) {
        reset();
        setInputs(values);
    }

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (deadline !== null) {
            setLeft(remaining(deadline, Date.now()));
            setDeadline(null);
            return;
        }
        try {
            const ms = left || duration(inputs);
            setLeft(ms);
            setDeadline(Date.now() + ms);
            requestAnimationFrame(() => showResult(panel.current));
            if (sound) {
                try {
                    audio.current ??= new AudioContext();
                    void audio.current.resume().catch(() => setSilent(true));
                } catch {
                    setSilent(true);
                }
            }
        } catch (reason) {
            if (!(reason instanceof InputError)) throw reason;
            setError(reason);
            const input = event.currentTarget.elements.namedItem(reason.field);
            if (input instanceof HTMLElement) input.focus();
        }
    }

    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <Form method="dialog" onSubmit={submit} validationBehavior="aria" autoComplete="off">
                        <div className={styles.controls}>
                            {[1, 3, 5, 10, 25].map((n) => (
                                <Button key={n} isDisabled={running} onPress={() => edit(['0', String(n), '0'])}>
                                    {n}분
                                </Button>
                            ))}
                        </div>
                        <div className={styles.timeFields}>
                            <ErrorContext.Provider value={error}>
                                {fields.map((name, i) => (
                                    <Field
                                        key={name}
                                        name={name}
                                        kind="numeric"
                                        label={labels[i]}
                                        disabled={running}
                                        value={inputs[i]}
                                        onChange={(v) => edit(inputs.with(i, v))}
                                    />
                                ))}
                            </ErrorContext.Provider>
                        </div>
                        <Option name="sound" selected={sound} onChange={setSound} disabled={running}>
                            소리로도 알리기
                        </Option>
                        {silent && <p role="alert">소리를 재생할 수 없어 화면으로만 알려 드려요.</p>}
                        <div className={styles.actions}>
                            <Button type="submit" className={styles.go}>
                                {running ? <Pause aria-hidden /> : <Play aria-hidden />}
                                {running ? '일시정지' : paused ? '이어서 시작' : '시작'}
                            </Button>
                            <Button className={styles.reset} onPress={reset}>
                                <RotateCcw aria-hidden />
                                초기화
                            </Button>
                        </div>
                    </Form>
                    <div>
                        <ResultPanel
                            ref={panel}
                            heading="남은 시간"
                            live={false}
                            result={{ value: clock(left ?? preview(inputs)), label: status, rows: [] }}
                        />
                        <span className={styles.sr} role="status">
                            {status}
                        </span>
                    </div>
                </div>
                <Guide
                    lines={[
                        '3분을 누른 뒤 시작하면 3분 후 화면에 알려 드려요. 초기화하면 진행을 취소하고 설정한 시간을 다시 쓸 수 있어요.',
                        '이 화면을 열어 두세요. 다른 탭이나 절전 상태에서는 알림이 늦을 수 있어요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
