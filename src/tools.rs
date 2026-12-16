use serde::Serialize;

#[derive(Serialize)]
pub(crate) struct Tool {
    pub slug: &'static str,
    pub name: &'static str,
    pub category: &'static str,
    description: &'static str,
    keywords: &'static str,
    #[serde(skip)]
    pub summary: &'static str,
    #[serde(skip)]
    pub component: &'static str,
}

pub(crate) const TOOLS: &[Tool] = &[
    Tool {
        slug: "date-calculator",
        name: "날짜 계산기",
        category: "계산기",
        component: "DateCalculator",
        description: "두 날짜 사이의 기간과 기념일 계산하기",
        summary: "두 날짜의 차이와 디데이를 계산하고, 며칠 전후의 날짜와 100일 기념일, 생일 기준 만 나이를 확인하세요.",
        keywords: "디데이 D-day 나이 생일 일수 며칠 만 나이 더하기 빼기",
    },
    Tool {
        slug: "character-counter",
        name: "글자 수 세기",
        category: "생활 도구",
        component: "CharacterCounter",
        description: "공백을 포함하거나 빼고 글자 수 세기",
        summary: "글을 입력하면 공백 포함·제외 글자 수와 UTF-8 바이트 수, 단어 수, 줄 수를 바로 확인할 수 있어요.",
        keywords: "문자수 바이트 byte UTF-8 단어 어절 줄 수 자소서",
    },
    Tool {
        slug: "random-picker",
        name: "랜덤 뽑기",
        category: "재미",
        component: "RandomPicker",
        description: "후보 중에서 무작위로 뽑기",
        summary: "이름이나 메뉴를 쉼표 또는 줄바꿈으로 구분해 입력하고, 중복 허용 여부와 뽑을 개수를 골라 추첨하세요.",
        keywords: "제비뽑기 추첨 당첨자 룰렛 복불복 메뉴",
    },
    Tool {
        slug: "discount-calculator",
        name: "할인 계산기",
        category: "계산기",
        component: "DiscountCalculator",
        description: "할인가와 할인율, 절약한 금액 알아보기",
        summary: "정가와 할인율로 결제 금액과 절약한 금액을 계산하세요. 할인가로 할인율을 구하거나 추가 할인도 적용할 수 있어요.",
        keywords: "중복 할인 추가 할인 세일 정가 원가 역산 할인율 계산기",
    },
    Tool {
        slug: "percent-calculator",
        name: "퍼센트 계산기",
        category: "계산기",
        component: "PercentCalculator",
        description: "비율과 전체 값, 증감률 계산하기",
        summary: "전체의 몇 퍼센트인지, 비율에 해당하는 값과 전체 값은 얼마인지 계산하고 이전 값과 비교한 증감률도 확인하세요.",
        keywords: "백분율 프로 % 퍼센티지 증가율 감소율 비중",
    },
    Tool {
        slug: "timer",
        name: "타이머",
        category: "생활 도구",
        component: "Timer",
        description: "시간을 정하고 끝나면 알림 받기",
        summary: "시·분·초를 설정하거나 1분, 3분, 5분, 10분, 25분을 선택하세요. 시간이 끝나면 화면과 선택한 알림음으로 알려 드려요.",
        keywords: "카운트다운 알람 분 초 요리",
    },
    Tool {
        slug: "split-bill",
        name: "더치페이 계산기",
        category: "계산기",
        component: "SplitBill",
        description: "함께 쓴 돈을 1원까지 나누기",
        summary: "총금액과 인원수를 입력해 1원까지 정확하게 나누세요. 각자 낼 금액과 인원별 정산 내역을 복사할 수 있어요.",
        keywords: "n분의1 1/n 정산 밥값 회비 엔빵 나눠내기",
    },
    Tool {
        slug: "unit-converter",
        name: "단위 변환기",
        category: "생활 도구",
        component: "UnitConverter",
        description: "길이, 무게, 넓이 등 단위 바꾸기",
        summary: "길이, 무게, 넓이, 부피, 온도, 속도, 데이터 용량을 변환하세요. 평과 제곱미터, 섭씨와 화씨도 바꿀 수 있어요.",
        keywords: "부피 온도 속도 용량 데이터 환산 평 면적 리터 인치 파운드 섭씨 화씨 바이트",
    },
    Tool {
        slug: "team-generator",
        name: "팀 나누기",
        category: "재미",
        component: "TeamGenerator",
        description: "인원을 고르게 섞어 팀 만들기",
        summary: "참가자 명단과 팀 수를 입력하면 무작위로 섞어 팀별 인원 차이가 한 명 이내가 되도록 나눠 드려요.",
        keywords: "조 편성 조짜기 모둠 팀짜기 랜덤",
    },
    Tool {
        slug: "unit-price",
        name: "단가 비교",
        category: "계산기",
        component: "UnitPrice",
        description: "같은 양으로 가격을 비교해 최저가 찾기",
        summary: "무게나 용량이 다른 상품을 100g, 100mL 또는 한 개당 가격으로 비교하세요. 최저가와 공동 최저가를 확인할 수 있어요.",
        keywords: "가성비 단위 가격 용량 장보기 100g",
    },
    Tool {
        slug: "average-calculator",
        name: "평균 계산기",
        category: "계산기",
        component: "AverageCalculator",
        description: "평균과 합계, 중앙값 한 번에 구하기",
        summary: "쉼표, 공백, 줄바꿈으로 구분한 숫자의 평균, 합계, 중앙값, 최솟값과 최댓값을 한 번에 계산하세요.",
        keywords: "최솟값 최댓값 최소 최대 총합 통계 점수",
    },
    Tool {
        slug: "stopwatch",
        name: "스톱워치",
        category: "생활 도구",
        component: "Stopwatch",
        description: "걸린 시간과 구간별 기록 재기",
        summary: "경과 시간을 100분의 1초 단위로 재고 구간별 시간과 누적 기록을 확인하세요. 일시정지와 기록 복사를 지원해요.",
        keywords: "초시계 랩타임 경과 시간 측정 스탑워치",
    },
    Tool {
        slug: "number-picker",
        name: "숫자 뽑기",
        category: "재미",
        component: "NumberPicker",
        description: "정한 범위에서 무작위 숫자 뽑기",
        summary: "최솟값부터 최댓값까지 원하는 개수의 정수를 무작위로 뽑으세요. 중복 허용과 오름차순 정렬을 선택할 수 있어요.",
        keywords: "번호 추첨 난수 랜덤 로또",
    },
];

impl Tool {
    pub fn path(&self) -> String {
        format!("/tools/{}", self.slug)
    }
}
