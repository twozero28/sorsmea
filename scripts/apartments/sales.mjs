import { mkdir, readFile, rename, writeFile, readdir, unlink } from 'node:fs/promises';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { districtsFor } from './districts.mjs';
import { saleMatcher } from './link-sales.mjs';

export { linkSales } from './link-sales.mjs';

const xml = new XMLParser({ parseTagValue: false, processEntities: false });
const pad = (n) => String(n).padStart(2, '0');
export function parseSales(source, region, month, page = 1) {
    if (XMLValidator.validate(source) !== true) throw Error('실거래가 응답이 완전하지 않습니다.');
    const data = xml.parse(source).response;
    if (!/^0+$/.test(data?.header?.resultCode) || !/^\d+$/.test(data?.body?.totalCount))
        throw Error('국토부 응답 오류. 서비스 키와 호출 한도를 확인하세요.');
    if (data.body.pageNo !== undefined && Number(data.body.pageNo) !== page)
        throw Error('실거래가 응답의 페이지 번호가 요청과 다릅니다.');
    const sales = [];
    const items = [data.body.items?.item ?? []].flat();
    for (const row of items) {
        if (row.cdealDay || row.cdealType === 'O' || row.cdealType === 'Y') continue;
        const date = [row.dealYear, pad(row.dealMonth), pad(row.dealDay)].join('-');
        const price = Number(row.dealAmount?.replaceAll(',', ''));
        if (
            row.sggCd !== region ||
            date.replaceAll('-', '').slice(0, 6) !== month ||
            !Number.isSafeInteger(price) ||
            price <= 0 ||
            !Number.isFinite(Date.parse(date)) ||
            new Date(date).toISOString().slice(0, 10) !== date
        )
            throw Error('거래 지역, 계약일 또는 가격이 잘못되었습니다.');
        if (!row.jibun || !row.umdCd || !row.aptNm || !row.aptSeq || !(Number(row.excluUseAr) > 0)) continue;
        sales.push({
            address: region + row.umdCd + ':' + row.jibun,
            locality: row.umdNm,
            name: row.aptNm,
            seq: row.aptSeq,
            date,
            area: Number(row.excluUseAr),
            price,
        });
    }
    return { count: items.length, total: Number(data.body.totalCount), sales };
}

async function districtSales(key, region, month) {
    const result = [];
    let total,
        received = 0;
    for (let page = 1; ; page++) {
        const query = new URLSearchParams({
            serviceKey: decodeURIComponent(key),
            LAWD_CD: region,
            DEAL_YMD: month,
            pageNo: String(page),
            numOfRows: '1000',
        });
        const response = await fetch(
            'https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev?' + query,
            { signal: AbortSignal.timeout(45000) },
        );
        if (!response.ok) throw Error('실거래가 요청 실패 ' + response.status);
        const parsed = parseSales(await response.text(), region, month, page);
        total ??= parsed.total;
        received += parsed.count;
        if (total !== parsed.total || received > total || (!parsed.count && received < total))
            throw Error('실거래가 페이지 수가 다릅니다.');
        result.push(...parsed.sales);
        if (received === total) return result;
    }
}

// 계약월 단위로 교체해야 해제·정정 및 같은 날의 여러 건을 모두 반영할 수 있다.
export async function collect(dir, buildings, key, from, to, resume = false) {
    if (!key) throw Error('MOLIT_SERVICE_KEY가 필요합니다.');
    const valid = (s) => /^\d{4}(0[1-9]|1[012])$/.test(s);
    if (!valid(from) || !valid(to) || from > to) throw Error('수집 시작·종료 계약월을 YYYYMM 형식으로 지정하세요.');
    const districts = districtsFor(buildings);
    await mkdir(dir + '/sales', { recursive: true });
    const marker = dir + '/sales/pending.json';
    const saved = await readFile(marker, 'utf8').catch((error) => {
        if (error.code !== 'ENOENT') throw error;
    });
    const pending = saved && JSON.parse(saved);
    if (pending && (pending.from !== from || pending.to !== to))
        throw Error('중단된 계약월부터 수집을 완료하세요. ' + saved);
    const current = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
    const started = pending?.started ?? current;
    await writeFile(marker + '.tmp', JSON.stringify({ from, to, resume, started }));
    await rename(marker + '.tmp', marker);
    const completed = resume ? new Set(await readdir(dir + '/sales')) : null;
    for (
        let month = to;
        month >= from;
        month = month.endsWith('01') ? String(Number(month) - 89) : String(Number(month) - 1)
    ) {
        for (const region of districts) {
            const file = region + '-' + month + '.json';
            if (completed?.has(file)) continue;
            const path = dir + '/sales/' + file;
            const existing = await readFile(path, 'utf8').catch((error) => {
                if (error.code !== 'ENOENT') throw error;
            });
            if (existing && JSON.parse(existing).checked >= started) continue;
            const sales = await districtSales(key, region, month);
            await writeFile(path + '.tmp', JSON.stringify({ checked: current, sales }));
            await rename(path + '.tmp', path);
        }
        console.log('계약월 수집 완료', month);
    }
    await unlink(marker);
}

export function latestByArea(history) {
    const last = new Map();
    for (const { area, date } of history) {
        if (!last.has(area) || last.get(area) < date) last.set(area, date);
    }
    return history.filter(({ area, date }) => last.get(area) === date);
}

export function salesFileMonth(file, districts) {
    if (!districts.has(file.slice(0, 5))) return;
    return /^\d{5}-(\d{4}(?:0[1-9]|1[012]))\.json$/.exec(file)?.[1];
}

export async function historiesFor(dir, buildings) {
    const entries = await readdir(dir + '/sales').catch((error) => {
        if (error.code !== 'ENOENT') throw error;
        return [];
    });
    if (entries.includes('pending.json')) throw Error('중단된 실거래가 수집을 먼저 마쳐 주세요.');
    const expected = districtsFor(buildings);
    const files = entries.filter((file) => salesFileMonth(file, expected)).sort();
    const counts = new Map();
    let checked = '';
    const matcher = saleMatcher(buildings);
    const districts = new Set();
    for (const file of files) {
        const data = JSON.parse(await readFile(dir + '/sales/' + file, 'utf8'));
        const month = file.slice(6, 12);
        counts.set(month, (counts.get(month) ?? 0) + 1);
        districts.add(file.slice(0, 5));
        if (data.checked > checked) checked = data.checked;
        for (const sale of data.sales) matcher.add(sale);
    }
    const histories = matcher.histories();
    for (const history of histories.values()) {
        history.sort((a, b) => b.date.localeCompare(a.date) || a.area - b.area || a.price - b.price);
    }
    const sorted = [...counts.keys()].sort((a, b) => a.localeCompare(b));
    const partialMonths = sorted.filter((month) => counts.get(month) !== expected.size).length;
    const coverage = files.length
        ? { from: sorted[0], to: sorted.at(-1), months: counts.size, partialMonths, districts: districts.size, checked }
        : null;
    return { histories, coverage };
}
