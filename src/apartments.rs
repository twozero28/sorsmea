pub(crate) mod update;

use std::sync::Arc;

use laravel::db;
use laravel::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use tokio::sync::{Mutex, OnceCell};

const DIMENSIONS: usize = 6;
const PAGE_SIZE: usize = 20;
const MIN_COVERAGE: f64 = 0.8;

#[laravel::input]
#[validate(anyone)]
pub struct Search {
    #[validate(min_value(1), max_value(1))]
    model: u32,
    #[validate(required, min_items(6), max_items(6))]
    preferences: Vec<Preference>,
    #[validate(max_length(64))]
    query: Option<String>,
    #[validate(max_length(32))]
    region: Option<String>,
    #[validate(min_value(1000), max_value(9999))]
    min_year: Option<u16>,
    #[validate(min_value(1000), max_value(9999))]
    max_year: Option<u16>,
    min_area: Option<f64>,
    max_area: Option<f64>,
    min_price: Option<u64>,
    max_price: Option<u64>,
    #[validate(min_value(1), max_value(100000))]
    page: u32,
    #[validate(min_value(1))]
    revision: Option<i64>,
}

#[laravel::input]
struct Preference {
    #[validate(max_value(100))]
    target: u32,
    #[validate(min_value(1), max_value(100))]
    weight: u32,
    #[validate(max_value(40))]
    tolerance: u32,
}

#[derive(Deserialize, Serialize)]
struct Sale {
    area: f64,
    price: u64,
    date: String,
}

#[derive(Deserialize, Serialize)]
struct Building {
    code: String,
    name: String,
    #[serde(default, skip_serializing)]
    aliases: Vec<String>,
    address: String,
    road: String,
    year: Option<u16>,
    location: Option<[f64; 2]>,
    park: Option<String>,
    facts: [Option<u32>; DIMENSIONS],
    latest: Vec<Sale>,
    #[serde(skip)]
    keywords: String,
    #[serde(skip)]
    levels: [Option<f64>; DIMENSIONS],
}

struct Catalog {
    revision: i64,
    sources: Value,
    date: String,
    buildings: Vec<Building>,
}

struct CatalogEntry {
    revision: i64,
    stamp: String,
    data: OnceCell<Arc<Catalog>>,
}

// DB와 같은 두 버전을 보관하되 한 버전을 읽는 동안 다른 버전의 조회는 기다리지 않는다.
static CATALOGS: Mutex<Vec<Arc<CatalogEntry>>> = Mutex::const_new(Vec::new());

async fn catalog_entry(revision: i64, stamp: String) -> Arc<CatalogEntry> {
    let mut entries = CATALOGS.lock().await;
    if let Some(entry) = entries
        .iter()
        .find(|entry| entry.revision == revision && entry.stamp == stamp)
    {
        return entry.clone();
    }
    let entry = Arc::new(CatalogEntry {
        revision,
        stamp,
        data: OnceCell::new(),
    });
    entries.retain(|old| old.revision != revision);
    entries.push(entry.clone());
    entries.sort_unstable_by_key(|item| std::cmp::Reverse(item.revision));
    entries.truncate(2);
    entry
}

async fn catalog(revision: Option<i64>) -> laravel::Result<Arc<Catalog>> {
    let connection = db::connection("apartments")?;
    let metadata = db::query!(
        connection,
        "SELECT revision, sources, date(published_at, '+9 hours') AS day, published_at AS stamp
         FROM apartment_catalogs
         WHERE revision=COALESCE({revision}, (SELECT max(revision) FROM apartment_catalogs))"
    )
    .select_one()
    .await?
    .or_abort(if revision.is_some() { 409 } else { 503 })?;
    let id: i64 = metadata.try_get("revision")?;
    let entry = catalog_entry(id, metadata.try_get("stamp")?).await;
    entry
        .data
        .get_or_try_init(|| async {
            let sources: Value =
                serde_json::from_str(&metadata.try_get::<String>("sources")?).map_err(|_| laravel::abort(503))?;
            let buildings = load_buildings(id, &entry.stamp, revision.is_some()).await?;
            if sources["total"].as_u64() != Some(buildings.len() as u64) {
                return Err(laravel::abort(503));
            }
            Ok(Arc::new(Catalog {
                revision: id,
                buildings,
                sources,
                date: metadata.try_get("day")?,
            }))
        })
        .await
        .cloned()
}

async fn load_buildings(id: i64, stamp: &str, pinned: bool) -> laravel::Result<Vec<Building>> {
    let connection = db::connection("apartments")?;
    let rows = db::query!(
        connection,
        "SELECT b.summary FROM apartment_catalogs c
         JOIN apartment_buildings b ON b.revision=c.revision
         WHERE c.revision={id} AND c.published_at={stamp} ORDER BY b.code"
    )
    .select()
    .await?;
    if rows.is_empty() {
        return Err(laravel::abort(if pinned { 409 } else { 503 }));
    }
    let mut buildings = Vec::with_capacity(rows.len());
    for r in rows {
        let mut b: Building =
            serde_json::from_str(&r.try_get::<String>("summary")?).map_err(|_| laravel::abort(503))?;
        let mut terms = std::mem::take(&mut b.aliases);
        terms.extend(road_address(&b.address, &b.road));
        if let Some(full) = full_address(&b.address) {
            terms.extend(road_address(&full, &b.road));
            terms.push(full);
        }
        b.keywords = [&b.name, &b.address, &b.road]
            .into_iter()
            .chain(&terms)
            .map(|term| compact(term))
            .collect::<Vec<_>>()
            .join("\n");
        b.levels = std::array::from_fn(|i| b.facts[i].map(|value| level(i, value)));
        buildings.push(b);
    }
    Ok(buildings)
}

// 지번 주소에서 시도·시군구·읍면까지만 남긴다. 도로명 없이 건물번호만 있는 원본은 제외한다.
fn road_address(address: &str, road: &str) -> Option<String> {
    if !road.chars().any(char::is_alphabetic) {
        return None;
    }
    let mut parts = address.split_whitespace();
    let mut full = parts.next()?.to_owned();
    for part in parts.take_while(|part| part.ends_with(['시', '군', '구', '읍', '면'])) {
        full.push(' ');
        full.push_str(part);
    }
    full.push(' ');
    full.push_str(road);
    Some(full)
}

// 한국부동산원 주소의 '부천원미구'도 '부천시 원미구'로 찾을 수 있게 한다.
fn full_address(address: &str) -> Option<String> {
    const CITIES: [&str; 13] = [
        "고양", "부천", "성남", "수원", "안산", "안양", "용인", "전주", "창원", "천안", "청주", "포항", "화성",
    ];
    let district = address.split_whitespace().nth(1)?;
    if !district.ends_with('구') {
        return None;
    }
    let city = CITIES.into_iter().find(|city| district.starts_with(city))?;
    let ward = district.strip_prefix(city)?;
    if ward.starts_with('시') {
        return None;
    }
    Some(address.replacen(district, &format!("{city}시 {ward}"), 1))
}

fn compact(s: &str) -> String {
    s.split_whitespace().collect::<String>().to_lowercase()
}

// 전국 표본에서 관측한 분포로 척도를 고정한다. 필터를 걸어도 같은 단지 점수는 같다.
// 공원 거리(역순), 정류장, 상가, 업종 다양성, 여가 시설, 주점 밀집도(역순).
fn level(index: usize, value: u32) -> f64 {
    let v = f64::from(value);
    match index {
        0 => 100.0 - (v / 8.0).min(100.0),
        1 => (v * 2.0).min(100.0),
        2 => (v / 850.0).sqrt().min(1.0) * 100.0,
        3 => ((v - 30.0) / 44.0).clamp(0.0, 1.0) * 100.0,
        4 => (v / 180.0).sqrt().min(1.0) * 100.0,
        _ => 100.0 - (v / 45.0).sqrt().min(1.0) * 100.0,
    }
}

struct Match<'a> {
    building: &'a Building,
    coverage: f64,
    score: Option<f64>,
    fit: [Option<u32>; DIMENSIONS],
}

fn evaluate<'a>(b: &'a Building, preferences: &[Preference]) -> Match<'a> {
    let mut sum = 0.0;
    let mut known = 0;
    let mut total = 0;
    let mut fit = [None; DIMENSIONS];
    for (i, p) in preferences.iter().enumerate() {
        total += p.weight;
        let Some(actual) = b.levels[i] else { continue };
        known += p.weight;
        let gap = f64::from(p.target) - actual;
        // 상권은 과잉과 부족 모두, 접근성은 부족할 때만 감점한다.
        let distance = if i == 2 { gap.abs() } else { gap };
        // 허용 범위 경계의 급격한 점수 변화와 만점 동률을 줄인다.
        let gap = distance - f64::from(p.tolerance);
        let penalty = 12.0 * (gap / 12.0).exp().ln_1p();
        let suitability = (100.0 - penalty * 1.35).max(0.0);
        fit[i] = Some(suitability.round() as u32);
        sum += f64::from(p.weight) * suitability;
    }
    let coverage = f64::from(known) / f64::from(total);
    let score = (coverage >= MIN_COVERAGE && b.location.is_some()).then(|| sum / f64::from(known));
    Match {
        building: b,
        score,
        coverage,
        fit,
    }
}

impl Search {
    fn sale_matches(&self, s: &Sale) -> bool {
        self.min_area.is_none_or(|v| s.area >= v)
            && self.max_area.is_none_or(|v| s.area <= v)
            && self.min_price.is_none_or(|v| s.price >= v)
            && self.max_price.is_none_or(|v| s.price <= v)
    }

    fn includes(&self, b: &Building, keyword: &str) -> bool {
        let needs_sale =
            self.min_area.is_some() || self.max_area.is_some() || self.min_price.is_some() || self.max_price.is_some();
        b.keywords.contains(keyword)
            && self.region.as_ref().is_none_or(|v| b.address.starts_with(v))
            && self.min_year.is_none_or(|min| b.year.is_some_and(|y| y >= min))
            && self.max_year.is_none_or(|max| b.year.is_some_and(|y| y <= max))
            && (!needs_sale || b.latest.iter().any(|s| self.sale_matches(s)))
    }
}

pub async fn rank(search: Search) -> laravel::Result<Value> {
    if search.model != 1
        || search.preferences.len() != DIMENSIONS
        || [search.min_area, search.max_area]
            .into_iter()
            .flatten()
            .any(|area| !(0.0..=9999.0).contains(&area))
        || search.min_year.zip(search.max_year).is_some_and(|(a, b)| a > b)
        || search.min_area.zip(search.max_area).is_some_and(|(a, b)| a > b)
        || search.min_price.zip(search.max_price).is_some_and(|(a, b)| a > b)
    {
        return Err(laravel::abort(422));
    }
    let catalog = catalog(search.revision).await?;
    let keyword = compact(search.query.as_deref().unwrap_or_default());
    let mut ranking: Vec<_> = catalog
        .buildings
        .iter()
        .map(|b| evaluate(b, &search.preferences))
        .collect();
    ranking.sort_unstable_by(|a, b| {
        b.score
            .unwrap_or(-1.0)
            .total_cmp(&a.score.unwrap_or(-1.0))
            .then_with(|| a.building.code.cmp(&b.building.code))
    });
    let ranked = ranking.partition_point(|entry| entry.score.is_some());
    let offset = (search.page as usize - 1) * PAGE_SIZE;
    let mut items = Vec::new();
    let mut count = 0;
    for (i, entry) in ranking.iter().enumerate() {
        let b = entry.building;
        if (entry.score.is_none() && keyword.is_empty()) || !search.includes(b, &keyword) {
            continue;
        }
        count += 1;
        if count <= offset || items.len() == PAGE_SIZE {
            continue;
        }
        let mut result = json!(b);
        result["latest"] = json!(b.latest.iter().filter(|s| search.sale_matches(s)).collect::<Vec<_>>());
        result["rank"] = json!(entry.score.map(|_| i + 1));
        result["score"] = json!(entry.score.map(|s| (s * 10.0).round() / 10.0));
        result["coverage"] = json!((entry.coverage * 100.0).floor() as u32);
        result["fit"] = json!(entry.fit);
        items.push(result);
    }
    Ok(
        json!({"revision":catalog.revision,"date":catalog.date,"sources":catalog.sources,"ranked":ranked,
        "count":count,"offset":offset,"items":items,"pageSize":PAGE_SIZE}),
    )
}

pub async fn history(revision: i64, code: String) -> laravel::Result<Value> {
    let connection = db::connection("apartments")?;
    let row = db::query!(
        connection,
        "SELECT b.history FROM apartment_catalogs c
         LEFT JOIN apartment_buildings b ON b.revision=c.revision AND b.code={code}
         WHERE c.revision={revision}"
    )
    .select_one()
    .await?
    .or_abort(409)?;
    let sales = row.try_get::<Option<String>>("history")?.or_abort(404)?;
    serde_json::from_str(&sales).map_err(|_| laravel::abort(503))
}
