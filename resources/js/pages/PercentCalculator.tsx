import { useState } from 'react';
import ToolPanel, { Choice, Field } from '../components/ToolPanel';
import ToolLayout from '../layouts/ToolLayout';
import { percent, percentModes, percentLabels } from '../tools/calculators';
import type { ToolProps } from '../types/tools';

export default function PercentCalculator({ tool }: ToolProps) {
    const [mode, setMode] = useState(percentModes[0]);
    const [first, second] = percentLabels[percentModes.indexOf(mode)];
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="퍼센트 계산하기"
                calculate={percent}
                onReset={() => setMode(percentModes[0])}
                guide={[
                    '200의 15%는 30이에요. 반대로 30이 전체의 15%라면 전체는 200이에요.',
                    '증감률은 현재 값과 이전 값의 차이를 이전 값의 절댓값으로 나눈 뒤 100을 곱해요. 80에서 100으로 바뀌면 25% 증가예요.',
                ]}
            >
                <Choice name="mode" label="계산 방법" options={percentModes} value={mode} onChange={setMode} />
                <Field name="a" label={first} />
                <Field name="b" label={second} />
            </ToolPanel>
        </ToolLayout>
    );
}
