import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import iconv from 'iconv-lite';
import { coversNation, districtsFor } from '../scripts/apartments/districts.mjs';
import { readBuildings, surroundings } from '../scripts/apartments/environment.mjs';

async function directory(t) {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-environment-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    return dir;
}

void test('단지 표시명과 별도로 건축물대장과 도로명 별칭을 중복 없이 유지한다', async (t) => {
    const dir = await directory(t);
    const source = [
        'A,1144010800106600000,서울특별시 마포구 대흥동 660,마포태영,대흥동태영아파트,대흥동태영아파트,1,14,1424,1999-11-20,독막로 266',
        'B,1144010800106610000,서울특별시 마포구 대흥동 661,,여름,한여름,1,1,100,2001-01-01,독막로 267',
    ];
    await writeFile(join(dir, 'reb.csv'), iconv.encode(source.join('\n'), 'cp949'));
    await writeFile(join(dir, '15156424.data'), '');
    const buildings = await readBuildings(dir);
    assert.deepEqual(
        buildings.map(({ name, aliases }) => [name, aliases]),
        [
            ['마포태영', ['대흥동태영아파트']],
            ['여름', ['한여름']],
        ],
    );
});

function shop(parcel, road, x, province = '44') {
    const fields = Array(39).fill('');
    fields[11] = province;
    fields[19] = parcel;
    fields[31] = '충청남도 아산시 ' + road;
    fields[37] = x;
    fields[38] = 36.77;
    return fields.join(',');
}

async function environment(t, stores) {
    const dir = await directory(t);
    await writeFile(join(dir, 'header.json'), JSON.stringify({ totalCount: 1 }));
    await writeFile(join(dir, 'park1.json'), JSON.stringify([{ PARK_NM: '숲공원', LATITUDE: 36.77, LONGITUDE: 127 }]));
    const stops = [
        'A,터미널,36.77,127,,,,충청남도 아산시',
        'B,터미널,36.770,127.000,,,,충청남도 천안시',
        'C,터미널,36.771,127,,,,충청남도 아산시',
        'D,시장,36.77,127,,,,충청남도 아산시',
    ];
    await writeFile(join(dir, '15067528.data'), iconv.encode(stops.join('\n'), 'cp949'));
    const remote = Array.from({ length: 17 }, (_, i) => shop('', '다른길 1', 129, String(11 + i)));
    await writeFile(join(dir, 'shops.csv'), [...remote, ...stores].join('\n'));
    const archive = execFileSync('zip', ['-q', '-', 'shops.csv'], { cwd: dir });
    await writeFile(join(dir, '15083033.data'), archive);
    return dir;
}

const apartment = {
    parcel: '4420010100106170000',
    address: '충청남도 아산시 온천동 617-1',
    road: '어의정로 41',
    location: null,
};

void test('상가 위치를 지정할 때 본번만 같은 필지를 제외하고 실제 부번과 중복 후보를 확인한다', async (t) => {
    const dir = await environment(t, [
        shop('4420010100106170000', '다른길 5', 126.99),
        shop('4420010100106170001', '새길 5', 127),
    ]);
    const exact = { ...apartment };
    const missing = { ...apartment, address: '충청남도 아산시 온천동 617-2' };
    await surroundings(dir, [exact, missing]);
    assert.deepEqual(exact.location, [127, 36.77]);
    assert.equal(missing.location, null);
    assert.deepEqual(missing.facts, Array(6).fill(null));
    const ambiguous = [{ ...apartment }, { ...apartment }];
    await surroundings(dir, ambiguous);
    assert.ok(ambiguous.every((b) => b.location === null));
});

void test('승강기 좌표, 도로명, 지번 순으로 위치를 정하고 같은 이름과 좌표의 정류장만 합친다', async (t) => {
    const dir = await environment(t, [shop('4420010100106170001', '새길 5', 126.99), shop('', '어의정로 41', 127)]);
    const building = { ...apartment };
    await surroundings(dir, [building]);
    assert.deepEqual(building.location, [127, 36.77]);
    assert.equal(building.facts[1], 3);
    const withLift = { ...apartment, location: [127.01, 36.77] };
    await surroundings(dir, [withLift]);
    assert.deepEqual(withLift.location, [127.01, 36.77]);
});

void test('미정차 지점은 제외하고 다른 동네의 정류장만 확인된 경우 교통 자료를 미확인으로 둔다', async (t) => {
    const dir = await environment(t, []);
    const stops = [
        'A,고가도로(미정차),36.77,127,,,,충청남도 아산시,경기BIS',
        'B,교차로(미 정차),36.77,127,,,,충청남도 아산시,경기BIS',
        'C,,36.77,127,,,,충청남도 아산시,경기BIS',
        'D,시외버스터미널,36.77,127.1,,,,충청남도 아산시,경기BIS',
        'E,터미널사거리(미정차),36.77,127.1,,,,충청남도 아산시,경기BIS',
    ];
    await writeFile(join(dir, '15067528.data'), iconv.encode(stops.join('\n'), 'cp949'));
    const unknown = { ...apartment, location: [127, 36.77] };
    const terminal = { ...apartment, location: [127.1, 36.77] };
    await surroundings(dir, [unknown, terminal]);
    assert.equal(unknown.facts[1], null);
    assert.equal(terminal.facts[1], 1);
});

void test('통합 전후의 전국 범위를 인정하되 시도가 빠진 원본은 거부한다', () => {
    const regions = new Set([
        '서울특별시',
        '부산광역시',
        '대구광역시',
        '인천광역시',
        '대전광역시',
        '울산광역시',
        '세종특별자치시',
        '경기도',
        '강원특별자치도',
        '충청북도',
        '충청남도',
        '전북특별자치도',
        '경상북도',
        '경상남도',
        '제주특별자치도',
    ]);
    assert.equal(coversNation(new Set([...regions, '전남광주통합특별시'])), true);
    assert.equal(coversNation(new Set([...regions, '광주광역시', '전라남도'])), true);
    assert.equal(coversNation(new Set([...regions, '광주광역시'])), false);
    assert.deepEqual(
        [...districtsFor(['28110', '28140', '41590', '46110', '12110'].map((parcel) => ({ parcel })))],
        ['28125', '28155', '41591', '41593', '41595', '41597', '12110'],
    );
});
