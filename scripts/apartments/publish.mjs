import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { coversNation } from './districts.mjs';
import { historiesFor, latestByArea } from './sales.mjs';

export function openCatalog(path) {
    const db = new DatabaseSync(path);
    db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    db.exec(readFileSync('database/apartments.sql', 'utf8'));
    return db;
}

export function latestSources(db) {
    const current = db.prepare('SELECT sources FROM apartment_catalogs ORDER BY revision DESC LIMIT 1').get();
    return current && JSON.parse(current.sources);
}

// 매매 수집 도중 환경만 갱신할 때는 부분적으로 교체된 파일 대신 직전 공개본을 쓴다.
function publishedSales(db, buildings) {
    const coverage = latestSources(db)?.sales ?? null;
    const histories = new Map();
    if (!coverage) return { histories, coverage };

    const codes = new Set(buildings.map((building) => building.code));
    const rows = db.prepare(
        `SELECT code, history FROM apartment_buildings
         WHERE revision = (SELECT MAX(revision) FROM apartment_catalogs) AND history <> '[]'`,
    );
    for (const { code, history } of rows.iterate()) {
        if (codes.has(code)) histories.set(code, JSON.parse(history));
    }
    return { histories, coverage };
}

export async function buildCatalog(dir, { environment, buildings }, { retainSalesFrom } = {}) {
    const regions = new Set(buildings.map((b) => b.address.split(' ')[0]));
    const located = buildings.filter((b) => b.location);
    if (!coversNation(regions) || buildings.length < 30000 || located.length < buildings.length * 0.7)
        throw Error('전국 단지 원본과 좌표 연결률을 확인하세요.');
    const { histories, coverage } = retainSalesFrom
        ? publishedSales(retainSalesFrom, buildings)
        : await historiesFor(dir, buildings);
    const sources = {
        environment,
        sales: coverage,
        regions: [...regions].sort((a, b) => a.localeCompare(b, 'ko')),
        total: buildings.length,
        located: located.length,
        priced: histories.size,
    };
    return { buildings, histories, sources };
}

// 자료를 만드는 동안에는 기존 버전을 읽고 커밋 이후부터 새 순위를 제공한다.
export async function updateCatalog(db, prepare) {
    db.exec('BEGIN IMMEDIATE');
    try {
        const old = latestSources(db);
        const next = await prepare(old);
        if (next) publish(db, old, next);
        db.exec('COMMIT');
        return next?.sources;
    } catch (error) {
        if (db.isTransaction) db.exec('ROLLBACK');
        throw error;
    }
}

function publish(db, old, { buildings, histories, sources }) {
    if (old && ['total', 'located', 'priced'].some((key) => sources[key] < old[key] * 0.95))
        throw Error('직전 공개본보다 자료가 5% 이상 줄었습니다. 원본을 확인하세요.');

    const { lastInsertRowid: revision } = db
        .prepare('INSERT INTO apartment_catalogs (sources) VALUES (?)')
        .run(JSON.stringify(sources));
    const insert = db.prepare('INSERT INTO apartment_buildings (revision, code, summary, history) VALUES (?, ?, ?, ?)');
    for (const b of buildings) {
        const history = histories.get(b.code) ?? [];
        const { code, name, address, road, year, location, facts, park } = b;
        const summary = {
            code,
            parcel: b.parcel,
            name,
            aliases: b.aliases,
            address,
            road,
            year,
            location,
            facts,
            park,
            latest: latestByArea(history),
        };
        insert.run(revision, code, JSON.stringify(summary), JSON.stringify(history));
    }
    if (buildings.length !== sources.total) throw Error('단지 수가 일치하지 않습니다.');
    db.exec(
        'DELETE FROM apartment_catalogs WHERE revision NOT IN (SELECT revision FROM apartment_catalogs ORDER BY revision DESC LIMIT 2)',
    );
}
