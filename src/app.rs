use laravel::foundation::ApplicationBuilder;
use laravel::head::{Head, Robots};
use laravel::time::ToSpan;
use laravel::{Application, inertia, model};

use crate::apartments::update;
use crate::config::services::ApartmentUpdates;
use crate::http::middleware::{HandleInertiaRequests, example_middleware};
use crate::models::User;
use crate::routes;

laravel::db::migrations!(fn migrations = "database/migrations");

pub fn configure() -> ApplicationBuilder {
    Application::configure()
        .with_migrations(migrations())
        .with_schema(laravel::db::schema!("database/schema"))
        .with_ticks(|ticks, config| {
            let enabled = config
                .section::<ApartmentUpdates>()
                .enabled
                .unwrap_or(config.app.env.is_production());
            ticks
                .every(1.minute(), update::check)
                .name("update-apartments")
                .immediately()
                .when(move |host| enabled && host.is_server());
        })
        .with_auth(|auth, _| {
            auth.session::<model::Users<User>>();
        })
        .with_routing(|routing, _| {
            routing
                .routes(routes::discovery::routes)
                .web(routes::web::routes)
                .api(routes::api::routes)
                .channels(routes::channels::routes)
                .health("/up");
        })
        .with_head(|head, _| {
            head.errors(Head::new().robots([Robots::NoIndex, Robots::Follow]));
            head.error(404, Head::new().exact_title("페이지를 찾을 수 없어요 · Sorsmea"));
        })
        .with_middleware(|middleware, _| {
            middleware.trust_proxies(["127.0.0.1"]);
            middleware.web(|web| {
                web.append(inertia::middleware(HandleInertiaRequests))
                    .append(example_middleware);
            });
        })
}

pub fn create() -> Application {
    configure().create()
}
