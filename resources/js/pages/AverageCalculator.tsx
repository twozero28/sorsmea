import { useLocale } from '../i18n/useLocale';
import ToolPanel, { Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { average } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function AverageCalculator({ tool }: ToolProps) {
    const { t, lang } = useLocale();

    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="평균 계산하기"
                calculate={average}
                guide={[
                    '숫자 사이에 공백이나 쉼표, 줄바꿈을 넣으세요. 천 단위 쉼표는 빼 주세요.',
                    '70, 80, 90의 평균은 80이에요. 중앙값은 크기순으로 놓았을 때 가운데 값이고, 짝수 개면 가운데 두 값의 평균이에요.',
                ]}
            >
                <Field
                    name="numbers"
                    label="숫자 목록"
                    kind="textarea"
                    placeholder={lang === 'es' ? '70 80 90' : '70, 80, 90'}
                />
                <p>{t('쉼표, 공백 또는 줄바꿈으로 구분해 주세요.')}</p>
            </ToolPanel>
        </ToolLayout>
    );
}
