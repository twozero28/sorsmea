import { formerLocalityCode, saleDistricts } from './districts.mjs';

const canonical = (name) => name.normalize('NFKC').replaceAll(/아파트|[\s()·-]/g, '');
const localName = (text) => text.replaceAll(/\s/g, '');
const xmlCharacters = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

// 기존 수집 파일에도 XML 표기가 남아 있다. 원본 거래명에서 기본 문자만 한 번 복원한다.
function saleName(name) {
    if (!name.includes('&')) return name;
    return name.replace(/&(amp|lt|gt|quot|apos);/g, (_, entity) => xmlCharacters[entity]);
}

function addCandidate(index, key, building) {
    if (!index.has(key)) index.set(key, building);
    else if (index.get(key) !== building) index.set(key, null);
}

function buildingIndex(buildings) {
    const exact = new Map();
    const changed = new Map();
    for (const building of buildings) {
        const { parcel, name, address, aliases = [] } = building;
        const parts = address.trim().split(/\s+/);
        const lot = parts.pop();
        const district = parcel.slice(0, 5);
        const locality = localName(parts.slice(2).join(''));
        for (const label of new Set([name, ...aliases].map(canonical).filter(Boolean))) {
            const suffix = ':' + lot + ':' + label;
            addCandidate(exact, parcel.slice(0, 10) + suffix, building);
            // 분구 후 새 법정동 번호를 이전 번호로 해석하지 않는다.
            for (const current of saleDistricts(district)) {
                if (current !== district && locality)
                    addCandidate(changed, current + ':' + locality + suffix, building);
            }
        }
    }
    return { exact, changed };
}

// 전국에서 같은 거래 식별자를 먼저 대조한다. 원본 전체 대신 단지별 가격 이력만 유지한다.
export function saleMatcher(buildings) {
    const { exact, changed } = buildingIndex(buildings);
    const sequences = new Map();
    function add(sale) {
        const { seq, address, name, locality, date, area, price } = sale;
        const district = address.slice(0, 5);
        const identity = address.slice(10) + ':' + canonical(saleName(name));
        const code = address.slice(0, 10);
        let building = exact.get(code + identity);
        if (building === undefined && locality) {
            const town = localName(locality);
            const former = formerLocalityCode(code, town);
            building = former ? exact.get(former + identity) : changed.get(district + ':' + town + identity);
        }
        if (building === null) return;

        let group = sequences.get(seq);
        if (!group) {
            group = { building: undefined, confirmed: new Set(), sales: [], unmatched: new Map() };
            sequences.set(seq, group);
        }
        const entry = { date, area, price };
        if (building) {
            if (group.building === undefined) group.building = building;
            else if (group.building !== building) group.building = null;
            group.confirmed.add(identity);
            group.sales.push(entry);
        } else if (!seq.startsWith(district + '-') && !saleDistricts(seq.slice(0, 5)).includes(district)) {
            // 개편 전후의 같은 관할은 제외하고 실제 경계를 넘은 신고만 같은 지번·명칭으로 보완한다.
            if (!group.unmatched.has(identity)) group.unmatched.set(identity, []);
            group.unmatched.get(identity).push(entry);
        }
    }
    function histories() {
        const results = new Map();
        for (const { building, confirmed, sales, unmatched } of sequences.values()) {
            if (!building) continue;
            if (!results.has(building.code)) results.set(building.code, []);
            const history = results.get(building.code);
            for (const sale of sales) history.push(sale);
            for (const identity of confirmed) {
                for (const sale of unmatched.get(identity) ?? []) history.push(sale);
            }
        }
        return results;
    }
    return { add, histories };
}

export function linkSales(buildings, sales) {
    const matcher = saleMatcher(buildings);
    for (const sale of sales) matcher.add(sale);
    return matcher.histories();
}
