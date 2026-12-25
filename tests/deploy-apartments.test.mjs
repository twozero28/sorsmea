import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkApartments } from '../deploy/check-apartments.mjs';

const origin = 'https://example.test/';
const sale = { area: 59, date: '2026-08-10', price: 30000 };
const first = { code: 'A', rank: 1, latest: [] };
const nationwide = { revision: 17, ranked: 200, sources: { priced: 1 }, items: [first] };
const priced = { revision: 17, items: [{ code: 'B', rank: 47, latest: [sale] }] };

void test('운영 검사는 전국 첫 페이지에 거래가 없어도 같은 버전의 가격 필터로 단지를 찾아 매매 내역을 대조한다', async (t) => {
    const request = t.mock.method(globalThis, 'fetch', async (url, options) => {
        if (url.pathname === '/api/apartments/ranking') {
            assert.equal(options.method, 'POST');
            const body = JSON.parse(options.body);
            assert.equal(body.preferences.length, 6);
            if (body.min_price === undefined) return Response.json(nationwide);
            assert.equal(body.min_price, 1);
            assert.equal(body.revision, 17);
            return Response.json(priced);
        }
        assert.equal(url.pathname, '/api/apartments/17/B/sales');
        return Response.json([sale]);
    });
    assert.equal(await checkApartments(origin), true);
    assert.equal(request.mock.callCount(), 3);
});

void test('운영 검사는 순위와 매매가 모두 발행되기를 기다리고 키 없는 설치만 명시적으로 구분한다', async (t) => {
    const environment = { ...nationwide, sources: { priced: 0, sales: null } };
    const request = t.mock.method(globalThis, 'fetch', async () => Response.json(environment));
    request.mock.mockImplementationOnce(async () => new Response(null, { status: 503 }));
    assert.equal(await checkApartments(origin), false);
    assert.equal(await checkApartments(origin), false);
    assert.equal(await checkApartments(origin, { allowUnpriced: true }), true);
    assert.equal(request.mock.callCount(), 3);
});

void test('운영 검사는 가격 검색이나 내역 조회 중 자료가 만료되면 새 버전으로 재시도한다', async (t) => {
    const expired = () => new Response(null, { status: 409 });
    const responses = [
        Response.json(nationwide),
        expired(),
        Response.json(nationwide),
        Response.json(priced),
        expired(),
    ];
    t.mock.method(globalThis, 'fetch', async () => responses.shift());
    assert.equal(await checkApartments(origin), false);
    assert.equal(await checkApartments(origin), false);
    assert.equal(responses.length, 0);
});

void test('운영 검사는 빈 순위, 잘못된 가격 필터 결과, 비거나 일치하지 않는 거래 내역을 거부한다', async (t) => {
    const responses = [];
    t.mock.method(globalThis, 'fetch', async () => Response.json(responses.shift()));
    async function rejects(data, message) {
        responses.push(...data);
        await assert.rejects(checkApartments(origin), message);
        assert.equal(responses.length, 0);
    }
    await rejects([{ ...nationwide, items: [] }], /전국 1위/);
    await rejects([nationwide, { ...priced, revision: 18 }], /버전/);
    await rejects([nationwide, nationwide], /매매 단지/);
    await rejects([nationwide, { ...priced, items: [{ ...first, latest: [{}] }] }], /최신 매매 정보/);
    await rejects([nationwide, priced, []], /매매 내역이 비어/);
    await rejects([nationwide, priced, [{ ...sale, price: 1 }]], /최신 매매 내역이 일치/);
});
