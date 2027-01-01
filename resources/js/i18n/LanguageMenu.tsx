import { router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { Languages } from 'lucide-react';
import { Button } from 'react-aria-components';
import { readLocal, writeLocal } from '../tools/local';
import { localized, names, languages, type Language, isLanguage } from './languages';
import { useLocale } from './useLocale';
import styles from '../layouts/SiteLayout.module.css';

const storage = 'sorsmea.language';
const prompt = {
    ko: '한국어로 보기',
    en: 'View in English',
    ja: '日本語で表示',
    'zh-Hans': '切换到简体中文',
    es: 'Ver en español',
};
const labels = { ko: '언어', en: 'Language', ja: '言語', 'zh-Hans': '语言', es: 'Idioma' };

export default function LanguageMenu() {
    const { lang, t } = useLocale();
    const { url } = usePage();
    const [suggest, setSuggest] = useState<Language>();
    useEffect(() => {
        document.documentElement.lang = lang;
        const browser = navigator.languages
            .map((code) => code.split('-')[0])
            .map((code) => (code === 'zh' ? 'zh-Hans' : code))
            .find(isLanguage);
        const choice = readLocal<Language>(storage, browser ?? lang, isLanguage);
        setSuggest(choice !== lang ? choice : undefined);
    }, [lang]);
    function change(next: Language) {
        writeLocal(storage, next);
        setSuggest(undefined);
        if (next !== lang)
            router.get(localized(url, next), {}, { preserveState: true, preserveScroll: true, replace: true });
    }
    return (
        <>
            <div className={styles.appearance}>
                <Languages aria-hidden />
                <select
                    className={styles.theme}
                    aria-label={labels[lang]}
                    value={lang}
                    onChange={(e) => change(e.target.value as Language)}
                >
                    {languages.map((code) => (
                        <option key={code} lang={code} value={code}>
                            {names[code]}
                        </option>
                    ))}
                </select>
            </div>
            {suggest && (
                <div className={styles.suggestion}>
                    <Button lang={suggest} onPress={() => change(suggest)}>
                        {prompt[suggest]}
                    </Button>
                    <Button aria-label={t('언어 전환 제안 닫기')} onPress={() => change(lang)}>
                        ×
                    </Button>
                </div>
            )}
        </>
    );
}
