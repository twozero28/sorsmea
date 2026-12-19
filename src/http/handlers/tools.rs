use laravel::inertia::{self, Page, props};
use laravel::prelude::Params;

use crate::http::seo;
use crate::tools::TOOLS;

pub async fn show(Params(slug): Params<String>) -> laravel::Result<Page> {
    let Some(tool) = TOOLS.iter().find(|tool| tool.slug == slug) else {
        return Err(laravel::abort(404));
    };

    seo::tool(tool);

    if matches!(tool.slug, "date-calculator" | "d-day" | "age-calculator") {
        let today = laravel::now().in_tz("Asia/Seoul")?.date().to_string();
        return Ok(inertia::render(tool.component, props! { tool, today }));
    }

    Ok(inertia::render(tool.component, props! { tool }))
}
