import { useLocale } from '../i18n/useLocale';
import { type CalendarDate, parseDate, toCalendarDate, toZoned } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react';
import { type ComponentProps, useContext, useEffect, useId, useState, useSyncExternalStore } from 'react';
import {
    Button,
    Calendar,
    CalendarCell,
    CalendarGrid,
    DateFieldStateContext,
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
import { useRegion } from '../regions/Region';
import { weekday } from './calculations';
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

const nativeQuery = '(pointer: coarse), (max-width: 800px)';

function subscribe(notify: () => void) {
    const media = window.matchMedia(nativeQuery);
    media.addEventListener('change', notify);
    return () => media.removeEventListener('change', notify);
}

export default function DateField(props: Props) {
    const [partial, setPartial] = useState(false);
    const [focused, setFocused] = useState(false);
    const [editingNative, setEditingNative] = useState(false);
    const native = useSyncExternalStore(
        subscribe,
        () => window.matchMedia(nativeQuery).matches,
        () => true,
    );
    // 미완성 날짜는 각 입력기 내부에만 남으므로 편집을 마친 뒤에만 입력기를 바꾼다.
    if (editingNative || (native && !partial && !focused))
        return <NativeDateField {...props} onEditingChange={setEditingNative} />;
    return <DesktopDateField {...props} onPartialChange={setPartial} onFocusChange={setFocused} />;
}

function NativeDateField({
    name,
    label,
    value,
    today,
    onChange,
    error,
    onEditingChange,
}: Props & { onEditingChange: (editing: boolean) => void }) {
    const { t, lang } = useLocale();

    const id = useId();
    return (
        <div className={styles.field} data-invalid={!!error || undefined}>
            <div className={styles.caption}>
                <label htmlFor={id}>{label}</label>
                <Button
                    className={styles.todayButton}
                    aria-label={t('오늘 (') + label + ')'}
                    onPress={() => {
                        onChange(today);
                        onEditingChange(false);
                    }}
                >
                    {t('오늘')}
                </Button>
            </div>
            <div className={`${styles.picker} ${styles.nativeDate}`} data-date-input={name}>
                <input
                    id={id}
                    type="date"
                    name={name}
                    min="0001-01-01"
                    max="9999-12-31"
                    aria-required="true"
                    aria-invalid={!!error}
                    aria-describedby={error ? id + '-error' : undefined}
                    value={value?.toString() ?? ''}
                    onFocus={() => onEditingChange(true)}
                    onBlur={({ currentTarget }) => onEditingChange(currentTarget.validity.badInput)}
                    onChange={({ currentTarget }) => {
                        const date = currentTarget.value;
                        onChange(date && currentTarget.validity.valid ? parseDate(date) : null);
                    }}
                />
                {value && (
                    <span aria-hidden className={styles.weekday}>
                        ({lang === 'ko' ? weekday(value)[0] : t(weekday(value))})
                    </span>
                )}
                <CalendarDays aria-hidden />
            </div>
            {error && (
                <div id={id + '-error'} className={styles.error} role="alert">
                    <TriangleAlert aria-hidden />
                    {t(error)}
                </div>
            )}
        </div>
    );
}

interface DesktopProps extends Props {
    onPartialChange: (partial: boolean) => void;
    onFocusChange: (focused: boolean) => void;
}

function DesktopDateField({
    name,
    label,
    value,
    today,
    onChange,
    onIncomplete,
    onPartialChange,
    onFocusChange,
    error,
}: DesktopProps) {
    const { t, lang } = useLocale();

    const [revision, setRevision] = useState(0);

    const { timezone: timeZone } = useRegion();
    function selectToday() {
        onChange(today);
        setRevision((previous) => previous + 1);
    }

    return (
        <DatePicker
            value={value}
            placeholderValue={today}
            onChange={(date) => onChange(date && toCalendarDate(date))}
            onFocusChange={onFocusChange}
            isInvalid={!!error}
            className={styles.field}
            granularity="day"
        >
            <div className={styles.caption}>
                <Label>{label}</Label>
                <Button
                    slot={null}
                    className={styles.todayButton}
                    aria-label={t('오늘 (') + label + ')'}
                    onPress={selectToday}
                >
                    {t('오늘')}
                </Button>
            </div>
            <Group data-date-input={name} className={styles.picker}>
                <DateInput key={revision} className={styles.parts}>
                    {(part) =>
                        part.type === 'year' ? (
                            <YearSegment segment={part} onIncomplete={onIncomplete} onPartialChange={onPartialChange} />
                        ) : (
                            <DateSegment segment={part} className={styles.segment} />
                        )
                    }
                </DateInput>
                {value && (
                    <span className={styles.weekday}>({lang === 'ko' ? weekday(value)[0] : t(weekday(value))})</span>
                )}
                <Button className={styles.open} aria-label={t('달력 열기')}>
                    <CalendarDays aria-hidden />
                </Button>
            </Group>
            {error && (
                <Text slot="errorMessage" className={styles.error} role="alert">
                    <TriangleAlert aria-hidden />
                    {t(error)}
                </Text>
            )}
            <Popover className={styles.pop} placement="bottom start" offset={7} containerPadding={2}>
                <Dialog>
                    {/* 달력의 오늘 표시는 선택한 시간대를 따르고 날짜 차이는 시각 없이 계산한다. */}
                    <Calendar value={toZoned(value ?? today, timeZone)}>
                        <div className={styles.month}>
                            <Button slot="previous" aria-label={t('이전 달')}>
                                <ChevronLeft aria-hidden />
                            </Button>
                            <Heading />
                            <Button slot="next" aria-label={t('다음 달')}>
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

// DateInput 안에서 한 번만 연·월·일의 전체 편집 상태를 확인한다.
function YearSegment({
    segment,
    onIncomplete,
    onPartialChange,
}: Pick<ComponentProps<typeof DateSegment>, 'segment'> & Pick<DesktopProps, 'onIncomplete' | 'onPartialChange'>) {
    const fields = useContext(DateFieldStateContext)?.segments.filter((part) => part.isEditable) ?? [];
    const partial = fields.some((part) => part.isPlaceholder) && fields.some((part) => !part.isPlaceholder);
    useEffect(() => {
        if (partial) onIncomplete();
        onPartialChange(partial);
    }, [partial, onIncomplete, onPartialChange]);
    return <DateSegment segment={segment} className={styles.segment} />;
}
