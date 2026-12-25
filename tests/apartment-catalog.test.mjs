import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { latestSources, openCatalog, updateCatalog } from '../scripts/apartments/publish.mjs';
import { planUpdate, scheduledUpdate, syncSales } from '../scripts/apartments/schedule.mjs';

void test('한국 시간 분기 경계와 연말을 기준으로 갱신할 자료를 정한다', () => {
    const previous = { environment: { downloaded: '2026-12-05T00:00:00Z' } };
    const before = new Date('2026-12-31T14:59:59Z');
    const after = new Date('2026-12-31T15:00:00Z');
    assert.deepEqual(planUpdate(previous, before, false), { refresh: false, sales: null });
    assert.deepEqual(planUpdate(previous, after, false), { refresh: true, sales: null });
    assert.deepEqual(planUpdate(previous, after, true), {
        refresh: true,
        sales: { from: '202611', to: '202701' },
    });
    assert.equal(planUpdate(undefined, before, false).refresh, true);
    assert.equal(planUpdate(previous, new Date('2027-02-05T00:00:00Z'), false).refresh, true);
    assert.equal(planUpdate(previous, before, true).sales.from, '202610');
});

void test('중단 뒤 복귀하면 빠진 계약월과 첫 누락 회차의 정정 기간도 다시 확인한다', () => {
    const previous = { sales: { to: '202701' } };
    const window = (date) => planUpdate(previous, new Date(date), true).sales;
    assert.deepEqual(window('2027-01-05'), { from: '202611', to: '202701' });
    assert.deepEqual(window('2027-02-05'), { from: '202612', to: '202702' });
    assert.deepEqual(window('2027-04-20'), { from: '202612', to: '202704' });
    assert.deepEqual(window('2028-05-05'), { from: '202612', to: '202805' });
});

function scheduledCatalog(t) {
    const dir = mkdtempSync(join(tmpdir(), 'sorsmea-first-'));
    const db = openCatalog(':memory:');
    t.after(() => {
        db.close();
        rmSync(dir, { recursive: true, force: true });
    });
    const regions = [
        '서울특별시',
        '부산광역시',
        '대구광역시',
        '인천광역시',
        '광주광역시',
        '대전광역시',
        '울산광역시',
        '세종특별자치시',
        '경기도',
        '충청북도',
        '충청남도',
        '전라남도',
        '경상북도',
        '경상남도',
        '제주특별자치도',
        '강원특별자치도',
        '전북특별자치도',
    ];
    const buildings = Array.from({ length: 30000 }, (_, index) => ({
        code: String(index),
        parcel: '1111010100100090002',
        address: `${regions[index % regions.length]} 가동 ${index}`,
        name: '봄',
        location: [127, 37],
    }));
    return { dir, db, buildings };
}

void test('최초 매매 수집이 실패해도 환경 추천을 제공하고 키 없이 다음 분기까지 갱신한다', async (t) => {
    const { dir, db, buildings } = scheduledCatalog(t);
    let now = new Date('2027-01-05');
    let downloads = 0;
    const run = (key) =>
        scheduledUpdate(
            db,
            dir,
            key,
            (refresh) => {
                if (refresh) downloads++;
                return { environment: { downloaded: now.toISOString() }, buildings };
            },
            now,
        );
    t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));

    await assert.rejects(run('test'), /503/);
    assert.equal(latestSources(db).priced, 0);
    assert.equal(db.prepare('SELECT count(*) AS count FROM apartment_buildings').get().count, buildings.length);
    await assert.rejects(run('test'), /503/);
    assert.equal(downloads, 1);
    assert.equal(await run(), undefined);

    now = new Date('2027-04-05');
    const next = await run();
    assert.equal(next.environment.downloaded, now.toISOString());
    assert.equal(next.sales, null);
    assert.equal(downloads, 2);
});

function emptySales() {
    return new Response(
        '<response><header><resultCode>000</resultCode></header><body><totalCount>0</totalCount></body></response>',
    );
}

void test('첫 매매 수집 실패 후 장기 중단되어도 이전 작업과 새 기간 사이에 빈 계약월을 남기지 않는다', async (t) => {
    const { dir, db, buildings } = scheduledCatalog(t);
    const run = (date) =>
        scheduledUpdate(db, dir, 'test', () => ({ environment: { downloaded: date }, buildings }), new Date(date));
    const months = [];
    let offline = true;
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (offline) return new Response('', { status: 503 });
        months.push(new URL(url).searchParams.get('DEAL_YMD'));
        return emptySales();
    });
    await assert.rejects(run('2027-03-05'), /503/);
    offline = false;
    const { sales } = await run('2027-09-05');
    assert.deepEqual(
        months.sort((a, b) => a.localeCompare(b)),
        Array.from({ length: 9 }, (_, i) => String(202701 + i)),
    );
    assert.equal(sales.months, 9);
    assert.equal(sales.partialMonths, 0);
});

void test('수집이 중단된 채 키가 없어지면 공개한 거래만 유지하고 환경을 갱신한다', async (t) => {
    const { dir, db, buildings } = scheduledCatalog(t);
    const sale = { date: '2027-03-01', price: 42000, area: 84 };
    const published = { from: '202703', to: '202703', months: 1, districts: 1, checked: '2027-03-05' };
    await updateCatalog(db, () => ({
        sources: {
            environment: { downloaded: '2027-03-05' },
            total: buildings.length,
            located: buildings.length,
            priced: 1,
            sales: published,
        },
        buildings,
        histories: new Map([['0', [sale]]]),
    }));
    const folder = join(dir, 'sales');
    mkdirSync(folder);
    const pending = JSON.stringify({ from: '202702', to: '202704', resume: false });
    writeFileSync(join(folder, 'pending.json'), pending);
    writeFileSync(join(folder, '11110-202703.json'), JSON.stringify({ checked: '2027-04-05', sales: [] }));

    const now = new Date('2027-07-05');
    buildings[0].park = '새 공원';
    const next = await scheduledUpdate(
        db,
        dir,
        undefined,
        () => ({ environment: { downloaded: now.toISOString() }, buildings }),
        now,
    );
    assert.deepEqual(next.sales, published);
    assert.equal(next.priced, 1);
    const row = db
        .prepare("SELECT summary, history FROM apartment_buildings WHERE code='0' ORDER BY revision DESC LIMIT 1")
        .get();
    assert.equal(JSON.parse(row.summary).park, '새 공원');
    assert.deepEqual(JSON.parse(row.summary).latest, [sale]);
    assert.deepEqual(JSON.parse(row.history), [sale]);
    assert.equal(readFileSync(join(folder, 'pending.json'), 'utf8'), pending);
});

void test('초기 수집 재개와 정정 기간이 같아도 이전 회차의 파일은 다시 확인한다', async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'sorsmea-correction-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = join(dir, 'sales');
    mkdirSync(path);
    const range = { from: '202307', to: '202309' };
    writeFileSync(join(path, 'pending.json'), JSON.stringify({ ...range, resume: true }));
    for (const month of ['202307', '202308']) {
        writeFileSync(join(path, '11110-' + month + '.json'), JSON.stringify({ checked: '2023-08-01', sales: [] }));
    }
    const months = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        months.push(new URL(url).searchParams.get('DEAL_YMD'));
        return emptySales();
    });
    await syncSales(dir, [{ parcel: '1111010100100090002' }], 'test', range);
    assert.deepEqual(months, ['202309', '202308', '202307']);
});

void test('초기 수집을 재개할 때는 이미 받은 지역을 재사용하고 최근 계약월은 정정한다', async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'sorsmea-resume-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const path = join(dir, 'sales');
    mkdirSync(path);
    const old = JSON.stringify({ checked: '2020-01-01', sales: [] });
    writeFileSync(join(path, '11110-202306.json'), old);
    writeFileSync(join(path, '11110-202307.json'), old);
    writeFileSync(join(path, '11110-202309.json'), old);
    writeFileSync(join(path, '11110-202312.json'), old);
    writeFileSync(join(path, 'pending.json'), JSON.stringify({ from: '202306', to: '202309', resume: true }));
    const months = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        months.push(new URL(url).searchParams.get('DEAL_YMD'));
        return emptySales();
    });
    await syncSales(dir, [{ parcel: '1111010100100090002' }], 'test', { from: '202307', to: '202312' });
    assert.deepEqual(months, ['202308', '202312', '202311', '202310', '202309', '202307']);
});

void test('갱신 중에도 이전 순위를 제공하고 실패한 버전은 공개하지 않는다', async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'sorsmea-catalog-'));
    const path = join(dir, 'apt.sqlite');
    const writer = openCatalog(path);
    const reader = openCatalog(path);
    t.after(() => {
        reader.close();
        writer.close();
        rmSync(dir, { recursive: true, force: true });
    });
    const first = { date: '2022-01-01', area: 84, price: 40000 };
    const last = { ...first, date: '2023-01-01', price: 50000 };
    const data = (label) => ({
        sources: { total: 2, located: 2, priced: 1, label },
        buildings: [{ code: 'A' }, { code: 'B' }],
        histories: new Map([['A', [last, first]]]),
    });
    await updateCatalog(writer, () => data('봄'));
    await assert.rejects(
        updateCatalog(writer, () => {
            const bad = data('여름');
            bad.buildings[1].code = 'A';
            return bad;
        }),
        /UNIQUE/,
    );
    await assert.rejects(
        updateCatalog(writer, () => {
            const bad = data('여름');
            bad.sources.priced = 0;
            return bad;
        }),
        /5%/,
    );
    await updateCatalog(writer, () => {
        assert.equal(latestSources(reader).label, '봄');
        assert.throws(() => reader.exec('BEGIN IMMEDIATE'), /locked/);
        return data('가을');
    });
    await updateCatalog(writer, () => data('겨울'));
    await updateCatalog(writer, () => undefined);
    assert.equal(latestSources(reader).label, '겨울');
    const rows = reader
        .prepare(
            "SELECT sources,summary,history FROM apartment_buildings JOIN apartment_catalogs USING (revision) WHERE code='A' ORDER BY revision",
        )
        .all();
    assert.deepEqual(
        rows.map((row) => JSON.parse(row.sources).label),
        ['가을', '겨울'],
    );
    assert.deepEqual(JSON.parse(rows[1].summary).latest, [last]);
    assert.deepEqual(JSON.parse(rows[1].history), [last, first]);
    assert.equal(reader.prepare('SELECT count(*) AS count FROM apartment_buildings').get().count, 4);
});
