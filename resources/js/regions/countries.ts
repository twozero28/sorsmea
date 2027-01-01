import data from '../../data/regions.json' with { type: 'json' };
export const currencies = { KR: 'KRW', US: 'USD', GB: 'GBP', CA: 'CAD', JP: 'JPY', CN: 'CNY', ES: 'EUR', MX: 'MXN' };
export type Country = keyof typeof currencies;
export const countries = Object.keys(currencies) as Country[];
export const divisions: Record<string, Record<string, string>> = data.states;
const zones: Record<string, string> = {
    ...data.zones,
    KR: 'Asia/Seoul',
    CN: 'Asia/Shanghai',
    US: 'America/New_York',
    CA: 'America/Toronto',
};
export function zone(id: string) {
    return zones[id] ?? zones[id.split('-')[0]];
}
export function validRegion(id: string) {
    const [country, division] = id.split('-');
    return (
        Object.hasOwn(currencies, country) &&
        (country === id || (id === country + '-' + division && Object.hasOwn(divisions[country] ?? {}, division)))
    );
}
export function currency(region: string) {
    return currencies[region.split('-')[0] as Country];
}
