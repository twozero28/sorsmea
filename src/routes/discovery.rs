use laravel::prelude::*;

use crate::http::handlers::discovery;

pub fn routes(route: &mut Router) {
    route.get("/robots.txt", discovery::robots);
    route.get("/sitemap.xml", discovery::sitemap);
}
