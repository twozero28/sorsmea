import { useLocale } from '../i18n/useLocale';
import { useMemo, useState } from 'react';
import { Button } from 'react-aria-components';
import { RotateCcw } from 'lucide-react';
import { Field, Guide, Option } from '../components/ToolPanel';
import ResultPanel from '../components/ResultPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { characters } from '../tools/characters';
import type { ToolProps } from '../types/tools';

export default function CharacterCounter({ tool }: ToolProps) {
    const { t } = useLocale();

    const [value, setValue] = useState('');
    const [target, setTarget] = useState('');
    const [exclude, setExclude] = useState(false);
    const valid = /^[1-9]\d{0,8}$/.test(target);
    const goal = Number(target);
    const stats = useMemo(() => characters(value), [value]);
    const { boundary, count, reading } = stats.progress(goal, exclude);
    const result = {
        label: stats.label,
        value: stats.value,
        rows: [...stats.rows],
        note: t('목표·읽기 시간은 공백') + ' ' + t(exclude ? '제외' : '포함') + ' ' + t('· 분당 500자 기준'),
    };
    result.rows.push(['예상 읽기 시간', Math.floor(reading / 60) + '분 ' + (reading % 60) + '초']);
    if (valid)
        result.rows.push([
            t('목표') + ' ' + t(target + '자'),
            Math.abs(count - goal) + '자 ' + (count > goal ? '초과' : '남음'),
        ]);
    return (
        <ToolLayout tool={tool}>
            <div className={styles.calculator}>
                <div className={styles.split}>
                    <div className={styles.stack}>
                        <Field
                            name="content"
                            label="글 입력"
                            kind="textarea"
                            placeholder={t('여기에 글을 쓰거나 붙여 넣으세요.')}
                            value={value}
                            onChange={setValue}
                        />
                        <Field
                            name="target"
                            label="목표 글자 수(선택)"
                            kind="numeric"
                            value={target}
                            onChange={setTarget}
                        />
                        {target && !valid && <p role="alert">{t('목표는 1~999,999,999 사이의 정수로 입력하세요.')}</p>}
                        <Option name="exclude" selected={exclude} onChange={setExclude}>
                            {t('목표와 읽기 시간에서 공백 제외')}
                        </Option>
                        {valid && count > goal && (
                            <div className={styles.preview} aria-label={t('초과 부분')}>
                                {value.slice(0, boundary)}
                                <mark>{value.slice(boundary)}</mark>
                            </div>
                        )}
                        <div className={styles.actions}>
                            <Button
                                className={styles.reset}
                                onPress={() => {
                                    setValue('');
                                    setTarget('');
                                    setExclude(false);
                                }}
                            >
                                <RotateCcw aria-hidden />
                                {t('모두 지우기')}
                            </Button>
                        </div>
                    </div>
                    <ResultPanel result={result} heading="글자 수" />
                </div>
                <Guide
                    lines={[
                        '읽기 시간은 분당 500자로 추정해요. ‘안녕 세상’은 공백 포함 5자, 공백 제외 4자예요.',
                        '붙어 있는 이모지 한 묶음은 한 글자예요. 공백에는 줄바꿈과 탭도 포함해요. 단어는 공백으로 구분하고 글의 크기는 UTF-8로 계산해요.',
                    ]}
                />
            </div>
        </ToolLayout>
    );
}
