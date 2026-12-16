use laravel::config::Section;

#[derive(Debug, Clone, Section)]
pub struct Sentry {
    #[env("SENTRY_DSN")]
    pub dsn: Option<String>,
}

#[derive(Debug, Clone, Section)]
pub struct SiteVerification {
    #[env("GOOGLE_SITE_VERIFICATION")]
    pub google: Option<String>,
    #[env("NAVER_SITE_VERIFICATION")]
    pub naver: Option<String>,
}
