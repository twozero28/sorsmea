import { useLocale } from '../i18n/useLocale';
import { Link, router, usePage, useRemember } from '@inertiajs/react';
import {
    Building2,
    Crown,
    Languages,
    Clock,
    CalendarHeart,
    CakeSlice,
    Moon,
    GitFork,
    QrCode,
    ImageDown,
    Banknote,
    ArrowRight,
    Sunrise,
    Bookmark,
    Search,
    X,
    ChevronRight,
    CalendarDays,
    Percent,
    BadgePercent,
    Scale,
    Calculator,
    Receipt,
    Dices,
    CaseSensitive,
    Ruler,
    Timer,
    TimerReset,
    Users,
    Hash,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Button, Input, SearchField, ToggleButton } from 'react-aria-components';
import train from '../../images/train.webp';
import mobileTrain from '../../images/train-mobile.webp';
import SiteLayout from '../layouts/SiteLayout';
import { matches, useBookmarks, useRecent } from '../tools/directory';
import { categories, type Category, type Tool } from '../types/tools';
import styles from './Welcome.module.css';

const icons: Record<string, LucideIcon> = {
    'dont-write-that-down': Crown,
    'date-calculator': CalendarDays,
    'discount-calculator': BadgePercent,
    'percent-calculator': Percent,
    'unit-price': Scale,
    'split-bill': Receipt,
    'average-calculator': Calculator,
    'random-picker': Dices,
    'character-counter': CaseSensitive,
    'unit-converter': Ruler,
    'time-calculator': Clock,
    'd-day': CalendarHeart,
    'age-calculator': CakeSlice,
    'lunar-calendar': Moon,
    ladder: GitFork,
    'qr-code': QrCode,
    'photo-resizer': ImageDown,
    'korean-amount': Banknote,
    'japanese-kana': Languages,
    'apartment-match': Building2,
    timer: Timer,
    stopwatch: TimerReset,
    'number-picker': Hash,
    'team-generator': Users,
};
const all = { query: '', savedOnly: false };

const subscribe = () => () => {};

export default function Welcome({ tools }: { tools: Tool[] }) {
    const { t, path, lang } = useLocale();

    const key = new URL(usePage().url, 'http://localhost').searchParams.get('category');
    const category = key && Object.hasOwn(categories, key) ? (key as Category) : 'home';
    const [remembered, setFilters] = useRemember(all, 'directory');
    // 새로고침 시 서버와 같은 목록을 먼저 그리고 방문 기록의 필터를 적용한다.
    const hydrated = useSyncExternalStore(
        subscribe,
        () => true,
        () => false,
    );
    const filters = { ...(hydrated ? remembered : all), category };
    const { saved } = useBookmarks();
    const recent = useRecent();
    const search = useRef<HTMLInputElement>(null);
    const filtered = filters.category !== 'home' || filters.savedOnly || !!filters.query.trim();
    const visible = tools.filter((tool) => matches(tool, filters, saved));
    const title = filters.category === 'home' ? '전체 도구' : categories[filters.category];

    useEffect(() => {
        const position = router.restore<{ slug: string; y: number }>('directoryPosition');
        if (!position) return;
        const { slug, y } = position;

        // Inertia가 기본 스크롤을 복원한 다음, 도구를 열던 순간의 위치로 맞춘다.
        let frame = requestAnimationFrame(() => {
            frame = requestAnimationFrame(restorePosition);
        });
        function restorePosition() {
            const link = document.getElementById(slug);
            (link ?? search.current)?.focus({ preventScroll: true });
            window.scrollTo(0, link ? y : 0);
            link?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        }
        return () => cancelAnimationFrame(frame);
    }, []);

    function toolVisit(slug: string) {
        return {
            onBefore: () => router.remember({ slug, y: window.scrollY }, 'directoryPosition'),
            onSuccess: () => router.remember(true, 'fromDirectory'),
        };
    }

    function showAll() {
        if (category !== 'home') {
            router.get(
                path('/'),
                {},
                {
                    onSuccess: () => document.querySelector<HTMLInputElement>('main input[type="search"]')?.focus(),
                },
            );
            return;
        }
        setFilters(all);
        search.current?.focus();
    }

    return (
        <SiteLayout active={filters.category}>
            {!filtered && (
                <div className={styles.feature}>
                    <picture>
                        <source media="(max-width: 600px)" srcSet={mobileTrain} />
                        <img
                            src={train}
                            alt={t('후지산 아래 바닷가를 달리는 주홍빛 열차')}
                            width="1774"
                            height="887"
                            fetchPriority="high"
                        />
                    </picture>
                    <div>
                        <p className={styles.category}>
                            <Sunrise aria-hidden />
                            {t('오늘의 배움')}
                        </p>
                        <h2 className="display-title">{t('일본어로 떠나는 작은 여행')}</h2>
                        <p>
                            {t('히라가나 다섯 글자를 읽고')}
                            <br />
                            {t('소리를 들으며 익혀 보세요.')}
                        </p>
                        <Link href={path('/tools/japanese-kana')} {...toolVisit('featured')} id="featured">
                            {t('히라가나 연습하기')} <ArrowRight aria-hidden />
                        </Link>
                    </div>
                </div>
            )}
            <section className={styles.directory} aria-label={t('도구 목록')}>
                <div className={styles.toolbar}>
                    {filters.category === 'home' ? <h2>{t(title)}</h2> : <h1>{t(title)}</h1>}
                    <ToggleButton
                        className={styles.saved}
                        isSelected={filters.savedOnly}
                        onChange={(savedOnly) => setFilters({ ...remembered, savedOnly })}
                    >
                        <Bookmark aria-hidden fill={filters.savedOnly ? 'currentColor' : 'none'} />
                        {t('보관함')}
                    </ToggleButton>
                    <SearchField
                        className={styles.search}
                        aria-label={t('도구 검색')}
                        value={filters.query}
                        onChange={(query) => setFilters({ ...remembered, query })}
                    >
                        <Input
                            placeholder={t('도구 검색')}
                            ref={search}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
                            }}
                        />
                        {filters.query ? (
                            <Button aria-label={t('검색어 지우기')}>
                                <X aria-hidden />
                            </Button>
                        ) : (
                            <Search aria-hidden />
                        )}
                    </SearchField>
                </div>
                {!filtered && recent.list.length > 0 && (
                    <section className={styles.recent} aria-label={t('최근 사용한 도구')}>
                        <strong>{t('최근 사용')}</strong>
                        {recent.list.map((slug) => {
                            const tool = tools.find((entry) => entry.slug === slug);
                            return (
                                tool && (
                                    <Link
                                        key={slug}
                                        id={'recent-' + slug}
                                        href={path('/tools/' + slug)}
                                        {...toolVisit('recent-' + slug)}
                                    >
                                        {tool.name}
                                    </Link>
                                )
                            );
                        })}
                        <Button onPress={recent.clear}>{t('기록 지우기')}</Button>
                        {recent.clearFailed && (
                            <span role="alert">
                                {t('기록을 지우지 못했어요. 브라우저의 저장 설정을 확인하고 다시 시도하세요.')}
                            </span>
                        )}
                    </section>
                )}
                <div className={styles.summary}>
                    <span role="status">
                        {filtered &&
                            (visible.length
                                ? t('도구') + ' ' + visible.length + (lang === 'ko' ? '개' : '')
                                : filters.savedOnly && !saved.length
                                  ? t('보관한 도구가 없어요. 도구 화면에서 ‘보관함에 저장’을 눌러 주세요.')
                                  : t('조건에 맞는 도구가 없어요. 검색어나 분류를 바꿔 보세요.'))}
                    </span>
                    {filtered && <Button onPress={showAll}>{t('전체 보기')}</Button>}
                </div>
                <ul className={styles.list}>
                    {visible.map((tool) => {
                        const Icon = icons[tool.slug];
                        return (
                            <li key={tool.slug}>
                                <Link id={tool.slug} href={path('/tools/' + tool.slug)} {...toolVisit(tool.slug)}>
                                    <span className={styles.icon}>
                                        <Icon aria-hidden />
                                    </span>
                                    <span>
                                        <strong>{tool.name}</strong>
                                        {tool.description}
                                    </span>
                                    <ChevronRight aria-hidden />
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </section>
        </SiteLayout>
    );
}
