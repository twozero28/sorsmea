import { usePage } from '@inertiajs/react';
import { isLanguage, localized } from './languages';
import { translate } from './translate';

export function useLocale() {
    const locale = usePage().props.locale;
    const lang = isLanguage(locale) ? locale : 'ko';
    return { lang, t: (value: string) => translate(lang, value), path: (url: string) => localized(url, lang) };
}
