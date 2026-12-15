use laravel::head::{self, Head};
use laravel::inertia::{self, Page};

pub async fn show() -> Page {
    head::merge(
        Head::new()
            .exact_title("Sorsmea · 일상과 배움")
            .description("회원가입 없이 이용하는 생활 도구와 학습 공간입니다.")
            .canonical(),
    );

    inertia::render("Welcome", ())
}
