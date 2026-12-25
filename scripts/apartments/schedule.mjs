import { readFile, readdir } from 'node:fs/promises';
import { buildCatalog, latestSources, updateCatalog } from './publish.mjs';
import { districtsFor } from './districts.mjs';
import { collect } from './sales.mjs';

function seoulMonth(date) {
    const { year, month } = Object.fromEntries(
        new Intl.DateTimeFormat('en', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit' })
            .formatToParts(date)
            .map(({ type, value }) => [type, value]),
    );
    return year + month;
}

function quarter(month) {
    return month.slice(0, 4) + Math.floor((Number(month.slice(4)) - 1) / 3);
}

function monthsBefore(month, count) {
    return seoulMonth(new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(4)) - 1 - count, 1)));
}

function correctionStart(latest, to) {
    // 놓친 첫 회차의 정정 대상 두 달도 포함한다. 1월 이후 4월에 복귀하면 12~4월이다.
    return latest && latest < to ? monthsBefore(latest, 1) : monthsBefore(to, 2);
}

export function planUpdate(previous, now, hasKey) {
    const to = seoulMonth(now);
    const last = previous?.environment?.downloaded;
    const refresh = !last || quarter(seoulMonth(new Date(last))) !== quarter(to);
    const sales = hasKey ? { from: correctionStart(previous?.sales?.to, to), to } : null;
    return { refresh, sales };
}

async function pendingSales(dir) {
    const pending = await readFile(dir + '/sales/pending.json', 'utf8').catch((error) => {
        if (error.code !== 'ENOENT') throw error;
    });
    return pending && JSON.parse(pending);
}

export async function syncSales(dir, buildings, key, sales) {
    const pending = await pendingSales(dir);
    let start = sales.from;
    if (pending) {
        const { from, to, resume = from < monthsBefore(to, 2) } = pending;
        await collect(dir, buildings, key, from, to, resume);
        if (from === sales.from && to === sales.to) return;
        // 한도를 다 써서 다음 회차에 끝낸 기간은 정정에 필요한 부분만 다시 받는다.
        if (from <= start && to >= start) {
            const next = correctionStart(to, sales.to);
            if (next > start) start = next;
        }
    }
    await collect(dir, buildings, key, start, sales.to);
}

// 행정구역이 바뀌면 이미 수집한 과거 계약월도 새 코드로 빠진 지역만 보완한다.
export async function fillMissingSales(dir, buildings, key, from, to) {
    if (!from || from > to) return;
    const files = new Set(await readdir(dir + '/sales'));
    const expected = [...districtsFor(buildings)];
    for (let month = to; month >= from; month = monthsBefore(month, 1)) {
        if (expected.some((district) => !files.has(district + '-' + month + '.json'))) {
            await collect(dir, buildings, key, month, month, true);
        }
    }
}

export async function scheduledUpdate(db, dir, key, loadEnvironment, now = new Date()) {
    // 첫 매매 수집이 실패해도 환경 추천은 즉시 제공한다.
    if (key && !latestSources(db)) {
        await updateCatalog(db, async (previous) => {
            if (previous) return;
            return buildCatalog(dir, await loadEnvironment(true), { environmentOnly: true });
        });
    }

    return updateCatalog(db, async (previous) => {
        const { refresh, sales } = planUpdate(previous, now, !!key);
        if (!refresh && !sales) return;
        const data = await loadEnvironment(refresh);
        if (sales) {
            await syncSales(dir, data.buildings, key, sales);
            await fillMissingSales(dir, data.buildings, key, previous?.sales?.from, monthsBefore(sales.from, 1));
        }
        const environmentOnly = !sales && !previous?.sales && !!(await pendingSales(dir));
        return buildCatalog(dir, data, { environmentOnly });
    });
}
