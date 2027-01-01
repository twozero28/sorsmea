import { useLocale } from '../i18n/useLocale';
import { ArrowRightLeft, CakeSlice, CalendarRange, Flag, Heart, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { useToday } from '../date-calculator/useToday';
import { useRegion } from '../regions/Region';
import { coverage } from '../date-calculator/business';
import type { ToolProps } from '../types/tools';
import { formatDate, weekday, type Mode } from '../date-calculator/calculations';
import CalculatorPanel from '../date-calculator/CalculatorPanel';
import styles from '../components/ToolPanel.module.css';
import ToolLayout from '../layouts/ToolLayout';

interface Props extends ToolProps {
    today: string;
}

interface Tool {
    id: Mode;
    title: string;
    shortTitle?: string;
    icon: LucideIcon;
    description: string;
    start: string;
    end: string;
    hint?: string;
    guide: string[];
}

const tools: Tool[] = [
    {
        id: 'interval',
        title: '날짜 차이',
        shortTitle: '기간',
        icon: CalendarRange,
        description: '두 날짜 사이의 기간을 일, 주, 개월로 확인해 보세요.',
        start: '시작일',
        end: '종료일',
        guide: [
            '시작일을 빼고 종료일까지 셉니다. 시작일도 포함하면 하루가 늘어납니다.',
            '12월 1일부터 3일까지는 2일, 시작일도 포함하면 3일이에요.',
            '개월 수는 시작일과 같은 날까지 채운 달을 셉니다. 해당 날짜가 없는 달은 말일을 기준으로 하고, 남은 날은 따로 표시합니다.',
        ],
    },
    {
        id: 'business',
        title: '영업일',
        icon: CalendarRange,
        description: '선택한 지역의 공휴일과 주말 근무일을 반영해요.',
        start: '시작일',
        end: '종료일',
        guide: [
            '종료일까지 세며 주말과 겹치는 공휴일은 한 번만 뺍니다. 공휴일 자료가 없는 기간이 섞이면 전체 기간의 월~금 일수만 표시해요.',
        ],
    },
    {
        id: 'offset',
        title: '더하기·빼기',
        shortTitle: '전·후',
        icon: ArrowRightLeft,
        description: '기준일에서 며칠 전이나 후의 날짜를 찾아보세요.',
        start: '기준일',
        end: '일수',
        guide: ['기준일을 0일로 두고 입력한 일수를 더하거나 뺍니다.', '1월 1일에서 10일 후는 1월 11일이에요.'],
    },
    {
        id: 'countdown',
        title: '디데이',
        icon: Flag,
        description: '중요한 날까지 남은 일수를 확인해 보세요.',
        start: '기준일',
        end: '목표일',
        hint: '목표일 당일을 D-Day로 표시해요.',
        guide: [
            '목표일 당일은 D-Day, 남은 날은 D−, 지난 날은 D+로 표시합니다.',
            '시험이 내일이라면 D−1, 어제였다면 D+1이에요.',
        ],
    },
    {
        id: 'anniversary',
        title: '기념일',
        icon: Heart,
        description: '첫날부터 100일, 200일처럼 특별한 날을 찾아보세요.',
        start: '첫날',
        end: '기념일',
        hint: '첫날을 1일째로 계산해요.',
        guide: ['기념일은 처음 만난 날을 1일째로 셉니다.', '100일째는 첫날에서 99일이 지난 날이에요.'],
    },
    {
        id: 'age',
        title: '나이',
        icon: CakeSlice,
        description: '생년월일을 입력해 기준일의 나이를 확인해 보세요.',
        start: '생년월일',
        end: '기준일',
        hint: '기준일에 생일이 지났는지 반영해요.',
        guide: [
            '생일 당일부터 만 나이가 한 살 늘어요. 2월 29일생은 평년에는 3월 1일에 한 살 늘어요.',
            '연 나이는 연도 차이, 세는나이는 연 나이에 한 살을 더한 값이에요.',
        ],
    },
];

export default function DateCalculator({ today, tool: page }: Props) {
    const { t } = useLocale();

    const [tool, select] = useState(tools[0]);
    const [opened, setOpened] = useState<Mode[]>([tools[0].id]);
    const date = useToday(today);
    const { id: region } = useRegion();

    return (
        <ToolLayout tool={page} description={tool.description} dateLabel={formatDate(date) + ' ' + weekday(date)}>
            <Tabs
                className={styles.calculator}
                selectedKey={tool.id}
                onSelectionChange={(key) => {
                    const next = tools.find((item) => item.id === key);
                    if (!next) return;
                    select(next);
                    if (!opened.includes(next.id)) setOpened([...opened, next.id]);
                }}
            >
                <TabList aria-label={t('계산할 항목')} className={styles.tabs}>
                    {tools.map(({ id, title, shortTitle, icon: Icon }) => (
                        <Tab key={id} id={id}>
                            <Icon aria-hidden />
                            <span className={styles.normalLabel}>{t(title)}</span>
                            <span className={styles.shortLabel}>{t(shortTitle ?? title)}</span>
                        </Tab>
                    ))}
                </TabList>
                {tools.map(({ id, start, end, hint, guide }) => (
                    <TabPanel key={id} id={id} shouldForceMount={opened.includes(id)}>
                        <CalculatorPanel
                            mode={id}
                            today={date}
                            startLabel={t(start)}
                            endLabel={t(end)}
                            hint={hint && t(hint)}
                            guide={id === 'business' ? businessGuide(region, guide) : guide}
                        />
                    </TabPanel>
                ))}
            </Tabs>
        </ToolLayout>
    );
}

function businessGuide(region: string, guide: string[]) {
    const lines = [region === 'KR' ? coverage : region + ' · 2018–2027', ...guide];
    if (region === 'CA') {
        lines.push(
            '캐나다 연방 공휴일이 주말이면 다음 빈 평일을 쉬는 날로 계산해요. 실제 대체일은 직장에 따라 달라요.',
        );
    } else if (region === 'US-CA') {
        lines.push('캘리포니아 주 공무원 휴일을 적용해요.');
    } else if (['KR', 'JP', 'CN', 'MX'].includes(region)) {
        lines.push('전국 달력을 적용해요. 지역이나 직장별 휴무일은 따로 반영하지 않아요.');
    } else if (region === 'ES' || region.startsWith('ES-')) {
        lines.push('섬과 시·군의 추가 휴일은 제외해요. 직장에 따라 실제 휴무일이 다를 수 있어요.');
    } else {
        lines.push('지역별 달력은 사업장이나 시·군의 별도 휴무일과 다를 수 있어요.');
    }
    if (region === 'ES' || region === 'GB') lines.push('전국 선택 시 모든 광역 지역의 공통 휴일만 반영해요.');
    return lines;
}
