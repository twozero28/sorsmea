use crate::http::{locale::Locale, seo};
use crate::tools::TOOLS;
use laravel::inertia::{self, Page, props};
use laravel::prelude::Request;

pub async fn show(request: Request) -> Page {
    let lang = Locale::from_path(request.path());
    seo::home(lang);
    let tools = TOOLS.iter().map(|tool| lang.tool(*tool)).collect::<Vec<_>>();
    inertia::render("Welcome", props! {tools})
}
