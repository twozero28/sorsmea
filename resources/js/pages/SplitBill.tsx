import ToolPanel, { Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { splitBill } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function SplitBill({ tool }: ToolProps) {
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="나눌 금액 계산하기"
                calculate={splitBill}
                guide={[
                    '총금액을 인원수로 나누고 남은 금액은 1원씩 나눠서 더해요.',
                    '10,000원을 3명이 나누면 한 명은 3,334원, 두 명은 각각 3,333원을 내요.',
                ]}
            >
                <Field name="total" label="총금액(원)" kind="numeric" placeholder="10,000" />
                <Field name="people" label="인원(명)" kind="numeric" placeholder="3" />
            </ToolPanel>
        </ToolLayout>
    );
}
