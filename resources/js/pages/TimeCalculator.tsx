import { useLocale } from '../i18n/useLocale';
import { useState } from 'react';
import ToolLayout from '../layouts/ToolLayout';
import ToolPanel, { Choice, EditButton, Field, Option } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import { workTime } from '../tools/workTime';
import type { ToolProps } from '../types/tools';

const modes = ['출퇴근 시간', '시간 합산'];
export default function TimeCalculator({ tool }: ToolProps) {
    const { t } = useLocale();

    const [mode, setMode] = useState(modes[0]);
    const [counts, setCounts] = useState([1, 1]);
    const current = modes.indexOf(mode);
    const count = counts[current];
    function setCount(next: number) {
        setCounts(counts.with(current, next));
    }
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="시간 계산하기"
                calculate={workTime}
                onReset={() => {
                    setMode(modes[0]);
                    setCounts([1, 1]);
                }}
                guide={[
                    '자정을 넘겼다면 다음 날 퇴근을 선택하세요. 휴게시간은 분 단위로 빼요.',
                    '시간 합산에서 여러 구간을 더할 수 있어요. 합계가 하루를 넘더라도 시간으로 표시해요.',
                ]}
            >
                <Choice label="계산 방법" name="mode" options={modes} value={mode} onChange={setMode} />
                {modes.map((label, index) => (
                    <fieldset
                        className={styles.modeFields}
                        key={label}
                        hidden={index !== current}
                        disabled={index !== current}
                    >
                        {Array.from({ length: counts[index] }, (_, i) => (
                            <fieldset key={i} className={styles.item}>
                                <legend>
                                    {t('구간')} {i + 1}
                                </legend>
                                <input type="hidden" name="period" value={i} />
                                {index === 0 ? (
                                    <>
                                        <div className={styles.group}>
                                            <Field name={'start' + i} kind="time" label="출근" initial="09:00" />
                                            <Field name={'end' + i} kind="time" label="퇴근" initial="18:00" />
                                        </div>
                                        <Option name={'next' + i}>{t('다음 날 퇴근')}</Option>
                                        <Field name={'break' + i} label="휴게시간(분)" kind="numeric" initial="0" />
                                    </>
                                ) : (
                                    <div className={styles.group}>
                                        <Field name={'hours' + i} label="시간" kind="numeric" initial="0" />
                                        <Field name={'minutes' + i} label="분" kind="numeric" initial="0" />
                                    </div>
                                )}
                            </fieldset>
                        ))}
                    </fieldset>
                ))}
                <div className={styles.controls}>
                    <EditButton onPress={() => setCount(count + 1)}>{t('구간 추가')}</EditButton>
                    <EditButton isDisabled={count === 1} onPress={() => setCount(count - 1)}>
                        {t('마지막 구간 삭제')}
                    </EditButton>
                </div>
            </ToolPanel>
        </ToolLayout>
    );
}
