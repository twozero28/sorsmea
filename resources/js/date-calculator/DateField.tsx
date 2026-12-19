import { type CalendarDate, toCalendarDate, toZoned } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { type ComponentProps, useEffect, useState } from 'react';
import {
    Button,
    Calendar,
    CalendarCell,
    CalendarGrid,
    DateInput,
    DatePicker,
    DateSegment,
    Dialog,
    Group,
    Heading,
    Label,
    Popover,
    Text,
} from 'react-aria-components';
import { timeZone, weekday } from './calculations';
import styles from '../components/ToolPanel.module.css';

interface Props {
    name: 'start' | 'end';
    label: string;
    today: CalendarDate;
    value: CalendarDate | null;
    error?: string;
    onChange: (date: CalendarDate | null) => void;
    onIncomplete: () => void;
}

export default function DateField({ name, label, value, today, onChange, onIncomplete, error }: Props) {
    const [revision, setRevision] = useState(0);

    function selectToday() {
        onChange(today);
        setRevision((previous) => previous + 1);
    }

    return (
        <DatePicker
            value={value}
            placeholderValue={today}
            onChange={(date) => onChange(date && toCalendarDate(date))}
            isInvalid={!!error}
            className={styles.field}
            granularity="day"
        >
            <div className={styles.caption}>
                <Label>{label}</Label>
                <Button
                    slot={null}
                    className={styles.todayButton}
                    aria-label={'오늘 (' + label + ')'}
                    onPress={selectToday}
                >
                    오늘
                </Button>
            </div>
            <Group data-date-input={name} className={styles.picker}>
                <DateInput key={revision} className={styles.parts}>
                    {(part) => <Segment segment={part} onIncomplete={onIncomplete} />}
                </DateInput>
                {value && <span className={styles.weekday}>({weekday(value)[0]})</span>}
                <Button className={styles.open} aria-label="달력 열기">
                    <CalendarDays aria-hidden />
                </Button>
            </Group>
            {error && (
                <Text slot="errorMessage" className={styles.error} role="alert">
                    <TriangleAlert aria-hidden />
                    {error}
                </Text>
            )}
            <Popover className={styles.pop} placement="bottom start" offset={7} containerPadding={2}>
                <Dialog>
                    {/* 달력에 한국 시간대를 전달하고 선택된 값은 날짜로만 계산한다. */}
                    <Calendar value={toZoned(value ?? today, timeZone)}>
                        <div className={styles.month}>
                            <Button slot="previous" aria-label="이전 달">
                                <ChevronLeft aria-hidden />
                            </Button>
                            <Heading />
                            <Button slot="next" aria-label="다음 달">
                                <ChevronRight aria-hidden />
                            </Button>
                        </div>
                        <CalendarGrid>{(date) => <CalendarCell date={date} />}</CalendarGrid>
                    </Calendar>
                </Dialog>
            </Popover>
        </DatePicker>
    );
}

// 연·월·일 중 일부만 지우면 DatePicker가 직전 값을 유지할 수 있다.
function Segment({
    segment,
    onIncomplete,
}: Pick<ComponentProps<typeof DateSegment>, 'segment'> & Pick<Props, 'onIncomplete'>) {
    useEffect(() => {
        if (segment.isPlaceholder) onIncomplete();
    }, [segment.isPlaceholder, onIncomplete]);
    return <DateSegment segment={segment} className={styles.segment} />;
}
