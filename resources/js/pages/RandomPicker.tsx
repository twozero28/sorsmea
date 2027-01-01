import { useLocale } from '../i18n/useLocale';
import { Dices } from 'lucide-react';
import ToolPanel, { Field, Option } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { pickNames } from '../tools/draw';
import type { ToolProps } from '../types/tools';

export default function RandomPicker({ tool }: ToolProps) {
    const { t } = useLocale();

    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="랜덤 뽑기"
                calculate={pickNames}
                icon={Dices}
                heading="추첨 결과"
                guide={[
                    '후보를 쉼표나 줄바꿈으로 구분해 주세요. 같은 이름은 하나의 후보로 봐요.',
                    '김밥, 국수, 만두 중에서 두 가지를 뽑아 보세요. 중복을 허용하면 같은 메뉴가 두 번 나올 수도 있어요.',
                ]}
            >
                <Field name="names" label="후보 목록" kind="textarea" placeholder={t('김밥, 국수, 만두')} />
                <Field name="count" label="뽑을 개수" kind="numeric" initial="1" />
                <Option name="repeat">{t('중복 허용')}</Option>
            </ToolPanel>
        </ToolLayout>
    );
}
