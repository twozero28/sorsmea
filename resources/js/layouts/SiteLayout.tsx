import { Link } from '@inertiajs/react';
import { CalendarDays, Minus, Plus } from 'lucide-react';
import { type ReactNode, useEffect, useState } from 'react';
import { Button, I18nProvider } from 'react-aria-components';
import styles from './SiteLayout.module.css';

const sizes = [100, 115, 130];
const storageKey = 'sorsmea.textSize';

interface Props {
    children: ReactNode;
    dateLabel?: string;
    centered?: boolean;
}

export default function SiteLayout({ children, dateLabel, centered = false }: Props) {
    return (
        <I18nProvider locale="ko-KR">
            <div className={styles.page}>
                <a className={styles.skip} href="#main">
                    본문으로 건너뛰기
                </a>
                <header id="page-top" tabIndex={-1} className={styles.header}>
                    <Link className={styles.logo} href="/" aria-label="Sorsmea 홈">
                        Sorsmea
                    </Link>
                    {dateLabel && (
                        <div className={styles.date}>
                            <CalendarDays size={22} aria-hidden />
                            {dateLabel}
                        </div>
                    )}
                    <TextSize />
                </header>
                <main id="main" tabIndex={-1} className={centered ? styles.content : undefined}>
                    {children}
                </main>
            </div>
        </I18nProvider>
    );
}

function TextSize() {
    const [level, setLevel] = useState(0);

    useEffect(() => {
        try {
            const saved = Number(localStorage.getItem(storageKey));
            if (sizes.includes(saved)) setLevel(sizes.indexOf(saved));
        } catch {
            // 저장소를 사용할 수 없으면 기본 크기로 시작한다.
        }
    }, []);

    useEffect(() => {
        document.documentElement.style.fontSize = sizes[level] + '%';
        document.documentElement.dataset.textSize = String(sizes[level]);
    }, [level]);

    function change(delta: number) {
        const next = level + delta;
        if (next < 0 || next >= sizes.length) return;

        setLevel(next);
        try {
            localStorage.setItem(storageKey, String(sizes[next]));
        } catch {
            // 저장이 차단된 환경에서도 현재 화면의 배율은 유지한다.
        }
    }

    return (
        <div className={styles.controls} role="group" aria-label="글자 크기">
            <span>글자 크기</span>
            <Button aria-label="글자 작게" aria-disabled={level === 0} onPress={() => change(-1)}>
                가<Minus size={18} aria-hidden />
            </Button>
            <Button aria-label="글자 크게" aria-disabled={level === sizes.length - 1} onPress={() => change(1)}>
                가<Plus size={18} aria-hidden />
            </Button>
            <output>글자 크기 {sizes[level]}%</output>
        </div>
    );
}
