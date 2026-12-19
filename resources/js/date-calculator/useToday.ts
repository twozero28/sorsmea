import { parseDate } from '@internationalized/date';
import { useState, useEffect } from 'react';
import { seoulDate } from './calculations';
export function useToday(today: string) {
    const [date, setDate] = useState(() => parseDate(today));

    useEffect(() => {
        let timer: number;
        function refresh() {
            window.clearTimeout(timer);
            const now = seoulDate(new Date());
            setDate((previous) => (previous.compare(now) === 0 ? previous : now));
            timer = window.setTimeout(refresh, 60_000 - (Date.now() % 60_000));
        }
        refresh();
        window.addEventListener('focus', refresh);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('focus', refresh);
        };
    }, [today]);

    return date;
}
