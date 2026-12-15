use laravel::testing::prelude::*;

#[laravel::test]
async fn visitors_can_open_the_homepage(app: Application) {
    let response = app.get("/").await;

    response.assert_ok();
    response.assert_inertia().component("Welcome").etc();
    response
        .assert_head()
        .title("Sorsmea · 일상과 배움")
        .meta("description", "회원가입 없이 이용하는 생활 도구와 학습 공간입니다.")
        .has("canonical");
}
