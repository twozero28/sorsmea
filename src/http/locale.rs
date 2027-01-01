use crate::tools::Tool;
use serde_json::Value;
use std::sync::LazyLock;

static CATALOG: LazyLock<Value> = LazyLock::new(|| {
    serde_json::from_str(include_str!("../../resources/locales/catalog.json")).expect("도구 번역 목록")
});

#[derive(Clone, Copy)]
pub struct Locale(pub &'static str);

pub const LANGUAGES: [Locale; 5] = [Locale("ko"), Locale("en"), Locale("ja"), Locale("zh"), Locale("es")];

impl Locale {
    pub fn from_path(path: &str) -> Self {
        let segment = path.trim_start_matches('/').split('/').next().unwrap_or_default();
        LANGUAGES.into_iter().find(|l| l.0 == segment).unwrap_or(Locale("ko"))
    }
    pub fn tag(self) -> &'static str {
        if self.0 == "zh" { "zh-Hans" } else { self.0 }
    }
    pub fn og(self) -> &'static str {
        match self.0 {
            "en" => "en_US",
            "ja" => "ja_JP",
            "es" => "es_ES",
            "zh" => "zh_CN",
            _ => "ko_KR",
        }
    }
    pub fn path(self, path: &str) -> String {
        if self.0 == "ko" {
            return path.to_owned();
        }
        format!("/{}{}", self.0, path.trim_end_matches('/'))
    }
    pub fn image(self, slug: &str) -> String {
        format!("/share{}.jpg", self.path(&format!("/{slug}")))
    }
    pub fn copy(self, slug: &str, index: usize) -> &'static str {
        CATALOG[slug][self.0][index].as_str().expect("도구 번역 누락")
    }
    pub fn tool(self, mut tool: Tool) -> Tool {
        if self.0 != "ko" {
            tool.name = self.copy(tool.slug, 0);
            tool.description = self.copy(tool.slug, 1);
            tool.summary = tool.description;
            tool.keywords = tool.slug;
        }
        tool
    }
}
