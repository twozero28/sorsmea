import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

async function ranking(api, filters = {}) {
    const preferences = Array(6).fill({ target: 80, weight: 55, tolerance: 10 });
    const response = await fetch(new URL('ranking', api), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ model: 1, preferences, page: 1, ...filters }),
        signal: AbortSignal.timeout(30000),
    });
    if (response.status === 503 || (filters.revision && response.status === 409)) {
        await response.body?.cancel();
        return null;
    }
    assert.equal(response.status, 200, '전국 순위 조회 실패');
    return response.json();
}

export async function checkApartments(origin, { allowUnpriced = false } = {}) {
    const api = new URL('/api/apartments/', origin);
    const nationwide = await ranking(api);
    if (!nationwide) return false;
    const { revision, ranked, items, sources } = nationwide;
    assert.ok(Number.isSafeInteger(revision) && revision > 0 && ranked > 0, '전국 순위 자료가 없습니다.');
    assert.ok(Array.isArray(items) && items[0]?.rank === 1, '전국 1위 단지 정보가 없습니다.');
    assert.ok(Number.isSafeInteger(sources?.priced) && sources.priced >= 0, '매매 연결 단지 수가 없습니다.');

    // 첫 환경 자료가 매매보다 먼저 발행되므로 운영에서는 거래 연결까지 기다린다.
    if (sources.priced === 0) {
        if (!allowUnpriced || sources.sales != null) return false;
        console.log(
            `전국 ${ranked}개 단지 순위 확인 완료 (버전 ${revision}). 매매 자료가 없어 거래 검사를 생략합니다.`,
        );
        return true;
    }

    // 전국 상위 단지에 거래가 없더라도 같은 버전에서 실제 매매 표본을 찾는다.
    const priced = await ranking(api, { revision, min_price: 1 });
    if (!priced) return false;
    assert.equal(priced.revision, revision, '가격 필터 결과의 자료 버전이 다릅니다.');
    const sample = priced.items?.[0];
    const latest = sample?.latest?.[0];
    assert.ok(sample?.code && Array.isArray(sample.latest) && latest, '가격 필터에 맞는 매매 단지가 없습니다.');
    assert.ok(
        Number.isSafeInteger(latest.price) &&
            latest.price > 0 &&
            Number.isFinite(latest.area) &&
            latest.area > 0 &&
            /^\d{4}-\d{2}-\d{2}$/.test(latest.date),
        '최신 매매 정보가 잘못되었습니다.',
    );
    const history = await fetch(new URL(`${revision}/${encodeURIComponent(sample.code)}/sales`, api), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
    });
    if (history.status === 409) {
        await history.body?.cancel();
        return false;
    }
    assert.equal(history.status, 200, '매매 내역 조회 실패');
    const sales = await history.json();
    assert.ok(Array.isArray(sales) && sales.length > 0, '매매 내역이 비어 있거나 형식이 잘못되었습니다.');
    assert.deepEqual(sales[0], latest, '최신 매매 내역이 일치하지 않습니다.');
    console.log(`전국 ${ranked}개 단지 순위 및 ${sample.rank}위 단지의 매매 내역 확인 완료 (버전 ${revision})`);
    return true;
}

if (import.meta.main) {
    const deadline = Date.now() + 15 * 60 * 1000;
    const allowUnpriced = process.argv[3] === '--allow-unpriced';
    while (!(await checkApartments(process.argv[2], { allowUnpriced }))) {
        if (Date.now() >= deadline)
            throw Error('15분간 아파트 순위와 매매 자료를 확인하지 못했습니다. 수집 로그를 확인하세요.');
        console.log('아파트 순위와 매매 자료 준비 중. 30초 뒤 다시 확인합니다.');
        await sleep(30000);
    }
}
