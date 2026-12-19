import { useState } from 'react';
import ToolPanel from '../components/ToolPanel';
import CalendarInput from '../components/CalendarInput';
import ToolLayout from '../layouts/ToolLayout';
import { birthday } from '../date-calculator/birthday';
import { useToday } from '../date-calculator/useToday';
import type { ToolProps } from '../types/tools';

export default function AgeCalculator({ tool, today }: ToolProps & { today: string }) {
    const date = useToday(today);
    const [reference, setReference] = useState<{ value: string; since: string }>();
    const [birth, setBirth] = useState('');
    // 사용자가 기준일을 지정한 뒤에는 자정이 지나도 입력과 계산 결과를 유지한다.
    const day = reference?.since ?? date.toString();
    return (
        <ToolLayout tool={tool}>
            <ToolPanel
                action="나이와 띠 확인하기"
                key={day}
                onReset={() => {
                    setReference(undefined);
                    setBirth('');
                }}
                calculate={birthday}
                guide={[
                    '양력 생년월일을 입력하세요. 만 나이는 생일이 지나면 한 살 늘고, 연 나이는 두 연도의 차이예요.',
                    '띠는 양력 출생연도 기준이라 설날이나 입춘을 기준으로 정한 띠와 다를 수 있어요. 별자리는 양력 월일로 구분해요.',
                ]}
            >
                <CalendarInput name="birth" label="생년월일" value={birth} onChange={setBirth} />
                <CalendarInput
                    name="reference"
                    label="기준일"
                    value={reference?.value ?? day}
                    onChange={(value) => setReference({ value, since: day })}
                />
            </ToolPanel>
        </ToolLayout>
    );
}
