import Holidays from 'date-holidays';
import { readFileSync, writeFileSync } from 'node:fs';

import { applyCalendars, sources } from './official-calendars.mjs';

const days = {};
const states = {};
const zones = {};
// 자료의 첫 시간대가 다른 주 또는 일부 해안 지역의 기준인 경우 대표 시간대를 지정한다.
const recommendedZones = {
    'CA-PE': 'America/Halifax',
    'CA-QC': 'America/Toronto',
};
const credits = new Set();
for (const country of ['US', 'GB', 'CA', 'ES', 'JP', 'MX']) {
    const source = readFileSync('node_modules/date-holidays/data/countries/' + country + '.yaml', 'utf8');
    for (const match of source.matchAll(/# @attrib (.*)/g)) credits.add(match[1].trim());
    const regions = new Holidays().getStates(country) || {};
    delete regions.ALD;
    states[country] = regions;
    for (const code of ['', ...Object.keys(regions)]) {
        const id = code ? country + '-' + code : country;
        const calendar = new Holidays(country, code || undefined);
        zones[id] = recommendedZones[id] ?? calendar.getTimezones()[0];
        days[id] = {};
        for (let year = 2018; year <= 2027; year++) {
            const dates = calendar
                .getHolidays(year)
                .filter((day) => day.type === 'public')
                .map((day) => day.date.slice(0, 10));
            days[id][year] = [...new Set(dates)].sort();
        }
    }
}
const work = [];
days.CN = {};
for (let year = 2018; year <= 2027; year++) {
    const calendar = JSON.parse(readFileSync('node_modules/chinese-days/dist/years/' + year + '.json', 'utf8'));
    applyCalendars(days, year);
    days.CN[year] = Object.keys(calendar.holidays).sort();
    work.push(...Object.keys(calendar.workdays));
}
writeFileSync('resources/data/calendar.json', JSON.stringify({ days, work }));
writeFileSync('resources/data/regions.json', JSON.stringify({ states, zones }));
writeFileSync(
    'public/calendar-credits.txt',
    [
        'Public holiday dates derived from date-holidays by commenthol. Public dates selected by national and regional rules for 2018–2027.',
        'Calendar data licensed under CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/',
        ...credits,
        ...sources,
        'China calendar from chinese-days',
        readFileSync('node_modules/chinese-days/LICENSE', 'utf8').trimEnd(),
    ].join('\n') + '\n',
);
