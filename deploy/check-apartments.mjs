import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';

// 첫 카탈로그가 발행되기 전에는 정상적인 요청에도 순위 API가 503을 반환한다.
export async function checkApartments(origin) {
    const api = new URL('/api/apartments/', origin);
    const preferences = Array(6).fill({ target: 80, weight: 55, tolerance: 10 });
    const ranking = await fetch(new URL('ranking', api), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ model: 1, preferences, page: 1 }),
        signal: AbortSignal.timeout(30000),
    });
    if (ranking.status === 503) {
        await ranking.body?.cancel();
        return false;
    }
    assert.equal(ranking.status, 200, '전국 순위 조회 실패');
    const { revision, ranked, items } = await ranking.json();
    assert.ok(Number.isSafeInteger(revision) && revision > 0 && ranked > 0, '전국 순위 자료가 없습니다.');
    assert.ok(Array.isArray(items) && items[0]?.rank === 1, '전국 1위 단지 정보가 없습니다.');

    const sample = items.find((item) => item.latest?.length) ?? items[0];
    assert.ok(sample.code && Array.isArray(sample.latest), '단지 정보 형식이 잘못되었습니다.');
    const history = await fetch(new URL(`${revision}/${encodeURIComponent(sample.code)}/sales`, api), {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(30000),
    });
    assert.equal(history.status, 200, '매매 내역 조회 실패');
    const sales = await history.json();
    assert.ok(Array.isArray(sales), '매매 내역 형식이 잘못되었습니다.');
    assert.deepEqual(sales[0], sample.latest[0], '최신 매매 내역이 일치하지 않습니다.');
    console.log(`전국 ${ranked}개 단지 순위 및 ${sample.rank}위 단지의 매매 내역 확인 완료 (버전 ${revision})`);
    return true;
}

if (import.meta.main) {
    const deadline = Date.now() + 15 * 60 * 1000;
    while (!(await checkApartments(process.argv[2]))) {
        if (Date.now() >= deadline) throw Error('15분간 아파트 자료를 확인하지 못했습니다. 수집 로그를 확인하세요.');
        console.log('아파트 자료 준비 중. 30초 뒤 다시 확인합니다.');
        await sleep(30000);
    }
}
