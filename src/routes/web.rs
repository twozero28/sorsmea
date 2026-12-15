use laravel::prelude::*;

use crate::http::handlers::{date_calculator, welcome};

pub fn routes(route: &mut Router) {
    route.get("/", welcome::show);
    route.get("/tools/date-calculator", date_calculator::show);

    route.fallback(async || laravel::abort(404));
}
