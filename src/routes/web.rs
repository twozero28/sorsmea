use laravel::prelude::*;

use crate::http::handlers::{not_found, tools, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/tools/{slug}", tools::show);

    route.permanent_redirect("/ko", "/");
    for locale in crate::http::locale::LANGUAGES.into_iter().skip(1) {
        route.get(&locale.path("/"), welcome::show);
        route.get(&locale.path("/tools/{slug}"), tools::show);
    }

    route.fallback(async |request: Request| not_found(&request));
}
