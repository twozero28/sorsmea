use laravel::inertia::{self, Page, props};
use laravel::prelude::{Params, Request};

use crate::http::seo;
use crate::tools::TOOLS;

pub async fn show(Params(slug): Params<String>, request: Request) -> laravel::Result<Page> {
    let Some(tool) = TOOLS.iter().find(|tool| tool.slug == slug) else {
        return Err(super::not_found(&request));
    };

    let lang = crate::http::locale::Locale::from_path(request.path());
    let tool = lang.tool(*tool);
    seo::tool(&tool, lang);

    if matches!(tool.slug, "date-calculator" | "d-day" | "age-calculator") {
        let today = laravel::now().in_tz("Asia/Seoul")?.date().to_string();
        return Ok(inertia::render(tool.component, props! { tool, today }));
    }

    Ok(inertia::render(tool.component, props! { tool }))
}
