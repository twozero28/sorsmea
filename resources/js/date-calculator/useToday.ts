import { parseDate } from '@internationalized/date';
import { useState, useEffect } from 'react';
import { useRegion } from '../regions/Region';
import { fromDate, toCalendarDate } from '@internationalized/date';
export function useToday(today: string) {
    const { timezone } = useRegion();
    const [date, setDate] = useState(() => parseDate(today));

    useEffect(() => {
        let timer: number;
        function refresh() {
            window.clearTimeout(timer);
            const now = toCalendarDate(fromDate(new Date(), timezone));
            setDate((previous) => (previous.compare(now) === 0 ? previous : now));
            timer = window.setTimeout(refresh, 60_000 - (Date.now() % 60_000));
        }
        refresh();
        window.addEventListener('focus', refresh);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('focus', refresh);
        };
    }, [today, timezone]);

    return date;
}
