import { Link, router, usePage, useRemember } from '@inertiajs/react';
import {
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
import valley from '../../images/valley.webp';
import SiteLayout from '../layouts/SiteLayout';
import { matches, useBookmarks } from '../tools/directory';
import { categories, type Category, type Tool } from '../types/tools';
import styles from './Welcome.module.css';

const icons: Record<string, LucideIcon> = {
    'date-calculator': CalendarDays,
    'discount-calculator': BadgePercent,
    'percent-calculator': Percent,
    'unit-price': Scale,
    'split-bill': Receipt,
    'average-calculator': Calculator,
    'random-picker': Dices,
    'character-counter': CaseSensitive,
    'unit-converter': Ruler,
    timer: Timer,
    stopwatch: TimerReset,
    'number-picker': Hash,
    'team-generator': Users,
};
const all = { query: '', savedOnly: false };

const subscribe = () => () => {};

export default function Welcome({ tools }: { tools: Tool[] }) {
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
                '/',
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
                    <img src={valley} alt="" width="2172" height="724" />
                    <div>
                        <p className={styles.category}>
                            <Sunrise aria-hidden />
                            오늘의 추천
                        </p>
                        <h2 className="display-title">날짜 계산기</h2>
                        <p>
                            중요한 날까지 며칠 남았을까요?
                            <br />
                            기념일과 만 나이도 계산해 보세요.
                        </p>
                        <Link href="/tools/date-calculator" {...toolVisit('featured')} id="featured">
                            날짜 계산기 열기 <ArrowRight aria-hidden />
                        </Link>
                    </div>
                </div>
            )}
            <section className={styles.directory} aria-label="도구 목록">
                <div className={styles.toolbar}>
                    {filters.category === 'home' ? <h2>{title}</h2> : <h1>{title}</h1>}
                    <ToggleButton
                        className={styles.saved}
                        isSelected={filters.savedOnly}
                        onChange={(savedOnly) => setFilters({ ...remembered, savedOnly })}
                    >
                        <Bookmark aria-hidden fill={filters.savedOnly ? 'currentColor' : 'none'} />
                        보관함
                    </ToggleButton>
                    <SearchField
                        className={styles.search}
                        aria-label="도구 검색"
                        value={filters.query}
                        onChange={(query) => setFilters({ ...remembered, query })}
                    >
                        <Input
                            placeholder="도구 검색"
                            ref={search}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' && event.nativeEvent.isComposing) event.preventDefault();
                            }}
                        />
                        {filters.query ? (
                            <Button aria-label="검색어 지우기">
                                <X aria-hidden />
                            </Button>
                        ) : (
                            <Search aria-hidden />
                        )}
                    </SearchField>
                </div>
                <div className={styles.summary}>
                    <span role="status">
                        {filtered &&
                            (visible.length
                                ? '도구 ' + visible.length + '개'
                                : filters.savedOnly && !saved.length
                                  ? '보관한 도구가 없어요. 도구 화면에서 보관하기를 눌러 주세요.'
                                  : '조건에 맞는 도구가 없어요. 검색어나 분류를 바꿔 보세요.')}
                    </span>
                    {filtered && <Button onPress={showAll}>전체 보기</Button>}
                </div>
                <ul className={styles.list}>
                    {visible.map((tool) => {
                        const Icon = icons[tool.slug];
                        return (
                            <li key={tool.slug}>
                                <Link id={tool.slug} href={'/tools/' + tool.slug} {...toolVisit(tool.slug)}>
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
