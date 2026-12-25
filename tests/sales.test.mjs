import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { collect, historiesFor, linkSales, latestByArea, parseSales } from '../scripts/apartments/sales.mjs';
import { fillMissingSales, syncSales } from '../scripts/apartments/schedule.mjs';

const homes = [{ code: 'A', name: '봄 아파트', address: '가동 9-2', parcel: '1111010100100090002' }];
function xml(...values) {
    const items = values
        .map(
            ([price, area, day, cancel = '']) => `<item><sggCd>11110</sggCd><umdCd>10100</umdCd><jibun>9-2</jibun>
        <aptSeq>11110-1</aptSeq><aptNm>봄</aptNm><dealYear>2023</dealYear><dealMonth>9</dealMonth><dealDay>${day}</dealDay>
        <cdealType>${cancel}</cdealType><dealAmount>${price}</dealAmount><excluUseAr>${area}</excluUseAr></item>`,
        )
        .join('');
    return `<response><header><resultCode>000</resultCode></header><body><items>${items}</items><totalCount>${values.length}</totalCount></body></response>`;
}

void test('같은 날 같은 면적의 거래를 보존하고 해제 및 이전 계약을 제외한다', () => {
    const source = xml(
        ['42,000', 59, 1],
        ['49,000', 84, 1],
        ['54,000', 84, 2],
        ['54,100', 84, 2],
        ['57,000', 84, 3, 'O'],
    );
    const { sales, count } = parseSales(source, '11110', '202309');
    assert.equal(count, 5);
    const history = linkSales(homes, sales).get('A');
    assert.equal(history.length, 4);
    assert.deepEqual(
        latestByArea(history).map((s) => s.price),
        [42000, 54000, 54100],
    );
    assert.equal(linkSales([...homes, { ...homes[0], code: 'B' }], sales).size, 0);
    assert.equal(linkSales([{ ...homes[0], address: '나동 11' }], sales).size, 0);
    assert.throws(() => parseSales(source, '11111', '202309'));
    assert.throws(() => parseSales('<response/>', '11110', '202309'));
});

void test('페이지가 중복되면 기존 파일을 보존하고 올바른 두 페이지를 받았을 때만 반영한다', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-pages-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const file = join(dir, 'sales', '11110-202309.json');
    const previous = JSON.stringify({ checked: '2023-09-01', sales: [] });
    await mkdir(join(dir, 'sales'));
    await writeFile(file, previous);
    let repeat = true;
    t.mock.method(globalThis, 'fetch', async (url) => {
        const page = repeat ? 1 : Number(new URL(url).searchParams.get('pageNo'));
        return new Response(
            xml(['42,000', 59, page]).replace(
                '<totalCount>1</totalCount>',
                `<pageNo>${page}</pageNo><totalCount>2</totalCount>`,
            ),
        );
    });
    const run = () => collect(dir, homes, 'test', '202309', '202309');
    await assert.rejects(run(), /페이지 번호/);
    assert.equal(await readFile(file, 'utf8'), previous);
    await assert.rejects(historiesFor(dir, homes), /중단/);
    repeat = false;
    await run();
    const { histories } = await historiesFor(dir, homes);
    assert.deepEqual(
        histories.get('A').map(({ date }) => date),
        ['2023-09-02', '2023-09-01'],
    );
});

void test('수집 중단 후 완료 지역은 재사용하고 남은 지역의 정정 결과를 다시 연결한다', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const buildings = [...homes, { ...homes[0], code: 'B', parcel: '1114010100100090002' }];
    const calls = [];
    let fail = true;
    t.mock.method(globalThis, 'fetch', async (url) => {
        const region = new URL(url).searchParams.get('LAWD_CD');
        calls.push(region);
        if (region === '11140' && fail) return new Response('', { status: 503 });
        return new Response(xml(['49,000', 84, 1, 'O'], ['52,000', 84, 2]).replaceAll('11110', region));
    });
    const run = () => collect(dir, buildings, 'test', '202309', '202309', true);
    await assert.rejects(run, /503/);
    await assert.rejects(historiesFor(dir, buildings), /중단/);
    fail = false;
    await run();
    await run();
    assert.deepEqual(calls, ['11110', '11140', '11140']);
    const { histories: history, coverage } = await historiesFor(dir, buildings);
    assert.equal(coverage.months, 1);
    assert.equal(history.size, 2);
    assert.deepEqual(history.get('B'), [{ date: '2023-09-02', price: 52000, area: 84 }]);
});

void test('월별 작업은 이전에 중단된 계약월을 복구하고 새 기간까지 수집한다', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        const month = new URL(url).searchParams.get('DEAL_YMD');
        calls.push(month);
        if (calls.length === 1) return new Response('', { status: 503 });
        const data = xml(['51,000', 84, 1]).replace('<dealMonth>9', '<dealMonth>' + Number(month.slice(4)));
        return new Response(data);
    });

    await assert.rejects(collect(dir, homes, 'test', '202309', '202309'), /503/);
    await syncSales(dir, homes, 'test', { from: '202310', to: '202312' });
    assert.deepEqual(calls, ['202309', '202309', '202312', '202311', '202310']);
    const { coverage, histories } = await historiesFor(dir, homes);
    assert.equal(coverage.months, 4);
    assert.equal(histories.get('A')[0].date, '2023-12-01');
});

void test('다른 구의 동일 식별자 거래는 지번과 단지명이 확인될 때만 합친다', () => {
    const complex = {
        code: 'A',
        parcel: '2647010100100010000',
        address: '부산광역시 연제구 거제동 1528',
        name: '하늘채',
        aliases: ['아시아드코오롱하늘채'],
    };
    const original = {
        seq: '26470-1566',
        name: '아시아드코오롱하늘채',
        address: '2647010100:1528',
        date: '2026-05-05',
        price: 98500,
        area: 84.5705,
    };
    const newer = { ...original, address: '2626010100:1528', date: '2026-08-30', price: 86500 };
    for (const sales of [
        [newer, original],
        [original, newer],
    ]) {
        const history = linkSales(
            [complex],
            [...sales, { ...newer, name: '다른단지' }, { ...newer, address: '2626010100:1529' }],
        ).get('A');
        assert.equal(history.length, 2);
        assert.deepEqual(latestByArea(history), [{ date: '2026-08-30', area: 84.5705, price: 86500 }]);
    }
    const other = { ...complex, code: 'B', parcel: '2626010100100010000' };
    assert.equal(linkSales([complex, other], [newer, original]).size, 0);
    assert.equal(linkSales([complex, { ...complex, code: 'C' }], [original]).size, 0);
});

void test('개편 시군구는 현재 코드로 수집하고 법정동 이름과 지번·별칭을 검증한다', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-renamed-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const buildings = [
        {
            ...homes[0],
            parcel: '2917011100100090002',
            address: '광주광역시 북구 삼각동 9-2',
            name: '정식명',
            aliases: ['봄'],
        },
    ];
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        const region = new URL(url).searchParams.get('LAWD_CD');
        calls.push(region);
        return new Response(
            xml(['49,000', 59, 3]).replaceAll('11110', region).replace('<jibun>', '<umdNm>삼각동</umdNm><jibun>'),
        );
    });
    await collect(dir, buildings, 'test', '202309', '202309');
    assert.deepEqual(calls, ['12300']);
    const { histories, coverage } = await historiesFor(dir, buildings);
    assert.deepEqual(histories.get('A'), [{ date: '2023-09-03', area: 59, price: 49000 }]);
    assert.equal(coverage.partialMonths, 0);
    const wrong = await historiesFor(dir, [{ ...buildings[0], address: '광주광역시 북구 일곡동 9-2' }]);
    assert.equal(wrong.histories.size, 0);
});

void test('행정구역 개편 후에는 과거 자료의 빠진 지역과 비어 있는 계약월만 보충한다', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'sorsmea-gap-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const calls = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        const q = new URL(url).searchParams;
        const code = q.get('LAWD_CD');
        calls.push([code, q.get('DEAL_YMD')]);
        return new Response(xml());
    });
    await collect(dir, homes, 'test', '202312', '202312');
    const buildings = [...homes, { ...homes[0], code: 'B', parcel: '2917010100100090002' }];
    assert.equal((await historiesFor(dir, buildings)).coverage.partialMonths, 1);
    await fillMissingSales(dir, buildings, 'test', '202312', '202401');
    await fillMissingSales(dir, buildings, 'test', '202312', '202401');
    assert.deepEqual(calls, [
        ['11110', '202312'],
        ['11110', '202401'],
        ['12300', '202401'],
        ['12300', '202312'],
    ]);
    assert.equal((await historiesFor(dir, buildings)).coverage.partialMonths, 0);
});
