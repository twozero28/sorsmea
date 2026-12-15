use laravel::head::{self, Head};
use laravel::inertia::{self, Page, props};

pub async fn show() -> laravel::Result<Page> {
    head::merge(
        Head::new()
            .exact_title("날짜 계산기 · Sorsmea")
            .description("두 날짜 사이의 기간, 며칠 전후의 날짜, 디데이, 기념일과 만 나이를 계산해 보세요.")
            .canonical(),
    );

    let today = laravel::now().in_tz("Asia/Seoul")?.date().to_string();

    Ok(inertia::render("DateCalculator", props! { today }))
}
