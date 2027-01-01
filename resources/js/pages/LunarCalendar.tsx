import { useLocale } from '../i18n/useLocale';
import { useState } from 'react';
import ToolPanel, { Choice, Field, Option } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { lunarResult } from '../date-calculator/lunar';
import type { ToolProps } from '../types/tools';

const modes = ['양력 → 음력', '음력 → 양력'];
export default function LunarCalendar({ tool }: ToolProps) {
    const { t } = useLocale();

    const [mode, setMode] = useState(modes[0]);
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="날짜 변환하기"
                calculate={lunarResult}
                onReset={() => setMode(modes[0])}
                guide={[
                    '양력 1900년 1월 1일에서 2050년 12월 31일까지 변환해요.',
                    '음력 생일이나 제사가 윤달이라면 윤달을 선택하세요. 평달과 같은 숫자라도 다른 날짜예요.',
                ]}
            >
                <Choice name="mode" label="변환 방향" options={modes} value={mode} onChange={setMode} />
                <div className={styles.timeFields}>
                    <Field name="year" label="연도" kind="numeric" placeholder="2025" />
                    <Field name="month" label="월" kind="numeric" placeholder="7" />
                    <Field name="day" label="일" kind="numeric" placeholder="25" />
                </div>
                {mode === modes[1] && <Option name="leap">{t('윤달')}</Option>}
            </ToolPanel>
        </ToolLayout>
    );
}
