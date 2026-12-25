import assert from 'node:assert/strict';
import test from 'node:test';
import { linkSales } from '../scripts/apartments/link-sales.mjs';

const building = {
    code: 'A',
    name: '반도유보라아이비파크3',
    parcel: '4159012900110440000',
    address: '경기도 화성시 오산동 1044',
};
const transaction = {
    seq: '41590-1',
    name: building.name,
    address: '4159711500:1044',
    locality: '여울동',
    date: '2026-06-01',
    area: 84.5,
    price: 50000,
};

void test('화성 오산동은 여울동의 법정동 코드와 이름, 지번, 단지명이 모두 맞을 때만 연결한다', () => {
    const match = (changes) => linkSales([building], [{ ...transaction, ...changes }]);
    assert.equal(match({}).get('A').length, 1);
    assert.equal(match({ locality: '다른동' }).size, 0);
    assert.equal(match({ address: '4159711400:1044' }).size, 0);
    assert.equal(match({ address: '4159711500:1044-1' }).size, 0);
    assert.equal(match({ name: '다른단지' }).size, 0);
    assert.equal(linkSales([building, { ...building, code: 'B' }], [transaction]).size, 0);
});

void test('현재 법정동 코드로 확인한 단지는 이전 이름의 후보보다 우선하고 중복 후보는 보류한다', () => {
    const current = {
        ...building,
        code: 'B',
        parcel: '4159711500110440000',
        address: '경기도 화성시 동탄구 여울동 1044',
    };
    assert.deepEqual([...linkSales([building, current], [transaction]).keys()], ['B']);
    assert.equal(linkSales([building, current, { ...current, code: 'C' }], [transaction]).size, 0);
});

void test('분구 전 식별자를 다른 시군구의 거래로 오인해 법정동이 다른 거래를 합치지 않는다', () => {
    const other = { ...transaction, locality: '다른동', address: '4159711400:1044' };
    const history = linkSales([building], [other, transaction]).get('A');
    assert.equal(history.length, 1);
});

void test('저장된 거래명의 XML 기본 문자만 한 번 복원하고 단지 원본은 그대로 둔다', () => {
    const matches = (name, saleName) =>
        linkSales([{ ...building, name }], [{ ...transaction, address: '4159012900:1044', name: saleName }]).size;
    assert.equal(matches('부평캐슬&더샵퍼스트', '부평캐슬&amp;더샵퍼스트'), 1);
    assert.equal(matches('부평캐슬&더샵퍼스트', '부평캐슬&더샵퍼스트'), 1);
    assert.equal(matches('무궁화<1동,2동>', '무궁화&lt;1동,2동&gt;'), 1);
    assert.equal(matches(`봄"가을'동`, '봄&quot;가을&apos;동'), 1);
    assert.equal(matches('A&amp;B', 'A&amp;amp;B'), 1);
    assert.equal(matches('A&B', 'A&amp;amp;B'), 0);
    assert.equal(matches('A&B', 'A&custom;B'), 0);
});
