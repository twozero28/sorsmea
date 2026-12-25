import { readFile, readdir } from 'node:fs/promises';
import { buildCatalog, latestSources, updateCatalog } from './publish.mjs';
import { districtsFor } from './districts.mjs';
import { collect, salesFileMonth } from './sales.mjs';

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
        // --resume은 오래된 파일도 재사용하므로 월별 정정을 대신하지 못한다.
        if (!resume && from <= start && to >= start) {
            if (to === sales.to) return;
            const next = correctionStart(to, sales.to);
            if (next > start) start = next;
        }
    }
    await collect(dir, buildings, key, start, sales.to);
}

// 행정구역이 바뀌면 이미 수집한 과거 계약월도 새 코드로 빠진 지역만 보완한다.
export async function fillMissingSales(dir, buildings, key, from, to) {
    const files = new Set(await readdir(dir + '/sales'));
    const districts = districtsFor(buildings);
    // 첫 수집 실패 후에는 복구한 계약월이 아직 공개본에 없다.
    for (const file of files) {
        const month = salesFileMonth(file, districts);
        if (month && (!from || month < from)) from = month;
    }
    if (!from || from > to) return;
    const expected = [...districts];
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
            return buildCatalog(dir, await loadEnvironment(true), { retainSalesFrom: db });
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
        if (!sales && (await pendingSales(dir))) return buildCatalog(dir, data, { retainSalesFrom: db });
        return buildCatalog(dir, data);
    });
}
