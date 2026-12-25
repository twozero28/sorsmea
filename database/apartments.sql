CREATE TABLE IF NOT EXISTS apartment_catalogs (
    revision INTEGER PRIMARY KEY AUTOINCREMENT,
    published_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    sources TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS apartment_buildings (
    revision INTEGER NOT NULL REFERENCES apartment_catalogs(revision) ON DELETE CASCADE,
    code TEXT NOT NULL,
    summary TEXT NOT NULL,
    history TEXT NOT NULL,
    PRIMARY KEY (revision, code)
) WITHOUT ROWID;

-- 월별 실행 결과를 남겨 재시작해도 성공한 작업과 재시도 대기 시간을 기억한다.
CREATE TABLE IF NOT EXISTS apartment_updates (
    period TEXT PRIMARY KEY,
    finished_at INTEGER NOT NULL,
    failures INTEGER NOT NULL
) WITHOUT ROWID;
