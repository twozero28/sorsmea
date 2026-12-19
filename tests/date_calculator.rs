use laravel::testing::prelude::*;
use laravel::time::Timestamp;

#[laravel::test]
async fn visitors_can_open_the_calculator_with_the_date_in_seoul(app: Application) {
    app.travel_to("2026-12-31T15:00:00Z".parse::<Timestamp>().unwrap());

    let response = app.get("/tools/date-calculator").await;

    response.assert_ok();
    response
        .assert_inertia()
        .component("DateCalculator")
        .equals("today", "2027-01-01")
        .etc();
    response.assert_head().title("날짜 계산기 · Sorsmea").has("canonical");
}

#[laravel::test]
async fn saved_dates_and_birthdays_use_seoul_time(app: Application) {
    app.travel_to("2026-12-31T15:00:00Z".parse::<Timestamp>().unwrap());
    for (slug, component) in [("d-day", "Countdowns"), ("age-calculator", "AgeCalculator")] {
        app.get(format!("/tools/{slug}"))
            .await
            .assert_ok()
            .assert_inertia()
            .component(component)
            .equals("today", "2027-01-01")
            .etc();
    }
}
