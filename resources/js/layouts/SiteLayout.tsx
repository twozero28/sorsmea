import { useLocale } from '../i18n/useLocale';
import LanguageMenu from '../i18n/LanguageMenu';
import { Link, usePage } from '@inertiajs/react';
import { Minus, Plus, Sun, Moon, Monitor } from 'lucide-react';
import { type MouseEvent, type ReactNode, useEffect, useState } from 'react';
import { Button, I18nProvider } from 'react-aria-components';
import TimerNotice from '../components/TimerNotice';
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
    toolActions?: { back: ReactNode; bookmark: ReactNode };
}

export default function SiteLayout({ children, active, toolActions, centered = false }: Props) {
    const { t, path, lang } = useLocale();

    const timerPage = usePage().component === 'Timer';
    const [level, setLevel] = useState(0);
    const [wide, setWide] = useState(false);
    useEffect(() => {
        const media = matchMedia('(min-width: 1221px)');
        const sync = () => setWide(media.matches);
        sync();
        media.addEventListener('change', sync);
        return () => media.removeEventListener('change', sync);
    }, []);

    const singleRow = wide && level === 0 && lang === 'ko';
    const logo = (
        <Link className={styles.logo} href={path('/')} aria-label={t('Sorsmea 홈')}>
            Sorsmea
        </Link>
    );
    const navigation = (
        <nav key="categories" aria-label={t('도구 분류')} data-tool={!!toolActions || undefined}>
            {toolActions && <div className={styles.shortcut}>{toolActions.back}</div>}
            {(Object.keys(categories) as Category[]).map((key) => (
                <Link
                    className={key === 'home' ? styles.home : undefined}
                    key={key}
                    href={path(directoryUrl(key))}
                    aria-current={key === active ? 'page' : undefined}
                >
                    {t(categories[key])}
                </Link>
            ))}
            {toolActions && <div className={styles.shortcut}>{toolActions.bookmark}</div>}
        </nav>
    );
    return (
        <I18nProvider locale={lang === 'ko' ? 'ko-KR' : lang}>
            <div className={styles.page}>
                <a className={styles.skip} href="#main" onClick={jumpToSection}>
                    {t('본문으로 건너뛰기')}
                </a>
                <header id="page-top" tabIndex={-1} className={styles.header}>
                    {active === 'home' ? <h1 aria-label={t('Sorsmea · 생활 계산기와 일상 도구')}>{logo}</h1> : logo}
                    {singleRow && navigation}
                    <div className={styles.settings}>
                        <Theme />
                        <LanguageMenu />
                        <TextSize level={level} setLevel={setLevel} />
                    </div>
                    {!singleRow && navigation}
                </header>
                {!timerPage && <TimerNotice />}
                <main id="main" tabIndex={-1} className={centered ? styles.content : undefined}>
                    {children}
                </main>
            </div>
        </I18nProvider>
    );
}

function TextSize({ level, setLevel }: { level: number; setLevel: (level: number) => void }) {
    const { t } = useLocale();

    useEffect(() => {
        try {
            const saved = Number(localStorage.getItem(storageKey));
            if (sizes.includes(saved)) setLevel(sizes.indexOf(saved));
        } catch {
            // 저장소를 사용할 수 없으면 기본 크기로 시작한다.
        }
    }, [setLevel]);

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
        <div className={styles.controls} role="group" aria-label={t('글자 크기')}>
            <span>{t('글자 크기')}</span>
            <Button aria-label={t('글자 작게')} aria-disabled={level === 0} onPress={() => change(-1)}>
                {t('가')}
                <Minus size={18} aria-hidden />
            </Button>
            <Button aria-label={t('글자 크게')} aria-disabled={level === sizes.length - 1} onPress={() => change(1)}>
                {t('가')}
                <Plus size={18} aria-hidden />
            </Button>
            <output>
                {t('글자 크기')} {sizes[level]}%
            </output>
        </div>
    );
}

function Theme() {
    const { t } = useLocale();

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
                aria-label={t('화면 테마')}
                value={theme}
                onChange={(event) => {
                    writeLocal('sorsmea.theme', event.target.value);
                    window.dispatchEvent(new Event('sorsmea-theme'));
                }}
            >
                <option value="system">{t('기기 테마')}</option>
                <option value="light">{t('밝게')}</option>
                <option value="dark">{t('어둡게')}</option>
            </select>
        </div>
    );
}
