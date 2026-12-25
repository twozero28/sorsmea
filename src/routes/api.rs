use laravel::prelude::*;
use serde_json::json;

use crate::http::handlers::apartments;

pub fn routes(route: &mut Router) {
    route.post("/apartments/ranking", apartments::index);
    route.get("/apartments/{revision}/{code}/sales", apartments::history);
    route.get("/version", async || Json(json!({ "laravel": laravel::VERSION })));
}
