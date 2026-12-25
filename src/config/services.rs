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

#[derive(Clone, Section)]
pub struct ApartmentUpdates {
    #[env("APARTMENT_AUTO_UPDATE")]
    pub enabled: Option<bool>,
    #[env("APARTMENT_DATABASE")]
    pub database: Option<String>,
    #[env("APARTMENT_DIR")]
    pub directory: Option<String>,
    #[env("MOLIT_SERVICE_KEY")]
    pub service_key: Option<String>,
}
