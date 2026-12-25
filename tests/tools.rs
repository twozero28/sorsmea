use laravel::testing::prelude::*;

#[laravel::test]
async fn each_tool_opens_with_its_own_page_and_title(app: Application) {
    for (slug, component, title) in [
        ("discount-calculator", "DiscountCalculator", "할인 계산기"),
        ("percent-calculator", "PercentCalculator", "퍼센트 계산기"),
        ("split-bill", "SplitBill", "더치페이 계산기"),
        ("unit-price", "UnitPrice", "단가 비교"),
        ("average-calculator", "AverageCalculator", "평균 계산기"),
        ("character-counter", "CharacterCounter", "글자 수 세기"),
        ("unit-converter", "UnitConverter", "단위 변환기"),
        ("apartment-match", "ApartmentMatch", "나의 아파트 궁합"),
        ("japanese-kana", "JapaneseKana", "히라가나·가타카나 학습"),
        ("timer", "Timer", "타이머"),
        ("stopwatch", "Stopwatch", "스톱워치"),
        ("random-picker", "RandomPicker", "랜덤 뽑기"),
        ("number-picker", "NumberPicker", "숫자 뽑기"),
        ("team-generator", "TeamGenerator", "팀 나누기"),
        ("time-calculator", "TimeCalculator", "시간 계산기"),
        ("lunar-calendar", "LunarCalendar", "음력·양력 변환기"),
        ("ladder", "Ladder", "사다리 타기"),
        ("qr-code", "QrCode", "QR 코드 생성기"),
        ("photo-resizer", "PhotoResizer", "사진 용량 줄이기"),
        ("korean-amount", "KoreanAmount", "한글 금액 변환기"),
    ] {
        let response = app.get(format!("/tools/{slug}")).await;
        response.assert_ok();
        response
            .assert_inertia()
            .component(component)
            .equals("tool.slug", slug)
            .equals("tool.name", title)
            .missing("today")
            .etc();
        response
            .assert_head()
            .title(&format!("{title} · Sorsmea"))
            .has("canonical");
    }
}

#[laravel::test]
async fn an_unknown_tool_returns_not_found(app: Application) {
    app.get("/tools/unknown").await.assert_not_found();
}
