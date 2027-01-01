use std::collections::BTreeSet;
use std::path::Path;

use laravel::testing::prelude::*;

fn site() -> Application {
    app::testing::configure()
        .with_envs([
            ("APP_URL", "https://sorsmea.test/"),
            ("GOOGLE_SITE_VERIFICATION", " test-google "),
            ("NAVER_SITE_VERIFICATION", "test-naver"),
        ])
        .create()
}

#[laravel::test(app = site)]
async fn home_advertises_the_site_and_verification_tokens(app: Application) {
    let response = app.get("/?category=calculators&utm_source=search").await;
    response.assert_ok().assert_header_missing("x-robots-tag");
    response
        .assert_head()
        .link("canonical", "https://sorsmea.test/")
        .meta("google-site-verification", "test-google")
        .meta("naver-site-verification", "test-naver")
        .meta("og:url", "https://sorsmea.test/")
        .meta("og:image", "https://sorsmea.test/share/home.jpg")
        .meta("twitter:card", "summary_large_image")
        .schema("WebSite")
        .missing("robots");
}

fn unverified() -> Application {
    app::testing::configure()
        .with_envs([("GOOGLE_SITE_VERIFICATION", ""), ("NAVER_SITE_VERIFICATION", "   ")])
        .create()
}

#[laravel::test(app = unverified)]
async fn empty_tokens_are_not_published(app: Application) {
    app.get("/")
        .await
        .assert_head()
        .missing("google-site-verification")
        .missing("naver-site-verification");
}

#[laravel::test(app = site)]
async fn crawlers_find_exactly_the_public_directory_and_its_tools(app: Application) {
    let robots = app.get("/robots.txt").await;
    robots
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_header("content-type", "text/plain; charset=utf-8");
    assert_eq!(
        robots.text(),
        "User-agent: *\nAllow: /\n\nSitemap: https://sorsmea.test/sitemap.xml\n"
    );

    let sitemap = app.get("/sitemap.xml").await;
    sitemap
        .assert_ok()
        .assert_header_missing("set-cookie")
        .assert_header("content-type", "application/xml; charset=utf-8");
    let xml = sitemap.text();
    assert!(xml.contains(r#"<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">"#));
    let urls: Vec<_> = xml
        .split("<loc>")
        .skip(1)
        .map(|s| s.split_once("</loc>").unwrap().0)
        .collect();
    let tools = app.get("/").await.assert_inertia();
    let catalog = tools.prop("tools").unwrap().as_array().unwrap();
    let mut expected = BTreeSet::from([String::from("https://sorsmea.test/")]);
    for tool in catalog {
        let slug = tool["slug"].as_str().unwrap();
        let name = tool["name"].as_str().unwrap();
        let url = format!("https://sorsmea.test/tools/{slug}");
        let image = format!("https://sorsmea.test/share/{slug}.jpg");
        let title = format!("{name} · Sorsmea");
        let page = app.get(format!("/tools/{slug}?utm_source=share")).await;
        page.assert_ok().assert_header_missing("x-robots-tag");
        page.assert_head()
            .link("canonical", &url)
            .meta("og:url", &url)
            .meta("og:type", "website")
            .meta("og:locale", "ko_KR")
            .meta("og:title", &title)
            .meta("og:image", &image)
            .meta("og:image:width", "1200")
            .meta("og:image:height", "630")
            .meta("twitter:card", "summary_large_image")
            .meta("twitter:title", &title)
            .meta("twitter:image", &image)
            .has("description")
            .has("og:description")
            .has("twitter:description")
            .schema("WebApplication")
            .schema("BreadcrumbList")
            .missing("robots")
            .missing("google-site-verification")
            .missing("naver-site-verification");
        assert!(
            Path::new("public/share").join(format!("{slug}.jpg")).is_file(),
            "{slug}"
        );
        assert!(expected.insert(url));
    }
    for locale in ["en", "ja", "zh", "es"] {
        let prefix = format!("https://sorsmea.test/{locale}");
        expected.insert(prefix.clone());
        for tool in catalog {
            let slug = tool["slug"].as_str().unwrap();
            let path = format!("/{locale}/tools/{slug}");
            let url = format!("{prefix}/tools/{slug}");
            app.get(path).await.assert_ok().assert_head().link("canonical", &url);
            expected.insert(url);
        }
    }
    assert_eq!(urls.len(), 125);
    assert_eq!(urls.len(), expected.len());
    assert_eq!(urls.into_iter().map(String::from).collect::<BTreeSet<_>>(), expected);
}

#[laravel::test(app = site)]
async fn inertia_reload_uses_the_https_origin_forwarded_by_caddy(app: Application) {
    app.get("/tools/timer")
        .header("x-forwarded-proto", "https")
        .header("x-inertia", "true")
        .header("x-inertia-version", "previous-build")
        .await
        .assert_status(409)
        .assert_header("x-inertia-location", "https://sorsmea.test/tools/timer");
}

#[laravel::test(app = site)]
async fn localized_missing_pages_preserve_language_and_do_not_advertise_a_canonical_url(app: Application) {
    for (prefix, language, message) in [
        ("", "ko", "페이지를 찾을 수 없어요"),
        ("/en", "en", "Page not found"),
        ("/ja", "ja", "ページが見つかりません"),
        ("/zh", "zh-Hans", "找不到页面"),
        ("/es", "es", "Página no encontrada"),
    ] {
        for suffix in ["/tools/unknown", "/missing"] {
            let response = app.get(format!("{prefix}{suffix}")).await;
            response.assert_not_found();
            response
                .assert_inertia()
                .component("Error")
                .equals("locale", language)
                .etc();
            response
                .assert_head()
                .title(&format!("404 · {message} · Sorsmea"))
                .meta("robots", "noindex, follow")
                .missing("canonical")
                .missing("og:image");
        }
    }
}

#[laravel::test(app = site)]
async fn former_homepages_redirect_but_removed_content_stays_not_found(app: Application) {
    app.get("/ko").await.assert_status(301).assert_redirect_to("/");
    for locale in ["en", "ja", "zh", "es"] {
        app.get(format!("/{locale}"))
            .await
            .assert_ok()
            .assert_inertia()
            .component("Welcome")
            .equals("locale", if locale == "zh" { "zh-Hans" } else { locale })
            .etc();
    }
    for path in ["/ko/fortune/zodiac", "/ko/policy/privacy", "/tools/unknown"] {
        let response = app.get(path).await;
        response.assert_not_found();
        response
            .assert_head()
            .meta("robots", "noindex, follow")
            .missing("canonical")
            .missing("og:image");
    }
}
