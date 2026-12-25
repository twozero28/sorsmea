import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkApartments } from '../deploy/check-apartments.mjs';

const origin = 'https://example.test/';
const sale = { area: 59, date: '2026-08-10', price: 30000 };
const first = { code: 'A', rank: 1, latest: [] };
const second = { code: 'B', rank: 2, latest: [sale] };

void test('운영 확인은 첫 자료 대기 후 같은 버전의 실제 매매 내역을 대조한다', async (t) => {
    let ready = false;
    const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (url.pathname === '/api/apartments/ranking') {
            assert.equal(options.method, 'POST');
            assert.equal(JSON.parse(options.body).preferences.length, 6);
            if (!ready) return new Response(null, { status: 503 });
            return Response.json({ revision: 17, ranked: 2, items: [first, second] });
        }
        assert.equal(url.pathname, '/api/apartments/17/B/sales');
        return Response.json([sale]);
    });
    assert.equal(await checkApartments(origin), false);
    ready = true;
    assert.equal(await checkApartments(origin), true);
    assert.equal(request.mock.callCount(), 3);
});

void test('운영 확인은 빈 순위와 누락된 매매 내역을 실패로 처리하고 키 없는 설치를 허용한다', async (t) => {
    const items = [];
    t.mock.method(globalThis, 'fetch', async (url) => {
        if (url.pathname.endsWith('/sales')) return Response.json([]);
        return Response.json({ revision: 17, ranked: 2, items });
    });
    await assert.rejects(checkApartments(origin), /전국 1위/);
    items.push(first, second);
    await assert.rejects(checkApartments(origin), /최신 매매/);
    items.pop();
    assert.equal(await checkApartments(origin), true);
});
