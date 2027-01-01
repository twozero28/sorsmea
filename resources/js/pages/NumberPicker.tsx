import { useLocale } from '../i18n/useLocale';
import { Hash } from 'lucide-react';
import ToolPanel, { Field, Option } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { pickNumbers } from '../tools/draw';
import type { ToolProps } from '../types/tools';

export default function NumberPicker({ tool }: ToolProps) {
    const { t } = useLocale();

    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="숫자 뽑기"
                calculate={pickNumbers}
                icon={Hash}
                heading="추첨 결과"
                guide={[
                    '최솟값과 최댓값을 모두 포함해 정수를 최대 1,000개 뽑아요.',
                    '예를 들어 1부터 45까지 6개를 뽑고 오름차순을 선택하면 작은 수부터 차례로 보여요.',
                ]}
            >
                <div className={styles.group}>
                    <Field name="min" label="최솟값" initial="1" />
                    <Field name="max" label="최댓값" initial="45" />
                </div>
                <Field name="count" label="뽑을 개수" kind="numeric" initial="6" />
                <div className={styles.controls}>
                    <Option name="repeat">{t('중복 허용')}</Option>
                    <Option name="sort">{t('오름차순 정렬')}</Option>
                </div>
            </ToolPanel>
        </ToolLayout>
    );
}
