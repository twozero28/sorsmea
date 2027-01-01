use laravel::prelude::*;

use crate::http::seo::absolute;
use crate::tools::TOOLS;

pub async fn robots() -> Response {
    format!("User-agent: *\nAllow: /\n\nSitemap: {}\n", absolute("/sitemap.xml"))
        .with_header("content-type", "text/plain; charset=utf-8")
}

pub async fn sitemap() -> Response {
    let mut xml = String::from(
        "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n",
    );
    let paths = std::iter::once(String::from("/")).chain(TOOLS.iter().map(|tool| tool.path()));
    for path in paths.flat_map(|path| crate::http::locale::LANGUAGES.map(|lang| lang.path(&path))) {
        let location = absolute(&path)
            .replace('&', "&amp;")
            .replace('<', "&lt;")
            .replace('>', "&gt;");
        xml.push_str(&format!("  <url><loc>{location}</loc></url>\n"));
    }
    xml.push_str("</urlset>\n");
    xml.with_header("content-type", "application/xml; charset=utf-8")
}
