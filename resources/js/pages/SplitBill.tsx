import { useLocale } from '../i18n/useLocale';
import { useState } from 'react';
import ToolPanel, { Choice, EditButton, Field, Option } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { splitBill } from '../tools/calculators';
import { settle } from '../tools/settlement';
import type { ToolProps } from '../types/tools';

const modes = ['간편 계산', '차수별 통합 정산'];
export default function SplitBill({ tool }: ToolProps) {
    const { t } = useLocale();

    const [mode, setMode] = useState(modes[0]);
    const [names, setNames] = useState(['', '', '']);
    const [payers, setPayers] = useState([0, 0]);
    const lastIsPayer = payers.includes(names.length - 1);
    const simple = mode === modes[0];
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                usesCurrency
                action={simple ? '나눌 금액 계산하기' : '송금액 계산하기'}
                calculate={simple ? splitBill : settle}
                onReset={() => {
                    setMode(modes[0]);
                    setNames(['', '', '']);
                    setPayers([0, 0]);
                }}
                guide={[
                    '각 차수에서 남은 금액은 참석자 순서대로 해당 통화의 최소 단위씩 더해요. 예를 들어 원화로 10,000원을 3명이 나누면 3,334원, 3,333원, 3,333원이에요.',
                    '통합 정산에서는 차수마다 실제로 결제한 사람과 비용을 나눌 사람을 선택하세요. 미리 결제한 금액을 빼고 송금할 금액을 알려 드려요.',
                ]}
            >
                <Choice name="mode" label="계산 방법" options={modes} value={mode} onChange={setMode} />
                <fieldset className={styles.modeFields} disabled={!simple} hidden={!simple}>
                    <Field name="total" label="총금액(원)" kind="numeric" placeholder="10,000" />
                    <Field name="people" label="인원(명)" kind="numeric" placeholder="3" />
                </fieldset>
                <fieldset className={styles.modeFields} disabled={simple} hidden={simple}>
                    <div className={styles.group}>
                        {names.map((name, i) => (
                            <div key={i}>
                                <input type="hidden" name="member" value={i} />
                                <Field
                                    name={'member' + i}
                                    label={'참석자 ' + (i + 1)}
                                    kind="text"
                                    value={name}
                                    onChange={(value) => setNames(names.with(i, value))}
                                />
                            </div>
                        ))}
                    </div>
                    <div className={styles.controls}>
                        <EditButton onPress={() => setNames([...names, ''])}>{t('참석자 추가')}</EditButton>
                        <EditButton
                            isDisabled={names.length <= 2 || lastIsPayer}
                            onPress={() => setNames(names.slice(0, -1))}
                        >
                            {t('마지막 참석자 삭제')}
                        </EditButton>
                    </div>
                    {lastIsPayer && (
                        <p className={styles.hint}>
                            {t('마지막 참석자를 삭제하려면 먼저 해당 차수의 결제자를 변경하세요.')}
                        </p>
                    )}
                    {payers.map((payer, r) => (
                        <fieldset key={r} className={styles.item}>
                            <legend>{t(r + 1 + '차')}</legend>
                            <input type="hidden" name="round" value={r} />
                            <div className={styles.group}>
                                <Field name={'amount' + r} label="금액(원)" kind="numeric" />
                                <label className={styles.field}>
                                    <span className={styles.caption}>{t('결제자')}</span>
                                    <select
                                        name={'payer' + r}
                                        value={payer}
                                        onChange={(e) => setPayers(payers.with(r, Number(e.target.value)))}
                                    >
                                        {names.map((name, i) => (
                                            <option key={i} value={i}>
                                                {i + 1}. {name.trim() || t('참석자')}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                            </div>
                            <p className={styles.hint}>{t('이 차수에 참석한 사람')}</p>
                            <div className={styles.controls}>
                                {names.map((name, i) => (
                                    <Option key={i} name={'present' + r + '-' + i} initial>
                                        {i + 1}. {name.trim() || t('참석자')}
                                    </Option>
                                ))}
                            </div>
                        </fieldset>
                    ))}
                    <div className={styles.controls}>
                        <EditButton isDisabled={payers.length >= 100} onPress={() => setPayers([...payers, 0])}>
                            {t('차수 추가')}
                        </EditButton>
                        <EditButton isDisabled={payers.length === 1} onPress={() => setPayers(payers.slice(0, -1))}>
                            {t('마지막 차수 삭제')}
                        </EditButton>
                    </div>
                </fieldset>
            </ToolPanel>
        </ToolLayout>
    );
}
