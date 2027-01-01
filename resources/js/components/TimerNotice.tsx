import { useLocale } from '../i18n/useLocale';
import { Link } from '@inertiajs/react';
import { clock } from '../tools/clock';
import { timeLeft, useTimers } from '../tools/timers';
import styles from '../layouts/SiteLayout.module.css';

export default function TimerNotice() {
    const { t, path } = useLocale();

    const { timers, now } = useTimers();
    const finished = timers.filter((item) => timeLeft(item, now) === 0);
    const next = timers
        .filter((item) => item.deadline !== null && item.deadline > now)
        .sort((a, b) => timeLeft(a, now) - timeLeft(b, now))[0];
    if (!timers.length) return null;
    return (
        <div className={styles.notice}>
            <Link href={path('/tools/timer')}>
                {t('타이머')} {timers.length}
                {t('개')} {next && ' · ' + next.title + ' ' + clock(timeLeft(next, now))}
            </Link>
            <span role="status">
                {finished.length > 0 && ' ' + t('· 완료') + ' ' + finished.map((item) => item.title).join(', ')}
            </span>
        </div>
    );
}
