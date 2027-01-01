use laravel::head::schema::{Breadcrumbs, Thing, WebSite};
use laravel::head::{self, Head, OgImage, OgType, TwitterCard};
use serde_json::json;

use super::locale::{LANGUAGES, Locale};
use crate::config::services::SiteVerification;
use crate::tools::Tool;

const HOME_TITLE: &str = "Sorsmea · 생활 계산기와 일상 도구";
const HOME_DESCRIPTION: &str = "날짜와 할인 계산기부터 글자 수 세기, 단위 변환기, 타이머와 랜덤 뽑기까지. 회원가입 없이 필요한 도구를 찾아 바로 사용하세요.";

// 프록시의 내부 주소나 검색 매개변수가 검색 결과와 공유 링크에 들어가지 않도록 한다.
pub fn absolute(path: &str) -> String {
    format!("{}{path}", laravel::config().app.url)
}

pub fn not_found(lang: Locale) {
    let message = match lang.0 {
        "en" => "Page not found",
        "ja" => "ページが見つかりません",
        "zh" => "找不到页面",
        "es" => "Página no encontrada",
        _ => "페이지를 찾을 수 없어요",
    };
    // 오류 계층에서 정한 상태 코드에 요청 언어별 설명을 붙인다.
    head::merge(Head::new().title_template(format!("%s · {message} · Sorsmea")));
}

fn page(lang: Locale, path: &str, title: &str, description: &str, url: &str, image: &str) -> Head {
    let mut tags = Head::new()
        .exact_title(title)
        .description(description)
        .canonical_url(url)
        .og_type(OgType::Website)
        .og_site_name("Sorsmea")
        .og_locale(lang.og())
        .meta("og:url", url)
        .og_image(OgImage::new(image).alt(title).size(1200, 630))
        .twitter_card(TwitterCard::SummaryLargeImage);
    for other in LANGUAGES {
        tags = tags.alternate(other.tag(), absolute(&other.path(path)));
    }
    tags
}

pub fn home(lang: Locale) {
    let url = absolute(&lang.path("/"));
    let (title, description) = if lang.0 == "ko" {
        (HOME_TITLE.to_owned(), HOME_DESCRIPTION)
    } else {
        (format!("Sorsmea · {}", lang.copy("home", 0)), lang.copy("home", 1))
    };
    let mut tags = page(lang, "/", &title, description, &url, &absolute(&lang.image("home"))).schema(
        WebSite::new()
            .name("Sorsmea")
            .url(&url)
            .set("inLanguage", lang.tag())
            .set("description", description),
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

pub fn tool(tool: &Tool, lang: Locale) {
    let url = absolute(&lang.path(&tool.path()));
    let image = absolute(&lang.image(tool.slug));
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
        .set("inLanguage", lang.tag())
        .set("applicationCategory", category)
        .set("operatingSystem", "Any")
        .set("isAccessibleForFree", true)
        .set("offers", json!({"@type":"Offer","price":0,"priceCurrency":"KRW"}));
    let breadcrumbs = Breadcrumbs::new()
        .item(
            if lang.0 == "ko" { "홈" } else { lang.copy("home", 0) },
            absolute(&lang.path("/")),
        )
        .item(tool.name, &url);

    head::merge(
        page(lang, &tool.path(), &title, tool.summary, &url, &image)
            .schema(application)
            .schema(breadcrumbs),
    );
}
