use laravel::config::database::{ConnectionConfig, Database};
use laravel::config::{self, Env};

#[config::section]
fn database(env: &Env) -> Database {
    let mut database = Database::from_env(env);
    database.default = "sqlite".into();
    database
        .add_connection(
            "sqlite",
            ConnectionConfig::new("sqlite://storage/app/app.sqlite?mode=rwc&journal_mode=wal&busy_timeout=5000"),
        )
        .apply_env(env);

    // 수집기와 웹 서버가 같은 스키마를 사용하고 세션과 별도로 갱신한다.
    let catalog = env
        .get::<String>("APARTMENT_DATABASE")
        .unwrap_or_else(|| "storage/app/apartments.sqlite".into());
    let connection = if catalog == ":memory:" {
        ConnectionConfig::new("sqlite::memory:").max_connections(1)
    } else {
        ConnectionConfig::new(format!(
            "sqlite://{catalog}?mode=rwc&journal_mode=wal&busy_timeout=5000"
        ))
    };
    database.add_connection(
        "apartments",
        connection.initialize(include_str!("../../database/apartments.sql")),
    );
    database
}
