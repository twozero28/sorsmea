import { useEffect, useState, useSyncExternalStore } from 'react';
import { countries, divisions, currency, validRegion, zone, type Country } from './countries';
import { useLocale } from '../i18n/useLocale';
import { readLocal, writeLocal } from '../tools/local';
import styles from '../components/ToolPanel.module.css';

const storage = 'sorsmea.region';
const countryNames: Record<Country, string> = {
    KR: '대한민국',
    US: '미국',
    GB: '영국',
    CA: '캐나다',
    JP: '일본',
    CN: '중국',
    ES: '스페인',
    MX: '멕시코',
};
const valid = (value: unknown): value is string => typeof value === 'string';
function subscribe(refresh: () => void) {
    window.addEventListener('storage', refresh);
    window.addEventListener(storage, refresh);
    return () => {
        window.removeEventListener('storage', refresh);
        window.removeEventListener(storage, refresh);
    };
}
function current() {
    return readLocal(storage, 'KR', valid);
}
function initial() {
    return 'KR';
}
function supported(name: string) {
    try {
        new Intl.DateTimeFormat('en', { timeZone: name });
        return true;
    } catch {
        return false;
    }
}
export function useRegion() {
    const [raw, override] = useSyncExternalStore(subscribe, current, initial).split('|');
    const id = validRegion(raw) ? raw : 'KR';
    const country = id.split('-')[0] as Country;
    const timezone = override && supported(override) ? override : zone(id);
    return { id, country, timezone, unit: currency(id) };
}
function change(value: string) {
    writeLocal(storage, value);
    window.dispatchEvent(new Event(storage));
}
export default function Region({ date }: { date: boolean }) {
    const { id, country, timezone, unit } = useRegion();
    const { t } = useLocale();
    const [zones, setZones] = useState<string[]>([]);
    // 서버와 각 브라우저의 ICU 버전별로 지원하는 시간대 목록이 다르다.
    useEffect(() => {
        if (date) setZones(Intl.supportedValuesOf?.('timeZone') ?? countries.map(zone));
    }, [date]);
    const regions = Object.entries(divisions[country] ?? {});
    return (
        <details className={styles.regional}>
            <summary>
                {t(countryNames[country])} · {date ? timezone : unit}
            </summary>
            <div className={styles.group}>
                <label className={styles.field}>
                    {t('국가')}
                    <select value={country} onChange={(e) => change(e.target.value)}>
                        {countries.map((c) => (
                            <option value={c} key={c}>
                                {t(countryNames[c])}
                            </option>
                        ))}
                    </select>
                </label>
                {date && regions.length > 0 && (
                    <label className={styles.field}>
                        {t('지역')}
                        <select value={id} onChange={(e) => change(e.target.value)}>
                            <option value={country}>{t('전국')}</option>
                            {regions.map(([code, name]) => (
                                <option key={code} value={country + '-' + code}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
                {date && (
                    <label className={styles.field}>
                        {t('시간대')}
                        <select value={timezone} onChange={(e) => change(id + '|' + e.target.value)}>
                            {[...new Set([zone(id), timezone, ...zones])].map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>
            {date && <a href="/calendar-credits.txt">{t('공휴일 자료')}</a>}
        </details>
    );
}
