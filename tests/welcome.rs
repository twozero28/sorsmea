use laravel::testing::prelude::*;

#[laravel::test]
async fn visitors_can_open_the_homepage(app: Application) {
    let response = app.get("/").await;

    response.assert_ok();
    response
        .assert_inertia()
        .component("Welcome")
        .has_count("tools", 13)
        .etc();
    response
        .assert_head()
        .title("Sorsmea · 생활 계산기와 일상 도구")
        .meta("description", "날짜와 할인 계산기부터 글자 수 세기, 단위 변환기, 타이머와 랜덤 뽑기까지. 회원가입 없이 필요한 도구를 찾아 바로 사용하세요.")
        .has("canonical");
}
