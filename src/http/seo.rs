use laravel::head::schema::{Breadcrumbs, Thing, WebSite};
use laravel::head::{self, Head, OgImage, OgType, TwitterCard};
use serde_json::json;

use crate::config::services::SiteVerification;
use crate::tools::Tool;

const HOME_TITLE: &str = "Sorsmea · 생활 계산기와 일상 도구";
const HOME_DESCRIPTION: &str = "날짜와 할인 계산기부터 글자 수 세기, 단위 변환기, 타이머와 랜덤 뽑기까지. 회원가입 없이 필요한 도구를 찾아 바로 사용하세요.";

// 프록시의 내부 주소나 검색 매개변수가 검색 결과와 공유 링크에 들어가지 않도록 한다.
pub fn absolute(path: &str) -> String {
    format!("{}{path}", laravel::config().app.url)
}

fn page(title: &str, description: &str, url: &str, image: &str) -> Head {
    Head::new()
        .exact_title(title)
        .description(description)
        .canonical_url(url)
        .og_type(OgType::Website)
        .og_site_name("Sorsmea")
        .og_locale("ko_KR")
        .meta("og:url", url)
        .og_image(OgImage::new(image).alt(title).size(1200, 630))
        .twitter_card(TwitterCard::SummaryLargeImage)
}

pub fn home() {
    let url = absolute("/");
    let mut tags = page(HOME_TITLE, HOME_DESCRIPTION, &url, &absolute("/share/home.jpg")).schema(
        WebSite::new()
            .name("Sorsmea")
            .url(&url)
            .set("inLanguage", "ko-KR")
            .set("description", HOME_DESCRIPTION),
    );

    let config = laravel::config();
    let verification = config.section::<SiteVerification>();
    for (name, value) in [
        ("google-site-verification", &verification.google),
        ("naver-site-verification", &verification.naver),
    ] {
        if let Some(token) = value.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            tags = tags.meta(name, token);
        }
    }
    head::merge(tags);
}

pub fn tool(tool: &Tool) {
    let url = absolute(&tool.path());
    let image = absolute(&format!("/share/{}.jpg", tool.slug));
    let title = format!("{} · Sorsmea", tool.name);
    let category = match tool.category {
        "재미" => "EntertainmentApplication",
        "언어 공부" => "EducationalApplication",
        _ => "UtilitiesApplication",
    };
    let application = Thing::new("WebApplication")
        .set("name", tool.name)
        .set("url", &url)
        .set("description", tool.summary)
        .set("image", &image)
        .set("inLanguage", "ko-KR")
        .set("applicationCategory", category)
        .set("operatingSystem", "Any")
        .set("isAccessibleForFree", true)
        .set("offers", json!({"@type":"Offer","price":0,"priceCurrency":"KRW"}));
    let breadcrumbs = Breadcrumbs::new().item("홈", absolute("/")).item(tool.name, &url);

    head::merge(
        page(&title, tool.summary, &url, &image)
            .schema(application)
            .schema(breadcrumbs),
    );
}
