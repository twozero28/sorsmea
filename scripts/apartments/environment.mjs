import iconv from 'iconv-lite';
import { createReadStream } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { parse } from 'csv-parse';

export async function* rows(stream, encoding = 'utf-8') {
    const input = stream.pipe(iconv.decodeStream(encoding === 'euc-kr' ? 'cp949' : encoding));
    stream.on('error', (error) => input.destroy(error));
    const parser = parse({ bom: true, skip_empty_lines: true, relax_column_count: false });
    input.on('error', (error) => parser.destroy(error));
    yield* input.pipe(parser);
}

const provinceAliases = { 강원도: '강원특별자치도', 전라북도: '전북특별자치도', 서울시: '서울특별시' };
function region(address) {
    const [province, city, ward = ''] = address.trim().split(/\s+/);
    const district =
        province === '세종특별자치시'
            ? ''
            : city?.endsWith('시') && ward.endsWith('구')
              ? city.slice(0, -1) + ward
              : city;
    return [provinceAliases[province] ?? province, district].join(' ').trim();
}

function roadKey(address, road) {
    const match = road.match(/(\S+(?:로|길|가))\s+(\d+(?:-\d+)?)(?=$|[\s,(])/);
    return match ? region(address) + ' ' + match[1] + ' ' + match[2] : null;
}

// 단지 원본의 필지고유번호는 부번이 0000인 경우가 있어 주소에서 본번·부번을 확인한다.
function parcelKey({ parcel, address }) {
    const lot = address.match(/\s(산)?(\d{1,4})(?:-(\d{1,4}))?$/);
    if (!lot || !/^\d{19}$/.test(parcel)) return null;
    const [, mountain, main, sub = '0'] = lot;
    const key = parcel.slice(0, 10) + (mountain ? '2' : '1') + main.padStart(4, '0') + sub.padStart(4, '0');
    if (parcel.slice(0, 15) !== key.slice(0, 15) || (!parcel.endsWith('0000') && parcel !== key)) return null;
    return key;
}

function point(x, y) {
    return x > 124 && x < 132 && y > 33 && y < 39 ? [+x, +y] : null;
}

export async function readBuildings(dir) {
    const buildings = [];
    const byRoad = new Map();
    for await (const row of rows(createReadStream(dir + '/reb.csv'), 'euc-kr')) {
        const [code, parcel, address, official, register, streetName, type, , , date, road] = row.map((v) => v.trim());
        if (type !== '1') continue;
        const name = official || register || streetName || road;
        const aliases = [...new Set([register, streetName].filter((value) => value && value !== name))];
        const building = {
            code,
            name,
            aliases,
            parcel,
            address,
            road,
            year: Number(date.slice(0, 4)) || null,
            location: null,
        };
        buildings.push(building);
        const key = roadKey(address, road);
        if (key) byRoad.set(key, byRoad.has(key) ? null : building);
    }
    const coordinates = new Map();
    for await (const [, address, x, y] of rows(createReadStream(dir + '/15156424.data'))) {
        const location = point(x, y);
        if (!location) continue;
        const key = roadKey(address, address);
        if (!byRoad.get(key)) continue;
        const old = coordinates.get(key);
        if (!old) coordinates.set(key, location);
        else if (distance(old, location) > 500) coordinates.set(key, []);
    }
    for (const [key, location] of coordinates) if (location.length) byRoad.get(key).location = location;
    return buildings;
}

// 0.01도 단위로 후보를 좁힌 뒤 위도를 반영해 1km 안의 직선거리를 비교한다.
function distance([x, y], [u, v]) {
    return Math.hypot((x - u) * 111320 * Math.cos((y * Math.PI) / 180), (y - v) * 111320);
}

class Nearby {
    cells = new Map();
    add(location, category) {
        if (!location) return;
        const key = Math.floor(location[0] * 100) * 10000 + Math.floor(location[1] * 100);
        let list = this.cells.get(key);
        if (!list) this.cells.set(key, (list = []));
        list.push([location, category]);
    }
    visit(location, range, callback) {
        const key = Math.floor(location[0] * 100) * 10000 + Math.floor(location[1] * 100);
        const width = Math.ceil(range / 850);
        for (let i = -width; i <= width; i++)
            for (let j = -width; j <= width; j++) {
                const list = this.cells.get(key + 10000 * i + j);
                if (!list) continue;
                for (const [other, category] of list) {
                    const meters = distance(location, other);
                    if (meters <= range) callback(meters, category);
                }
            }
    }
}

export async function surroundings(dir, buildings) {
    const parks = new Nearby(),
        stops = new Nearby(),
        shops = new Nearby();
    const districts = new Set();
    const header = JSON.parse(await readFile(dir + '/header.json', 'utf8'));
    let parkCount = 0;
    for (let i = 1; i <= Math.ceil(header.totalCount / 10000); i++) {
        const page = JSON.parse(await readFile(dir + '/park' + i + '.json', 'utf8'));
        parkCount += page.length;
        for (const p of page) {
            const name = p.PARK_NM.trim().replaceAll(/\s{2,}/g, '');
            const label = name.includes('공원') ? name : name + ' ' + p.PARK_SE;
            parks.add(point(p.LONGITUDE, p.LATITUDE), label);
        }
    }
    if (parkCount !== Number(header.totalCount)) throw Error('공원 자료가 불완전합니다.');
    const seenStops = new Set();
    for await (const [, name, y, x, , , , city] of rows(createReadStream(dir + '/15067528.data'), 'euc-kr')) {
        const location = point(x, y);
        if (!location) continue;
        districts.add(region(city));
        // 관할이 겹치는 노선은 같은 정류장이 관리기관마다 다른 번호로 수록된다.
        const key = location.join(',') + ':' + name.trim();
        if (seenStops.has(key)) continue;
        seenStops.add(key);
        stops.add(location);
    }

    const addresses = new Map();
    const parcels = new Map();
    for (const b of buildings) {
        const lot = parcelKey(b);
        if (lot) parcels.set(lot, parcels.has(lot) ? null : b);
        const key = roadKey(b.address, b.road);
        if (key) addresses.set(key, addresses.has(key) ? null : b);
    }
    // 전국 상가 원본은 압축을 풀면 1GB가 넘어 지역 파일을 차례로 읽는다.
    const archive = spawn('unzip', ['-p', dir + '/15083033.data', '*.csv'], { stdio: ['ignore', 'pipe', 'inherit'] });
    const closed = once(archive, 'close');
    const provinces = new Set();
    const groups = new Map();
    const parcelLocations = new Map();
    for await (const row of rows(archive.stdout)) {
        if (row[0] === '상가업소번호') continue;
        const location = point(row[37], row[38]);
        if (!location) continue;
        provinces.add(row[11]);
        const group = row[7];
        if (!groups.has(group)) {
            groups.set(group, {
                group: row[5],
                leisure: /스포츠|예술|문화|공연|박물관|영화|운동|여가/.test(row[4] + row[6] + row[8]),
                pub: /주점|술집/.test(row[6] + row[8]),
            });
        }
        shops.add(location, groups.get(group));
        const road = addresses.get(roadKey(row[31], row[31]));
        const parcel = parcels.get(row[19]);
        if (road && parcel && road !== parcel) continue;
        if (road && !road.location) road.location = location;
        else if (parcel && !parcel.location && !parcelLocations.has(parcel)) parcelLocations.set(parcel, location);
    }
    if ((await closed)[0] !== 0 || provinces.size < 16 || !parks.cells.size || !stops.cells.size || !shops.cells.size)
        throw Error('환경 원본 범위를 확인하세요.');
    for (const building of buildings) {
        // 모든 상가의 도로명을 대조한 뒤에도 좌표가 없는 단지에만 지번을 쓴다.
        building.location ??= parcelLocations.get(building) ?? null;
        const { location } = building;
        if (!location) {
            building.facts = Array(6).fill(null);
            continue;
        }
        let nearest = null,
            transit = 0,
            buzz = 0,
            leisure = 0,
            pubs = 0;
        const types = new Set();
        parks.visit(location, 2000, (d, name) => {
            if (nearest === null || d < nearest) {
                nearest = d;
                building.park = name;
            }
        });
        stops.visit(location, 600, () => transit++);
        shops.visit(location, 800, (d, category) => {
            if (d <= 350) buzz++;
            if (category.leisure) leisure++;
            if (category.pub && d <= 350) pubs++;
            types.add(category.group);
        });
        building.facts = [
            nearest === null ? null : Math.round(nearest),
            transit || districts.has(region(building.address)) ? transit : null,
            buzz,
            types.size,
            leisure,
            pubs,
        ];
    }
}
