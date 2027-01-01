export const names = { ko: '한국어', en: 'English', ja: '日本語', 'zh-Hans': '简体中文', es: 'Español' };
export type Language = keyof typeof names;
export const languages = Object.keys(names) as Language[];
export function isLanguage(value: unknown): value is Language {
    return typeof value === 'string' && Object.hasOwn(names, value);
}
export function localized(path: string, lang: Language) {
    const prefix = lang === 'ko' ? '' : '/' + lang.split('-')[0];
    const short = path.replace(/^\/(en|ja|zh|es)(?=[/?#]|$)/, '').replace(/^\/(?=[?#]|$)/, '');
    return prefix + (!prefix && !short.startsWith('/') ? '/' : '') + short;
}
