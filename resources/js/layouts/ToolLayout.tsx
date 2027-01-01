import Region from '../regions/Region';
import { useLocale } from '../i18n/useLocale';
import { localized, type Language } from '../i18n/languages';
import { Link, router } from '@inertiajs/react';
import { ArrowLeft, ArrowUp, Bookmark, Sunrise } from 'lucide-react';
import { useEffect, type FocusEvent, type ReactNode } from 'react';
import { ToggleButton } from 'react-aria-components';
import valley from '../../images/valley.webp';
import market from '../../images/market.webp';
import desk from '../../images/desk.webp';
import festival from '../../images/festival.webp';
import { categoryKey, rememberTool, useBookmarks } from '../tools/directory';
import type { ToolProps } from '../types/tools';
import SiteLayout, { jumpToSection } from './SiteLayout';
import styles from './ToolLayout.module.css';

const pictures = { 계산기: market, '생활 도구': desk, 재미: festival, '언어 공부': desk };
interface Props extends ToolProps {
    dateLabel?: string;
    description?: string;
    children: ReactNode;
}

function returnToList(lang: Language) {
    if (!router.restore<boolean>('fromDirectory')) return;
    // 목록의 필터와 위치를 복원한 뒤 도구에서 선택한 언어만 바꾼다.
    const stop = router.on('navigate', ({ detail: { page } }) => {
        stop();
        if (page.component !== 'Welcome' || page.props.locale === lang) return;
        router.get(localized(page.url, lang), {}, { replace: true, preserveState: true, preserveScroll: true });
    });
    window.history.back();
    return false;
}

// 화면 폭이 바뀌어 조작이 숨겨지면 새 위치의 같은 조작으로 초점을 이어 준다.
function preserveActionFocus({ currentTarget, relatedTarget }: FocusEvent<Element>) {
    if (relatedTarget || currentTarget.getClientRects().length) return;
    const selector = `[data-tool-action="${currentTarget.getAttribute('data-tool-action')}"]`;
    const actions = document.querySelectorAll<HTMLElement>(selector);
    for (const action of actions) {
        if (action.getClientRects().length) action.focus();
    }
}

export default function ToolLayout({ tool, dateLabel, description, children }: Props) {
    const { t, path, lang } = useLocale();

    const { saved, toggle, volatile } = useBookmarks();
    useEffect(() => rememberTool(tool.slug), [tool.slug]);
    const bookmarked = saved.includes(tool.slug);
    const back = (
        <Link
            href={path('/')}
            onBefore={() => returnToList(lang)}
            data-tool-action="back"
            onBlur={preserveActionFocus}
            aria-label={t('목록으로')}
            title={t('목록으로')}
        >
            <ArrowLeft aria-hidden />
            <span>{t('목록으로')}</span>
        </Link>
    );
    const action = bookmarked ? '보관 중' : '보관함에 저장';
    const bookmark = (
        <ToggleButton
            isSelected={bookmarked}
            onChange={() => toggle(tool.slug)}
            data-tool-action="bookmark"
            onBlur={preserveActionFocus}
            aria-label={t(action)}
        >
            <Bookmark aria-hidden fill={bookmarked ? 'currentColor' : 'none'} />
            <span>{t(action)}</span>
        </ToggleButton>
    );
    return (
        <SiteLayout active={categoryKey(tool.category)} toolActions={{ back, bookmark }}>
            <div className={styles.hero} data-kana={tool.slug === 'japanese-kana' || undefined}>
                <div className={styles.intro}>
                    <div className={styles.category}>
                        <Sunrise aria-hidden />
                        {t(tool.category)}
                    </div>
                    <h1>{tool.name}</h1>
                    <p>{description ? t(description) : tool.description}</p>
                </div>
                <img src={tool.slug === 'date-calculator' ? valley : pictures[tool.category]} alt="" />
            </div>
            <div className={styles.bar}>
                {back}
                {dateLabel && <span>{t(dateLabel)}</span>}
                {bookmark}
            </div>
            {volatile && <p role="status">{t('이 기기에 저장할 수 없어 새로고침하기 전까지만 보관해요.')}</p>}
            {['date-calculator', 'age-calculator', 'd-day'].includes(tool.slug) && <Region date />}
            {['split-bill', 'discount-calculator', 'unit-price'].includes(tool.slug) && <Region date={false} />}
            {children}
            <footer className={styles.footer}>
                <span>Sorsmea · {tool.name}</span>
                <a href="#page-top" onClick={jumpToSection}>
                    {t('맨 위로')} <ArrowUp aria-hidden />
                </a>
            </footer>
        </SiteLayout>
    );
}
