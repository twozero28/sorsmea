pub mod apartments;
pub mod discovery;
pub mod tools;
pub mod welcome;

pub fn not_found(request: &laravel::prelude::Request) -> laravel::Error {
    let lang = super::locale::Locale::from_path(request.path());
    super::seo::not_found(lang);
    laravel::abort(404)
}
