import { useLocale } from '../i18n/useLocale';
import { useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import ToolPanel, { Choice, EditButton, Field } from '../components/ToolPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';
import { convert, units } from '../tools/conversion';
import type { ToolProps } from '../types/tools';

export default function UnitConverter({ tool }: ToolProps) {
    const { t } = useLocale();

    const [category, setCategory] = useState('길이');
    const options = Object.keys(units[category]);
    const [from, setFrom] = useState(options[0]);
    const [to, setTo] = useState(options[1]);
    function changeCategory(key: string) {
        const [source, target] = Object.keys(units[key]);
        setCategory(key);
        setFrom(source);
        setTo(target);
    }
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="단위 변환하기"
                icon={ArrowRightLeft}
                calculate={convert}
                heading="변환 결과"
                onReset={() => changeCategory('길이')}
                guide={[
                    '종류와 단위를 고르고 숫자를 입력하세요. 1m는 100cm, 섭씨 0도는 화씨 32도예요.',
                    '넓이는 1평을 400/121㎡로 계산해요. 데이터 용량은 1kB가 1,000바이트, 1KiB가 1,024바이트예요.',
                ]}
            >
                <Choice
                    name="category"
                    label="종류"
                    options={Object.keys(units)}
                    value={category}
                    onChange={changeCategory}
                />
                <Field name="value" label={t('변환할 값 (') + t(from) + ')'} />
                <div className={styles.group}>
                    <Choice name="from" label="현재 단위" options={options} value={from} onChange={setFrom} />
                    <Choice name="to" label="바꿀 단위" options={options} value={to} onChange={setTo} />
                </div>
                <div className={styles.controls}>
                    <EditButton
                        onPress={() => {
                            setFrom(to);
                            setTo(from);
                        }}
                    >
                        <ArrowRightLeft aria-hidden />
                        {t('단위 맞바꾸기')}
                    </EditButton>
                </div>
            </ToolPanel>
        </ToolLayout>
    );
}
