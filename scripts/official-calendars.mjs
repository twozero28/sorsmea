import spain from './spain.json' with { type: 'json' };
import states from './us-states.json' with { type: 'json' };

export const sources = [
    'US federal holidays · https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/',
    'US-CA state employees · https://www.calhr.ca.gov/about-calhr/divisions-programs/personnel-management/leave-benefits/state-holidays/',
    ...Object.entries(states).flatMap(([code, { sources }]) => sources.map((url) => 'US-' + code + ' · ' + url)),
    'CA Canada Day · https://laws-lois.justice.gc.ca/eng/acts/H-5/section-2.html',
    'CA-QC · https://www.cnesst.gouv.qc.ca/en/node/1147646/interpretation-guide/national-holiday-act/chapter-f-11/section-2',
    'CA-SK · https://www.saskatchewan.ca/business/employment-standards/public-statutory-holidays/list-of-saskatchewan-public-holidays',
    'CA-AB · https://www.alberta.ca/alberta-general-holidays',
    'CA-NB · https://www.gnb.ca/en/topic/jobs-workplaces/labour-market-workforce/employment-standards/holiday-vacation.html',
    'CA-NL · https://www.gov.nl.ca/eccc/files/Your-Rights-At-Work.pdf#page=28',
    'CA-NS · https://novascotia.ca/lae/employmentrights/holidaychart.asp',
    'CA federal general holidays · https://www.canada.ca/en/services/jobs/workplace/federal-labour-standards/vacations-holidays.html',
    'CA-ON · https://www.ontario.ca/document/your-guide-employment-standards-act-0/public-holidays',
    'CA-BC · https://www2.gov.bc.ca/gov/content/employment-business/employment-standards-advice/employment-standards/statutory-holidays',
    'CA-PE time zone · https://www.princeedwardisland.ca/en/information/executive-council-office/have-your-say-on-time-change',
    'CA-QC time zone · https://www.quebec.ca/gouvernement/portrait-quebec/changement-heure',
    'CA-PE · https://www.princeedwardisland.ca/en/information/workforce-and-advanced-learning/paid-holidays',
    'CA-PE 2021 · https://www.princeedwardisland.ca/en/news/province-recognizes-national-day-of-truth-and-reconciliation',
    'CA-PE 2022 · https://www.princeedwardisland.ca/sites/default/files/publications/royal_gazette/rg_issue_38-september_17_2022_complete.pdf#page=40',
    'CA-MB · https://web2.gov.mb.ca/laws/statutes/2023/c05023.php?lang=en',
    'CA-NT · https://www.gov.nt.ca/en/newsroom/national-day-truth-and-reconciliation-declared-statutory-holiday-northwest-territories',
    'CA-NT general holidays · https://www.ece.gov.nt.ca/sites/ece/files/resources/2021-10_-_faq_-_employment_standards_act_-_english_1.pdf#page=6',
    'CA-NU · https://www.gov.nu.ca/sites/default/files/policies-legislations/2025-11/Labour_Standards_Act__2022_.pdf#page=11',
    'CA-NU 2020 · https://www.gov.nu.ca/en/newsroom/nunavut-day-designated-general-holiday-start-date-2020-06-16',
    'CA-YT · https://yukon.ca/en/find-yukon-statutory-holiday/',
    'CA-YT 2023 · https://yukon.ca/en/news/statement-premier-ranj-pillai-national-day-truth-and-reconciliation-0',
    'GB 2018–2020 · https://github.com/alphagov/calendars/blob/master/lib/data/bank-holidays.json',
    'GB · https://www.gov.uk/bank-holidays.json',
    'JP · https://www8.cao.go.jp/chosei/shukujitsu/syukujitsu.csv',
    'KR · https://astro.kasi.re.kr/kor/life/post/almanac',
    'KR · https://astro.kasi.re.kr/kor/life/post/calendarData',
    'KR 2026 · https://www.korea.kr/briefing/pressReleaseView.do?newsId=156758983',
    'MX · https://legislacion.scjn.gob.mx/consulta/articulo?idArt=302971&idOrd=410&idRef=57',
    'MX 2018 · https://portal.ine.mx/voto-y-elecciones/elecciones-2018/eleccion-federal/',
    'MX 2021 · https://ine.mx/voto-y-elecciones/elecciones-2021/eleccion-federal-2021/',
    'MX 2024 · https://portal.ine.mx/voto-y-elecciones/elecciones-2024/eleccion-federal-2024/',
    'MX 2027 · https://portal.ine.mx/voto-y-elecciones/elecciones-2027/',
    'CN · National holiday and weekend work schedules, including adjustments in 2019 and 2020.',
    'https://app.www.gov.cn/govdata/gov/201711/30/415918/article.html',
    'https://app.www.gov.cn/govdata/gov/201812/06/432792/article.html',
    'https://app.www.gov.cn/govdata/gov/201903/22/436883/article.html',
    'https://app.www.gov.cn/govdata/gov/201911/21/451111/article.html',
    'https://app.www.gov.cn/govdata/gov/202001/27/453442/article.html',
    'https://app.www.gov.cn/govdata/gov/202011/26/465359/article.html',
    'https://app.www.gov.cn/govdata/gov/202110/25/477434/article.html',
    'https://app.www.gov.cn/govdata/gov/202212/08/495070/article.html',
    'https://app.www.gov.cn/govdata/gov/202310/25/508678/article.html',
    'https://www.gov.cn/zhengce/zhengceku/202411/content_6986383.htm',
    'https://www.gov.cn/zhengce/zhengceku/202511/content_7047091.htm',
    'https://www.gov.cn/zhengce/content/202611/content_7085101.htm',
    'ES · Regional labour calendars. Island and municipal additions are excluded.',
    'ES-CN 2018 correction · https://www.boe.es/buscar/doc.php?id=BOE-A-2017-12209',
    ...Object.entries(spain).map(([year, data]) => year + ' https://www.boe.es/buscar/doc.php?id=' + data.publication),
];

function shift(date, days) {
    const d = new Date(date);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}
function weekday(date) {
    return new Date(date).getUTCDay();
}

// 캐나다에서는 주말 공휴일의 실제 대체일이 직장마다 다르므로 다음 빈 평일을 계산 기준으로 정한다.
function nextWeekdays(dates) {
    const holidays = new Set(dates);
    for (const date of dates) {
        if (![0, 6].includes(weekday(date))) continue;
        let observed = shift(date, 1);
        while (holidays.has(observed) || [0, 6].includes(weekday(observed))) observed = shift(observed, 1);
        holidays.add(observed);
    }
    return [...holidays].sort((a, b) => a.localeCompare(b));
}

function applyStateCalendars(year, region, set, goodFriday, observed) {
    const date = (md) => year + '-' + md;
    const election = shift(date('11-02'), (9 - weekday(date('11-02'))) % 7);
    const thanksgiving = shift(date('11-22'), (11 - weekday(date('11-22'))) % 7);
    const presidents = shift(date('02-15'), (8 - weekday(date('02-15'))) % 7);
    const columbus = shift(date('10-08'), (8 - weekday(date('10-08'))) % 7);

    for (const [code, calendar] of Object.entries(states)) {
        const id = 'US-' + code;
        // 연도별 공표가 있으면 주말을 뺀 실제 휴무일 목록을 우선한다.
        if (calendar[year]) {
            set(id, calendar[year].split(' ').map(date));
            continue;
        }
        const dates = new Set(region(id));
        if (!['WI', 'TX', 'NY', 'NH', 'RI'].includes(code)) dates.add(observed);
        if (['NY', 'NH', 'RI'].includes(code) && weekday(date('11-11')) === 0) dates.add(date('11-12'));
        if (code === 'RI' && weekday(date('11-11')) === 6) dates.add(date('11-13'));

        // 연방 공휴일을 따르지 않는 주와 기념일에만 해당하는 날짜를 구분한다.
        if (
            year < (calendar.firstJuneteenth ?? 2021) ||
            ['AR', 'AZ', 'FL', 'HI', 'IA', 'IN', 'MS', 'MT', 'NC', 'ND', 'NH', 'OK', 'SC', 'TX', 'WI', 'WY'].includes(
                code,
            )
        ) {
            for (const day of ['06-18', '06-19', '06-20']) dates.delete(date(day));
        }
        if (['AR', 'IA', 'MI', 'MN', 'MS', 'ND', 'OK', 'OR', 'TX', 'WY'].includes(code)) dates.delete(columbus);
        if (['FL', 'IA', 'IN', 'NM', 'RI'].includes(code)) dates.delete(presidents);
        if (['FL', 'NY', 'WV'].includes(code) && presidents !== date('02-15')) dates.delete(date('02-15'));
        if (['IA', 'ME', 'MI', 'MN', 'OR', 'PA', 'WA'].includes(code)) dates.add(shift(thanksgiving, 1));
        if (['MD', 'MI', 'RI', 'WV'].includes(code) && year % 2 === 0) dates.add(election);
        if (code === 'MT') {
            if (year % 2 !== 0) dates.delete(election);
            if (weekday(date('12-25')) !== 6) dates.delete(date('12-24'));
            if (weekday(date('12-31')) !== 5) dates.delete(date('12-31'));
        }
        if (code === 'WV' && year === 2026) dates.add(date('05-12'));
        if (code === 'VT' && year === 2026) {
            dates.delete(date('08-17'));
            dates.delete(date('06-19'));
        }
        if (code === 'NJ' && year >= 2021) {
            for (const day of ['06-18', '06-19', '06-20']) dates.delete(date(day));
            dates.add(shift(date('06-15'), (12 - weekday(date('06-15'))) % 7));
        }
        if (['IA', 'NJ'].includes(code)) dates.delete(date('02-12'));
        if (code === 'PA') dates.delete(date('06-14'));
        if (code === 'MA') {
            dates.delete(date('03-17'));
            dates.delete(date('06-17'));
        }
        if (code === 'ND') dates.add(goodFriday);
        if (code === 'NH') {
            dates.add(columbus);
            dates.delete(shift(thanksgiving, 1));
        }
        if (code === 'VA') {
            dates.add(shift(thanksgiving, 1));
            if (year >= 2026) dates.add(date('12-24'));
        }
        // 텍사스 주청은 주말 휴일을 평일로 옮기지 않는다.
        if (code === 'TX') {
            for (const day of ['01-02', '07-03', '07-05', '12-31']) dates.delete(date(day));
            dates.add(date('12-24'));
            dates.add(date('12-26'));
        }
        if (code === 'WI') {
            const days = region('US').filter((d) => /-(01|05|07|09)-/.test(d) && d !== date('07-03'));
            set(id, [
                ...days,
                thanksgiving,
                date('12-24'),
                date('12-25'),
                date('12-31'),
                ...(weekday(date('12-25')) === 0 ? [date('12-26')] : []),
            ]);
            continue;
        }
        if (code === 'UT') {
            // 2027년부터 준틴스에도 다른 고정일과 같은 대체 규칙을 쓴다.
            if (year < 2027) {
                const june = date('06-19');
                for (const day of ['06-18', '06-19', '06-20']) dates.delete(date(day));
                if (year >= 2022) dates.add(shift(june, weekday(june) === 6 ? 2 : 1 - weekday(june)));
            }
            const pioneer = date('07-24');
            if (weekday(pioneer) === 6) dates.add(date('07-23'));
            if (weekday(pioneer) === 0) dates.add(date('07-25'));
        }
        set(id, [...dates]);
    }
}

export function applyCalendars(days, year) {
    const date = (md) => year + '-' + md;
    const region = (id) => days[id][year];
    const set = (id, dates) => {
        days[id][year] = [...new Set(dates)].sort((a, b) => a.localeCompare(b));
    };

    // 멕시코 전국 달력에는 정기 연방 선거일만 더한다.
    const election = { 2018: '07-01', 2021: '06-06', 2024: '06-02', 2027: '06-06' }[year];
    if (election) set('MX', [...region('MX'), date(election)]);

    const es = spain[year].regions;
    for (const [code, dates] of Object.entries(es)) set('ES-' + code, dates.split(' ').map(date));
    const spanishRegions = Object.keys(es).map((code) => region('ES-' + code));
    set(
        'ES',
        spanishRegions[0].filter((day) => spanishRegions.every((days) => days.includes(day))),
    );

    const uk = ['GB-ENG', 'GB-SCT', 'GB-NIR', 'GB-WLS'].map(region);
    set(
        'GB',
        uk[0].filter((day) => uk.every((days) => days.includes(day))),
    );

    const veterans = date('11-11');
    const observed = shift(veterans, weekday(veterans) === 0 ? 1 : weekday(veterans) === 6 ? -1 : 0);
    set('US', [...region('US'), observed]);

    // 캘리포니아 주 공무원의 토요일 공휴일 중 재향군인의 날만 금요일에 쉰다.
    const california = region('US-CA').filter(
        (d) => !['06-18', '06-19', '06-20', '07-03', '12-24', '12-31'].includes(d.slice(5)),
    );
    set('US-CA', [...california, observed]);

    const goodFriday = region('CA').find((d) => /-(03|04)-/.test(d));
    applyStateCalendars(year, region, set, goodFriday, observed);
    const victoria = shift(date('05-24'), -((weekday(date('05-24')) + 6) % 7));
    const thanksgiving = shift(date('10-08'), (8 - weekday(date('10-08'))) % 7);
    const federal = [...region('CA'), victoria, thanksgiving, date('11-11'), date('12-26')];
    if (year >= 2021) federal.push(date('09-30'));
    set('CA', nextWeekdays(federal));

    // 광역 달력은 관공서에만 적용되는 휴무를 빼고 각 지역의 법정 휴일을 따른다.
    const easterMonday = shift(goodFriday, 3);
    for (const id of ['CA-ON', 'CA-NT', 'CA-YT']) {
        set(
            id,
            region(id).filter((d) => d !== easterMonday && (id !== 'CA-NT' || d !== date('12-26'))),
        );
    }
    // 8월의 지역 축제는 주 전체의 유급 휴일이 아니다.
    const goldCupParade = shift(date('08-15'), (12 - weekday(date('08-15'))) % 7);
    set(
        'CA-PE',
        region('CA-PE').filter((d) => d !== goldCupParade),
    );
    if (year === 2022) set('CA-PE', [...region('CA-PE'), date('09-19')]);
    if (year >= 2020) set('CA-NU', [...region('CA-NU'), date('07-09')]);

    const reconciliation = { BC: 2023, MB: 2024, NT: 2022, NU: 2022, PE: 2022, YT: 2023 };
    for (const [code, firstYear] of Object.entries(reconciliation)) {
        const id = 'CA-' + code;
        if (year >= firstYear) set(id, [...region(id), date('09-30')]);
    }
    // 캐나다의 날은 일요일이면 전국에서 7월 2일로 옮긴다.
    if (weekday(date('07-01')) === 0) {
        for (const id of Object.keys(days).filter((id) => id.startsWith('CA-'))) {
            set(
                id,
                region(id).map((d) => (d === date('07-01') ? date('07-02') : d)),
            );
        }
    }
    if (weekday(date('06-24')) === 0) set('CA-QC', [...region('CA-QC'), date('06-25')]);
    for (const holiday of ['01-01', '11-11', '12-25']) {
        if (weekday(date(holiday)) === 0) set('CA-SK', [...region('CA-SK'), shift(date(holiday), 1)]);
    }
    set('CA-YT', nextWeekdays(region('CA-YT')));
}
