use laravel::inertia::{self, Page, props};

use crate::http::seo;
use crate::tools::TOOLS;

pub async fn show() -> Page {
    seo::home();
    inertia::render("Welcome", props! { tools => TOOLS })
}
