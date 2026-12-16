use laravel::prelude::*;

use crate::http::handlers::{tools, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/tools/{slug}", tools::show);

    // 이전 사이트의 언어별 홈만 이전한다. 대체 페이지가 없는 운세 주소는 404로 둔다.
    for locale in ["ko", "en", "ja", "es", "zh"] {
        route.permanent_redirect(&format!("/{locale}"), "/");
    }

    route.fallback(async || laravel::abort(404));
}
