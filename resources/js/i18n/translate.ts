import { isLanguage, type Language } from './languages.ts';
import catalog from '../../locales/ui.json' with { type: 'json' };

const messages: Record<string, string[]> = catalog;
const singular: Record<string, [string, string]> = {
    자: ['character', 'carácter'],
    일: ['day', 'día'],
    개: ['item', 'elemento'],
    주: ['week', 'semana'],
    개월: ['month', 'mes'],
    세: ['year', 'año'],
    시간: ['hour', 'hora'],
    영업일: ['business day', 'día laborable'],
    줄: ['line', 'línea'],
    바이트: ['byte', 'byte'],
    건: ['entry', 'registro'],
    명: ['person', 'persona'],
};

function calendarLabel(lang: Language, year: string, month: string, day: string, weekday?: string) {
    // 일부 브라우저는 날짜와 요일 사이에 공백을 넣어 서버의 초기 출력과 달라진다.
    if (weekday && (lang === 'ja' || lang === 'zh-Hans')) {
        const name =
            lang === 'ja'
                ? '日月火水木金土'[weekdayIndex(weekday)] + '曜日'
                : '星期' + '日一二三四五六'[weekdayIndex(weekday)];
        return year + '年' + month + '月' + day + '日 ' + name;
    }

    const date = new Date(0);
    date.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
    const format = new Intl.DateTimeFormat(lang, { timeZone: 'UTC', dateStyle: weekday ? 'full' : 'medium' });
    if (date.getUTCDate() === Number(day)) return format.format(date);

    // 음력 2월 30일처럼 양력에 없는 날짜도 원래의 월과 일을 유지한다.
    date.setUTCFullYear(Number(year), Number(month) - 1, 1);
    return format
        .formatToParts(date)
        .map((part) => (part.type === 'day' ? day : part.value))
        .join('');
}

function weekdayIndex(day: string) {
    return '일월화수목금토'.indexOf(day);
}
export function translate(lang: Language, value: string): string {
    if (lang === 'ko' || !value) return value;
    const index = { en: 0, ja: 1, 'zh-Hans': 2, es: 3 }[lang];
    const key = value.trim();
    const lookup = (key: string) => (Object.hasOwn(messages, key) ? messages[key][index] : key);
    if (Object.hasOwn(messages, key)) return value.replace(key, () => lookup(key));
    const split = key.match(/^([\d,]+)명 · 1인당$/);
    if (split) {
        const n = Number(split[1].replaceAll(',', ''));
        return n.toLocaleString(lang) + ' ' + lookup(n === 1 ? '1인당 한 명' : '명 · 1인당');
    }
    const selected = key.match(/^(\d+)개 추첨$/);
    if (selected) return selected[1] + ' ' + lookup('개 추첨');
    const team = key.match(/^(\d+)팀 \((\d+)명\)$/);
    if (team) return lookup('팀 이름').replace('{0}', team[1]).replace('{1}', team[2]);
    const price = key.match(/^(100g|100mL|1개)당 가격$/);
    if (price) return lookup('단위 가격').replace('{0}', price[1] === '1개' ? lookup('낱개') : price[1]);
    const bundle = key.match(/^(.+) · (\d+)묶음\((\d+)묶음 증정\) · 총 (.+)$/);
    if (bundle)
        return (
            bundle[1] +
            ' · ' +
            lookup('묶음 요약').replace('{0}', bundle[2]).replace('{1}', bundle[3]) +
            ' · ' +
            lookup('총금액') +
            ' ' +
            bundle[4]
        );
    const term = key.match(/^([+-]?[\d,]+(?:\.\d+)?)(?: (.+)|(%))?$/);
    if (term && (!term[2] || Object.hasOwn(messages, term[2]) || /^[a-zA-Z°²³/]+$/.test(term[2]))) {
        const digits = lang === 'es' ? term[1].replace(/[,.]/g, (s) => (s === ',' ? '.' : ',')) : term[1];
        return digits + (term[2] ? ' ' + lookup(term[2]) : (term[3] ?? ''));
    }
    if (/^구간 \d+$/.test(key)) return key.replace('구간', lookup('근무 구간'));
    if (/^[\d,]+일째 되는 날$/.test(key))
        return lookup('기념일 순번').replace('{0}', translate(lang, key.split('일')[0]));
    if (/^\d+차$/.test(key)) return lookup('차수 번호').replace('{0}', key.slice(0, -1));
    const bounds = key.match(/^(.+)부터 (.+?)(?: 사이의|까지) (정수|숫자)(?:를|로) 입력해 주세요[.]$/);
    if (bounds) return lookup(bounds[3]) + ' · ' + translate(lang, bounds[1]) + ' – ' + translate(lang, bounds[2]);
    const date = key.match(/^(\d+)년 (\d+)월 (\d+)일(?: ([일월화수목금토])요일)?$/);
    if (date) return calendarLabel(lang, date[1], date[2], date[3], date[4]);
    const range = key.match(/^(\d+)\. (\d+)\. (\d+)\. ~ (\d+)\. (\d+)\. (\d+)\.$/);
    if (range)
        return (
            calendarLabel(lang, range[1], range[2], range[3]) +
            ' ~ ' +
            calendarLabel(lang, range[4], range[5], range[6])
        );
    if (/^[일월화수목금토]요일$/.test(key))
        return new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' }).format(
            Date.UTC(2023, 0, 1 + weekdayIndex(key[0])),
        );
    if (/^[ぁ-ヿ]+행$/.test(key)) return key.slice(0, -1) + ' ' + lookup('행');
    if (/^(참석자|상품) \d+$/.test(key)) return key.replace(/^[가-힣]+/, lookup);
    if (key.includes(' · 시작일 ')) {
        const [context, part] = key.split(' · 시작일 ');
        return translate(lang, context) + ' ' + lookup('· 시작일') + ' ' + lookup(part);
    }
    if (key.startsWith('평일 수(월~금) · 공휴일 미반영'))
        return key.replace('평일 수(월~금) · 공휴일 미반영', lookup('평일 수(월~금) · 공휴일 미반영'));
    if (key.endsWith(' 기준')) return lookup('기준') + ' ' + key.slice(0, -3);
    if (/^(만 )?[\d,]+(자|개|주|개월|일|세|초|분|시간|영업일|줄|바이트|건|명|팀)/.test(key)) {
        const gap = lang === 'en' || lang === 'es' ? ' ' : '';
        return key
            .replace(/^만 /, '')
            .replace(/([\d,]+)([가-힣]+)/g, (_, n: string, suffix: string) => {
                const label =
                    n === '1' && (lang === 'en' || lang === 'es')
                        ? (singular[suffix]?.[lang === 'es' ? 1 : 0] ?? lookup(suffix))
                        : lookup(suffix);
                return n.replaceAll(',', lang === 'es' ? '.' : ',') + gap + label;
            })
            .replace(/ [가-힣]+/g, (s) => ' ' + lookup(s.trim()));
    }
    if (key.includes(' 또는 '))
        return key
            .split(' 또는 ')
            .map((part) => translate(lang, part))
            .join(' ' + lookup('또는') + ' ');
    return value;
}

export function forForm(data: FormData) {
    const lang = data.get('_lang');
    return (value: string) => (isLanguage(lang) ? translate(lang, value) : value);
}
