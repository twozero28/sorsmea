import { Link, usePage } from '@inertiajs/react';
import { Minus, Plus, Sun, Moon, Monitor } from 'lucide-react';
import { type MouseEvent, type ReactNode, useEffect, useState } from 'react';
import { Button, I18nProvider } from 'react-aria-components';
import TimerNotice from '../components/TimerNotice';
import OfflineStatus from '../components/OfflineStatus';
import { readLocal, writeLocal } from '../tools/local';
import { categories, type Category } from '../types/tools';
import { directoryUrl } from '../tools/directory';
import styles from './SiteLayout.module.css';

const sizes = [100, 115, 130];
const storageKey = 'sorsmea.textSize';

// 화면 안에서 초점을 옮길 때 목록과 도구 사이에 방문 기록을 추가하지 않는다.
export function jumpToSection(event: MouseEvent<HTMLAnchorElement>) {
    const target = document.getElementById(event.currentTarget.hash.slice(1));
    if (!target || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView();
}

interface Props {
    children: ReactNode;
    active?: Category;
    centered?: boolean;
}

export default function SiteLayout({ children, active, centered = false }: Props) {
    const timerPage = usePage().component === 'Timer';
    const logo = (
        <Link className={styles.logo} href="/" aria-label="Sorsmea 홈">
            Sorsmea
        </Link>
    );
    return (
        <I18nProvider locale="ko-KR">
            <div className={styles.page}>
                <a className={styles.skip} href="#main" onClick={jumpToSection}>
                    본문으로 건너뛰기
                </a>
                <header id="page-top" tabIndex={-1} className={styles.header}>
                    {active === 'home' ? <h1 aria-label="Sorsmea · 생활 계산기와 일상 도구">{logo}</h1> : logo}
                    <nav aria-label="도구 분류">
                        {(Object.keys(categories) as Category[]).map((key) => (
                            <Link key={key} href={directoryUrl(key)} aria-current={key === active ? 'page' : undefined}>
                                {categories[key]}
                            </Link>
                        ))}
                    </nav>
                    <div className={styles.settings}>
                        <Theme />
                        <TextSize />
                    </div>
                </header>
                {!timerPage && <TimerNotice />}
                <main id="main" tabIndex={-1} className={centered ? styles.content : undefined}>
                    {children}
                </main>
                <OfflineStatus />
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

function Theme() {
    const [theme, setTheme] = useState('system');
    useEffect(() => {
        const media = matchMedia('(prefers-color-scheme: dark)');
        function sync() {
            const saved = readLocal(
                'sorsmea.theme',
                'system',
                (value): value is string => typeof value === 'string' && ['light', 'dark', 'system'].includes(value),
            );
            setTheme(saved);
            document.documentElement.dataset.theme = saved === 'system' ? (media.matches ? 'dark' : 'light') : saved;
        }
        sync();
        media.addEventListener('change', sync);
        window.addEventListener('storage', sync);
        window.addEventListener('sorsmea-theme', sync);
        return () => {
            media.removeEventListener('change', sync);
            window.removeEventListener('storage', sync);
            window.removeEventListener('sorsmea-theme', sync);
        };
    }, []);
    return (
        <div className={styles.appearance}>
            {theme === 'system' ? (
                <Monitor aria-hidden />
            ) : theme === 'dark' ? (
                <Moon aria-hidden />
            ) : (
                <Sun aria-hidden />
            )}
            <select
                className={styles.theme}
                aria-label="화면 테마"
                value={theme}
                onChange={(event) => {
                    writeLocal('sorsmea.theme', event.target.value);
                    window.dispatchEvent(new Event('sorsmea-theme'));
                }}
            >
                <option value="system">기기 테마</option>
                <option value="light">밝게</option>
                <option value="dark">어둡게</option>
            </select>
        </div>
    );
}
