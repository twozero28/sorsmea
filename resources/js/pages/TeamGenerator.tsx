import { useLocale } from '../i18n/useLocale';
import { Users } from 'lucide-react';
import ToolPanel, { Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { teams } from '../tools/draw';
import type { ToolProps } from '../types/tools';

export default function TeamGenerator({ tool }: ToolProps) {
    const { t } = useLocale();

    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="팀 나누기"
                calculate={teams}
                icon={Users}
                heading="팀 편성 결과"
                guide={[
                    '이름을 쉼표나 줄바꿈으로 구분해 주세요. 동명이인은 각각 한 명으로 세니 별명을 붙이면 구별하기 쉬워요.',
                    '이름을 무작위로 섞고 한 명씩 차례로 배정해요. 7명을 3팀으로 나누면 3명, 2명, 2명이 돼요.',
                ]}
            >
                <Field name="names" label="참가자 이름" kind="textarea" placeholder={t('민지, 수현, 지우, 준호')} />
                <Field name="count" label="팀 수" kind="numeric" initial="2" />
            </ToolPanel>
        </ToolLayout>
    );
}
