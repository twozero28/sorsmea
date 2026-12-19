import ToolPanel, { Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import type { ToolProps } from '../types/tools';
import { koreanAmount } from '../tools/amount';

export default function KoreanAmount({ tool }: ToolProps) {
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="한글로 바꾸기"
                calculate={koreanAmount}
                guide={[
                    '0원부터 9,999조 9,999억 9,999만 9,999원까지 정수로 입력하세요.',
                    '천 단위 쉼표를 넣어도 돼요. 123,456원은 십이만 삼천사백오십육원이에요.',
                ]}
            >
                <Field name="amount" label="금액(원)" kind="numeric" placeholder="123,456" />
            </ToolPanel>
        </ToolLayout>
    );
}
