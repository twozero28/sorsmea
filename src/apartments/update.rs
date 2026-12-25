use laravel::config::Section;
use laravel::db;
use laravel::prelude::*;
use laravel::process::Process;

use crate::config::services::ApartmentUpdates;

const MAX_ATTEMPTS: i64 = 3;
const RETRY_SECONDS: i64 = 30 * 60;

pub(crate) async fn check(settings: Section<ApartmentUpdates>) -> laravel::Result<()> {
    // 매월 5일 04시(한국 시간)를 경계로 가장 최근에 도래한 실행 월을 찾는다.
    let now = laravel::now().in_tz("Asia/Seoul")?;
    let period = if (now.day(), now.hour()) < (5, 4) {
        now.minus(1.month())
    } else {
        now.clone()
    }
    .format("%Y-%m");

    let db = db::connection("apartments")?;
    let previous = db::query!(
        db,
        "SELECT finished_at, failures FROM apartment_updates WHERE period = {period}"
    )
    .select_one()
    .await?;
    let mut failures = 0;
    if let Some(row) = previous {
        failures = row.try_get::<i64>("failures")?;
        let finished: i64 = row.try_get("finished_at")?;
        if failures == 0 || failures >= MAX_ATTEMPTS || now.timestamp().as_second() < finished + RETRY_SECONDS {
            return Ok(());
        }
    }

    let result = collect(&settings).await;
    let finished = laravel::now().timestamp().as_second();
    let failures = if result.is_ok() { 0 } else { failures + 1 };
    db::query!(
        db,
        "INSERT INTO apartment_updates (period, finished_at, failures) VALUES ({period}, {finished}, {failures})
         ON CONFLICT(period) DO UPDATE SET finished_at=excluded.finished_at, failures=excluded.failures"
    )
    .statement()
    .await?;

    result
}

async fn collect(settings: &ApartmentUpdates) -> laravel::Result<()> {
    let mut command = Process::new([
        "node",
        "--max-old-space-size=4096",
        "bootstrap/apartments/run.js",
        "scheduled",
    ])
    .timeout(4.hours())
    .without_inheriting_env()
    .env(
        "PATH",
        std::env::var_os("PATH").unwrap_or_else(|| "/usr/local/bin:/usr/bin:/bin".into()),
    );

    for (name, value) in [
        ("APARTMENT_DATABASE", &settings.database),
        ("APARTMENT_DIR", &settings.directory),
        ("MOLIT_SERVICE_KEY", &settings.service_key),
    ] {
        if let Some(value) = value {
            command = command.env(name, value);
        }
    }

    let result = command.run().await?.ensure_successful()?;
    tracing::info!("아파트 갱신 작업 완료 {}", result.output().trim());
    Ok(())
}
