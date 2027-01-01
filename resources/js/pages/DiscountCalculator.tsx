import { useState } from 'react';
import ToolPanel, { Choice, Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { discount, discountModes } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function DiscountCalculator({ tool }: ToolProps) {
    const [mode, setMode] = useState(discountModes[0]);
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                usesCurrency
                action={mode === discountModes[1] ? '할인율 계산하기' : '할인가 계산하기'}
                calculate={discount}
                onReset={() => setMode(discountModes[0])}
                guide={[
                    '정가와 할인율을 입력하세요. 결제 금액을 알면 할인율 계산을 선택하세요.',
                    '정가가 25,000이면 20% 할인한 금액은 20,000이에요. 여기서 10%를 더 할인하면 18,000이에요.',
                    '할인율은 소수점 둘째 자리까지 입력할 수 있어요. 마지막 결제 금액은 선택한 통화의 최소 단위로 반올림해요.',
                ]}
            >
                <Choice label="계산 방법" name="mode" options={discountModes} value={mode} onChange={setMode} />
                <Field name="price" label="정가(원)" kind="numeric" placeholder="25,000" />
                {mode === discountModes[1] ? (
                    <Field key="sale" name="sale" label="결제 금액(원)" kind="numeric" placeholder="20,000" />
                ) : (
                    <Field key="rate" name="rate" label="할인율(%)" placeholder="20" />
                )}
                {mode === discountModes[2] && <Field name="extra" label="추가 할인율(%)" placeholder="10" />}
            </ToolPanel>
        </ToolLayout>
    );
}
